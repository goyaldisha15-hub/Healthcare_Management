require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { MongoClient } = require('mongodb');
const ensureIndexes = require('./indexes');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

const client = new MongoClient(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017');
let db;
const C = (n) => db.collection(n);
const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const h = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    if (e.code === 11000) {
      const k = Object.keys(e.keyPattern || {})[0];
      const msg = k === 'doctorId' ? 'Slot already booked' : k === 'phone' ? 'This phone number is already registered'
        : k === 'apptId' ? 'A bill already exists for this appointment' : 'This record already exists';
      return res.status(409).json({ error: msg });
    }
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
};
const nextId = async (name) => (await C('counters').findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' })).seq;
const pid = (v) => { const n = Number(v); if (!Number.isInteger(n)) throw bad('Invalid id'); return n; };
const ymd = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const byId = async (name, ids) => Object.fromEntries((await C(name).find({ _id: { $in: [...new Set(ids)] } }).toArray()).map((d) => [d._id, d]));
const LK = (from, lf, as) => [{ $lookup: { from, localField: lf, foreignField: '_id', as } }, { $unwind: '$' + as }];
const DEPT = [...LK('doctors', 'doctorId', 'd'), ...LK('departments', 'd.deptId', 'dep')];

// ---------------- validation: only genuine values are accepted ----------------
const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const DOSAGES = ['1 tablet', '2 tablets', '1 capsule', '5 ml', '10 ml'];
const FREQUENCIES = ['Once daily', 'Twice daily', 'Thrice daily', 'At night', 'Every 8 hours', 'As needed'];
const METHODS = ['Cash', 'Card', 'UPI', 'Insurance'];
const STATUSES = ['Scheduled', 'Completed', 'Cancelled', 'No-Show'];
const canon = async (col, value) => (await C(col).find().toArray()).map((x) => x._id).find((x) => x.toLowerCase() === String(value || '').trim().toLowerCase());
function checkPatient(b) {
  const name = String(b.full_name || '').trim();
  if (!/^[A-Za-z][A-Za-z .'-]{1,59}$/.test(name)) throw bad('Enter a real name (letters only, at least 2 characters)');
  if (!/^[6-9]\d{9}$/.test(b.phone || '')) throw bad('Enter a valid 10-digit mobile number starting with 6, 7, 8 or 9');
  if (!BLOOD.includes(b.blood_group)) throw bad('Select a valid blood group');
  return name;
}
function checkSlot(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || isNaN(new Date(date))) throw bad('Choose a valid date');
  if (date < ymd()) throw bad('Appointments cannot be booked in the past');
  if (!/^((09|1[0-6]):(00|30)|17:00)$/.test(time || '')) throw bad('Choose a time between 09:00 and 17:00 in 30-minute slots');
}

// ---------------- authentication (salted scrypt passwords, HS256 token) ----------------
const SECRET = process.env.JWT_SECRET || 'meditrack-dev-secret';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sign = (payload) => {
  const body = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ ...payload, exp: Math.floor(Date.now() / 1000) + 8 * 3600 });
  return body + '.' + crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
};
const verifyToken = (tok) => {
  const [hd, pl, sg] = (tok || '').split('.');
  if (!sg) return null;
  const ok = crypto.createHmac('sha256', SECRET).update(hd + '.' + pl).digest('base64url');
  if (sg.length !== ok.length || !crypto.timingSafeEqual(Buffer.from(sg), Buffer.from(ok))) return null;
  const data = JSON.parse(Buffer.from(pl, 'base64url').toString());
  return data.exp > Date.now() / 1000 ? data : null;
};
const checkPassword = (pw, stored) => {
  const [salt, hash] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(crypto.scryptSync(pw, salt, 32).toString('hex')), Buffer.from(hash));
};
app.post('/api/login', h(async (req, res) => {
  const u = await C('users').findOne({ username: String(req.body.username || '') });
  if (!u || !checkPassword(String(req.body.password || ''), u.passwordHash)) throw bad('Invalid username or password', 401);
  res.json({ token: sign({ sub: u.username, role: u.role, name: u.fullName }), user: { name: u.fullName, role: u.role } });
}));
app.post('/api/signup', h(async (req, res) => {
  const username = String(req.body.username || '').trim();
  const fullName = String(req.body.fullName || '').trim();
  const password = String(req.body.password || '');
  if (!/^[A-Za-z0-9_.-]{3,40}$/.test(username)) throw bad('Username must be 3–40 characters (letters, numbers, ., _ or -)');
  if (!/^[A-Za-z][A-Za-z .'-]{1,79}$/.test(fullName)) throw bad('Enter a valid full name');
  if (password.length < 8) throw bad('Password must be at least 8 characters');
  const salt = crypto.randomBytes(8).toString('hex');
  const passwordHash = salt + ':' + crypto.scryptSync(password, salt, 32).toString('hex');
  const user = { username, fullName, role: 'user', passwordHash };
  await C('users').insertOne(user);
  res.status(201).json({ token: sign({ sub: username, role: 'user', name: fullName }), user: { name: fullName, role: 'user' } });
}));

// ---------------- role-based access control ----------------
const ACCESS = {
  admin: [{ m: '*', re: /./ }],
  doctor: [{ m: 'GET', re: /^\/(dashboard|patients|doctors|appointments|tests|medicines|visits|catalog)/ },
    { m: 'POST', re: /^\/visits\// }, { m: 'PATCH', re: /^\/(appointments|tests)\// }],
  reception: [{ m: 'GET', re: /^\/(dashboard|patients|doctors|appointments)/ },
    { m: 'POST', re: /^\/(patients|appointments)/ }, { m: 'PUT', re: /^\/patients\// }, { m: 'PATCH', re: /^\/appointments\// }],
  billing: [{ m: 'GET', re: /^\/(dashboard|patients|appointments|bills|medicines)/ }, { m: 'POST', re: /^\/(bills|payments)/ }],
  user: [{ m: 'GET', re: /^\/doctors$/ }],
};
app.use('/api', (req, res, next) => {
  if (req.path === '/login') return next();
  const u = verifyToken((req.headers.authorization || '').replace('Bearer ', ''));
  if (!u) return res.status(401).json({ error: 'Please sign in again' });
  const ok = ACCESS[u.role]?.some((r) => (r.m === '*' || r.m === req.method) && r.re.test(req.path));
  if (!ok) return res.status(403).json({ error: `Access denied: the ${u.role} role cannot ${req.method} ${req.path}` });
  req.user = u;
  next();
});

// ---------------- reports (aggregation pipelines) ----------------
const deptAppts = async () => {
  const rows = await C('appointments').aggregate([...DEPT, { $group: { _id: '$dep.name', total: { $sum: 1 },
    completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
    cancelled: { $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] } },
    noShows: { $sum: { $cond: [{ $eq: ['$status', 'No-Show'] }, 1, 0] } } } }]).toArray();
  const m = Object.fromEntries(rows.map((r) => [r._id, r]));
  return (await C('departments').find().sort({ name: 1 }).toArray()).map((d) => ({ dept_name: d.name, total_appts: m[d.name]?.total || 0,
    completed: m[d.name]?.completed || 0, cancelled: m[d.name]?.cancelled || 0, no_shows: m[d.name]?.noShows || 0 }));
};
const revenue = async () => (await C('bills').aggregate([...LK('appointments', 'apptId', 'a'), ...LK('doctors', 'a.doctorId', 'd'), ...LK('departments', 'd.deptId', 'dep'),
  { $group: { _id: { dept: '$dep.name', month: { $substrCP: ['$date', 0, 7] } }, billed: { $sum: '$total' }, collected: { $sum: '$paid' } } },
  { $sort: { '_id.dept': 1, '_id.month': 1 } }]).toArray()).map((r) => ({ dept_name: r._id.dept, month: r._id.month, billed: r.billed, collected: r.collected }));
const topDx = async (limit = 0) => (await C('appointments').aggregate([{ $unwind: '$history' }, { $group: { _id: '$history.diagnosis', cases: { $sum: 1 } } },
  { $sort: { cases: -1 } }, ...(limit ? [{ $limit: limit }] : [])]).toArray()).map((r) => ({ diagnosis: r._id, cases: r.cases }));

app.get('/api/dashboard', h(async (req, res) => {
  const t = ymd();
  const out = await C('bills').aggregate([{ $group: { _id: null, o: { $sum: { $subtract: ['$total', '$paid'] } } } }]).toArray();
  const todayAppts = await C('appointments').find({ date: t }).sort({ time: 1 }).toArray();
  const pm = await byId('patients', todayAppts.map((a) => a.patientId));
  const dm = await byId('doctors', todayAppts.map((a) => a.doctorId));
  const pays = await C('bills').aggregate([{ $unwind: '$payments' }, { $sort: { 'payments.paidOn': -1 } }, { $limit: 5 }]).toArray();
  const ppm = await byId('patients', pays.map((b) => b.patientId));
  res.json({
    counts: { patients: await C('patients').countDocuments(), appointments: await C('appointments').countDocuments(), today: todayAppts.length, outstanding: out[0]?.o || 0 },
    apptReport: await deptAppts(), revReport: await revenue(),
    lowStock: (await C('medicines').find({ stock: { $lt: 50 } }).toArray()).map((m) => ({ med_name: m.name, stock_qty: m.stock })),
    statusCounts: (await C('appointments').aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]).toArray()).map((s) => ({ status: s._id, n: s.n })),
    todayAppts: todayAppts.map((a) => ({ appt_time: a.time, patient: pm[a.patientId]?.name, doctor: dm[a.doctorId]?.name, reason: a.reason, status: a.status })),
    topDx: await topDx(5),
    recentPayments: pays.map((b) => ({ patient: ppm[b.patientId]?.name, amount: b.payments.amount, method: b.payments.method, paid_on: b.payments.paidOn })),
  });
}));

app.get('/api/catalog', h(async (req, res) => {
  const names = async (c) => (await C(c).find().sort({ _id: 1 }).toArray()).map((x) => x._id);
  res.json({ symptoms: await names('symptoms'), diagnoses: await names('diagnoses') });
}));

// ---------------- patients ----------------
const pt = (p) => ({ patient_id: p._id, full_name: p.name, dob: p.dob, gender: p.gender, blood_group: p.bloodGroup, phone: p.phone, address: p.address, registered_on: p.registeredOn });
app.get('/api/patients', h(async (req, res) => {
  const s = String(req.query.q || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const f = s ? { $or: [{ name: { $regex: s, $options: 'i' } }, { phone: { $regex: s } }] } : {};
  res.json((await C('patients').find(f).sort({ name: 1 }).toArray()).map(pt));
}));

app.post('/api/patients', h(async (req, res) => {
  const b = req.body;
  const name = checkPatient(b);
  const d = new Date(b.dob);
  if (!b.dob || isNaN(d) || b.dob > ymd() || new Date().getFullYear() - d.getFullYear() > 120) throw bad('Enter a valid date of birth');
  if (!['M', 'F', 'O'].includes(b.gender)) throw bad('Select a gender');
  await C('patients').insertOne({ _id: await nextId('patients'), name, dob: b.dob, gender: b.gender, bloodGroup: b.blood_group, phone: b.phone, address: b.address || null, registeredOn: ymd() });
  res.status(201).json({ message: 'Patient added' });
}));

app.get('/api/patients/:id/profile', h(async (req, res) => {
  const id = pid(req.params.id);
  const p = await C('patients').findOne({ _id: id });
  if (!p) throw bad('Patient not found', 404);
  const clin = ['admin', 'doctor'].includes(req.user.role), bil = ['admin', 'billing'].includes(req.user.role);
  const appts = clin ? await C('appointments').find({ patientId: id }).sort({ date: -1 }).toArray() : [];
  const dm = await byId('doctors', appts.map((a) => a.doctorId));
  const dep = await byId('departments', Object.values(dm).map((d) => d.deptId));
  res.json({
    patient: pt(p), access: { clinical: clin, billing: bil },
    history: appts.flatMap((a) => a.history.map((x) => ({ appt_date: a.date, doctor: dm[a.doctorId]?.name, dept_name: dep[dm[a.doctorId]?.deptId]?.name, symptoms: x.symptoms.join(', '), diagnosis: x.diagnosis }))),
    tests: appts.flatMap((a) => a.tests.map((x) => ({ appt_date: a.date, test_name: x.name, status: x.status, result: x.result }))),
    meds: appts.flatMap((a) => a.prescription.map((m) => ({ appt_date: a.date, med_name: m.name, dosage: m.dosage, frequency: m.frequency, duration_days: m.days, quantity: m.quantity }))),
    bills: bil ? (await C('bills').find({ patientId: id }).sort({ _id: -1 }).toArray()).map((b) => ({ bill_id: b._id, bill_date: b.date, total_amount: b.total, status: b.status })) : [],
  });
}));

app.put('/api/patients/:id', h(async (req, res) => {
  const id = pid(req.params.id);
  const name = checkPatient(req.body);
  const before = await C('patients').findOne({ _id: id });
  if (!before) throw bad('Patient not found', 404);
  await C('patients').updateOne({ _id: id }, { $set: { name, phone: req.body.phone, bloodGroup: req.body.blood_group, address: req.body.address || null } });
  await C('auditLog').insertOne({ collection: 'patients', action: 'UPDATE', recordId: id, changedBy: req.user.sub, changedAt: new Date(), before: { name: before.name, phone: before.phone } });
  res.json({ message: 'Patient record updated' });
}));
// ---------------- doctors ----------------
app.get('/api/doctors', h(async (req, res) => {
  const deps = await byId('departments', (await C('doctors').find().toArray()).map((d) => d.deptId));
  res.json((await C('doctors').find({ active: true }).toArray()).map((d) => ({ doctor_id: d._id, full_name: d.name, dept_name: deps[d.deptId]?.name })));
}));
app.get('/api/doctors/overview', h(async (req, res) => {
  const counts = Object.fromEntries((await C('appointments').aggregate([{ $group: { _id: '$doctorId', total: { $sum: 1 }, today: { $sum: { $cond: [{ $eq: ['$date', ymd()] }, 1, 0] } } } }]).toArray()).map((r) => [r._id, r]));
  const docs = await C('doctors').find().toArray();
  const deps = await byId('departments', docs.map((d) => d.deptId));
  res.json(docs.map((d) => ({ doctor_id: d._id, full_name: d.name, dept_name: deps[d.deptId]?.name, specialization: d.specialization, consultation_fee: d.fee, total_appts: counts[d._id]?.total || 0, today_appts: counts[d._id]?.today || 0 }))
    .sort((a, b) => a.dept_name.localeCompare(b.dept_name)));
}));
app.get('/api/doctors/:id/slots', h(async (req, res) => {
  const list = await C('appointments').find({ doctorId: pid(req.params.id), date: String(req.query.date), active: true }).toArray();
  const pm = await byId('patients', list.map((a) => a.patientId));
  res.json(list.map((a) => ({ t: a.time, patient: pm[a.patientId]?.name })));
}));

// ---------------- appointments ----------------
const apRow = (a, pm, dm) => ({ appt_id: a._id, appt_date: a.date, appt_time: a.time, patient: pm[a.patientId]?.name, doctor: dm[a.doctorId]?.name, reason: a.reason, status: a.status });
app.get('/api/appointments', h(async (req, res) => {
  const list = await C('appointments').find().sort({ date: -1, time: -1 }).toArray();
  const pm = await byId('patients', list.map((a) => a.patientId));
  const dm = await byId('doctors', list.map((a) => a.doctorId));
  res.json(list.map((a) => apRow(a, pm, dm)));
}));
app.get('/api/appointments/unbilled', h(async (req, res) => {
  const billed = (await C('bills').find().toArray()).map((b) => b.apptId);
  const list = await C('appointments').find({ status: 'Completed', _id: { $nin: billed } }).sort({ date: -1 }).toArray();
  const pm = await byId('patients', list.map((a) => a.patientId));
  res.json(list.map((a) => ({ appt_id: a._id, patient: pm[a.patientId]?.name, appt_date: a.date })));
}));
app.post('/api/appointments', h(async (req, res) => {
  const b = req.body;
  const patientId = pid(b.patient_id), doctorId = pid(b.doctor_id);
  checkSlot(b.appt_date, b.appt_time);
  const reason = String(b.reason || '').trim();
  if (!/^[A-Za-z][A-Za-z ,.'()-]{2,99}$/.test(reason)) throw bad('Enter a genuine reason for the visit (letters only, at least 3 characters)');
  if (!(await C('patients').findOne({ _id: patientId })) || !(await C('doctors').findOne({ _id: doctorId, active: true }))) throw bad('Patient or doctor not found', 404);
  // the unique partial index uniq_active_slot rejects a second active booking of the same slot
  await C('appointments').insertOne({ _id: await nextId('appointments'), patientId, doctorId, date: b.appt_date, time: b.appt_time, status: 'Scheduled', active: true, reason, history: [], tests: [], prescription: [], createdAt: new Date() });
  res.status(201).json({ message: 'Appointment booked' });
}));
app.patch('/api/appointments/:id/status', h(async (req, res) => {
  if (!STATUSES.includes(req.body.status)) throw bad('Invalid status');
  const r = await C('appointments').updateOne({ _id: pid(req.params.id) }, { $set: { status: req.body.status, active: ['Scheduled', 'Completed'].includes(req.body.status) } });
  if (!r.matchedCount) throw bad('Appointment not found', 404);
  res.json({ message: 'Status updated' });
}));
app.post('/api/appointments/:id/reschedule', h(async (req, res) => {
  checkSlot(req.body.appt_date, req.body.appt_time);
  const r = await C('appointments').updateOne({ _id: pid(req.params.id), status: 'Scheduled' }, { $set: { date: req.body.appt_date, time: req.body.appt_time } });
  if (!r.matchedCount) throw bad('Only scheduled appointments can be rescheduled');
  res.json({ message: 'Appointment rescheduled' });
}));

// ---------------- appointment record: diagnosis, tests, prescription ----------------
const openAppt = async (id) => {
  const a = await C('appointments').findOne({ _id: pid(id) });
  if (!a) throw bad('Appointment not found', 404);
  return a;
};
const activeAppt = async (id) => {
  const a = await openAppt(id);
  if (!a.active) throw bad('This appointment is cancelled or a no-show');
  return a;
};
app.get('/api/tests', h(async (req, res) => {
  res.json((await C('diagnosticTests').find().sort({ name: 1 }).toArray()).map((t) => ({ test_id: t._id, test_name: t.name, price: t.price })));
}));
app.get('/api/visits/:id', h(async (req, res) => {
  const a = await openAppt(req.params.id);
  res.json({ history: a.history.map((x) => ({ diagnosis: x.diagnosis, symptoms: x.symptoms.join(', ') })),
    tests: a.tests.map((t) => ({ order_id: t.orderId, test_name: t.name, status: t.status, result: t.result, price: t.price })),
    meds: a.prescription.map((m) => ({ med_name: m.name, dosage: m.dosage, frequency: m.frequency, quantity: m.quantity })) });
}));
app.post('/api/visits/:id/diagnosis', h(async (req, res) => {
  const a = await activeAppt(req.params.id);
  const raw = Array.isArray(req.body.symptoms) ? req.body.symptoms : String(req.body.symptoms || '').split(',');
  if (!raw.map((s) => String(s).trim()).filter(Boolean).length) throw bad('Select at least one symptom');
  const symptoms = [];
  for (const s of raw.map((x) => String(x).trim()).filter(Boolean)) {
    const c = await canon('symptoms', s);
    if (!c) throw bad(`"${s}" is not a recognised symptom. Choose from the list.`);
    symptoms.push(c);
  }
  const diagnosis = await canon('diagnoses', req.body.diagnosis);
  if (!diagnosis) throw bad('Select a recognised diagnosis from the list');
  await C('appointments').updateOne({ _id: a._id }, { $push: { history: { symptoms, diagnosis, recordedOn: new Date() } } });
  res.status(201).json({ message: 'Diagnosis saved' });
}));
app.post('/api/visits/:id/test', h(async (req, res) => {
  const a = await activeAppt(req.params.id);
  const test = await C('diagnosticTests').findOne({ _id: pid(req.body.test_id) });
  if (!test) throw bad('Choose a test from the list');
  const r = await C('appointments').updateOne({ _id: a._id, 'tests.testId': { $ne: test._id } },
    { $push: { tests: { orderId: await nextId('testOrders'), testId: test._id, name: test.name, price: test.price, status: 'Ordered', result: null } } });
  if (!r.matchedCount) throw bad('This test is already ordered for this appointment');
  res.status(201).json({ message: 'Test ordered' });
}));
app.patch('/api/tests/:id/result', h(async (req, res) => {
  const result = String(req.body.result || '').trim();
  if (result.length < 2) throw bad('Enter the test result');
  const r = await C('appointments').updateOne({ 'tests.orderId': pid(req.params.id) }, { $set: { 'tests.$.result': result, 'tests.$.status': 'Completed', 'tests.$.resultDate': ymd() } });
  if (!r.matchedCount) throw bad('Test order not found', 404);
  res.json({ message: 'Result saved' });
}));
// stock is reduced with one atomic conditional update, so it can never go below zero
app.post('/api/visits/:id/prescribe', h(async (req, res) => {
  const a = await activeAppt(req.params.id);
  const b = req.body;
  const medId = pid(b.med_id), qty = Number(b.quantity), days = Number(b.duration_days);
  if (!DOSAGES.includes(b.dosage)) throw bad('Select the dosage');
  if (!FREQUENCIES.includes(b.frequency)) throw bad('Select how often the medicine is taken');
  if (!Number.isInteger(qty) || qty < 1 || qty > 200) throw bad('Quantity must be a whole number from 1 to 200');
  if (!Number.isInteger(days) || days < 1 || days > 60) throw bad('Duration must be from 1 to 60 days');
  if (a.prescription.some((m) => m.medId === medId)) throw bad('This medicine is already prescribed for this appointment');
  if (!(await C('medicines').findOne({ _id: medId }))) throw bad('Medicine not found', 404);
  const m = await C('medicines').findOneAndUpdate({ _id: medId, stock: { $gte: qty } }, { $inc: { stock: -qty } }, { returnDocument: 'before' });
  if (!m) throw bad('Insufficient medicine stock', 409);
  try {
    await C('appointments').updateOne({ _id: a._id }, { $push: { prescription: { medId, name: m.name, unitPrice: m.unitPrice, dosage: b.dosage, frequency: b.frequency, days, quantity: qty } } });
  } catch (e) { await C('medicines').updateOne({ _id: medId }, { $inc: { stock: qty } }); throw e; }
  res.status(201).json({ message: 'Medicine prescribed' });
}));

// ---------------- billing ----------------
app.get('/api/bills', h(async (req, res) => {
  const list = await C('bills').find().sort({ _id: -1 }).toArray();
  const pm = await byId('patients', list.map((b) => b.patientId));
  res.json(list.map((b) => ({ bill_id: b._id, patient: pm[b.patientId]?.name, total_amount: b.total, paid: b.paid, balance: b.total - b.paid, status: b.status })));
}));
app.get('/api/bills/:id', h(async (req, res) => {
  const b = await C('bills').findOne({ _id: pid(req.params.id) });
  if (!b) throw bad('Bill not found', 404);
  const p = await C('patients').findOne({ _id: b.patientId });
  res.json({ bill: { bill_id: b._id, bill_date: b.date, total_amount: b.total, status: b.status, patient: p?.name },
    items: b.items, payments: b.payments.map((x) => ({ amount: x.amount, method: x.method, paid_on: x.paidOn })) });
}));
app.post('/api/bills', h(async (req, res) => {
  const a = await openAppt(req.body.appt_id);
  if (a.status !== 'Completed') throw bad('Only completed appointments can be billed');
  const d = await C('doctors').findOne({ _id: a.doctorId });
  const items = [{ description: 'Consultation', amount: d.fee }, ...a.tests.map((t) => ({ description: t.name, amount: t.price })),
    ...a.prescription.map((m) => ({ description: m.name, amount: m.quantity * m.unitPrice }))];
  const total = items.reduce((s, i) => s + i.amount, 0);
  await C('bills').insertOne({ _id: await nextId('bills'), apptId: a._id, patientId: a.patientId, date: ymd(), items, total, payments: [], paid: 0, status: 'Unpaid' });
  res.status(201).json({ message: 'Bill generated' });
}));
// one atomic pipeline update adds the payment and recalculates the status
app.post('/api/payments', h(async (req, res) => {
  const id = pid(req.body.bill_id), amount = Number(req.body.amount);
  if (!(amount > 0)) throw bad('Enter a payment amount greater than zero');
  if (!METHODS.includes(req.body.method)) throw bad('Select a payment method');
  const r = await C('bills').findOneAndUpdate(
    { _id: id, $expr: { $lte: [{ $add: ['$paid', amount] }, '$total'] } },
    [{ $set: { payments: { $concatArrays: ['$payments', [{ amount, method: req.body.method, paidOn: new Date() }]] }, paid: { $add: ['$paid', amount] } } },
      { $set: { status: { $cond: [{ $gte: ['$paid', '$total'] }, 'Paid', 'Partial'] } } }], { returnDocument: 'after' });
  if (!r) {
    const b = await C('bills').findOne({ _id: id });
    if (!b) throw bad('Bill not found', 404);
    throw bad(`Amount is more than the balance (${b.total - b.paid})`);
  }
  res.status(201).json({ message: 'Payment recorded' });
}));
// ---------------- medicines ----------------
app.get('/api/medicines', h(async (req, res) => {
  res.json((await C('medicines').find().sort({ name: 1 }).toArray()).map((m) => ({ med_id: m._id, med_name: m.name, unit_price: m.unitPrice, stock_qty: m.stock })));
}));
app.patch('/api/medicines/:id/restock', h(async (req, res) => {
  const qty = Number(req.body.qty);
  if (!Number.isInteger(qty) || qty < 1 || qty > 1000) throw bad('Quantity must be a whole number from 1 to 1000');
  const r = await C('medicines').updateOne({ _id: pid(req.params.id) }, { $inc: { stock: qty } });
  if (!r.matchedCount) throw bad('Medicine not found', 404);
  res.json({ message: 'Stock updated' });
}));

// ---------------- reports, explain, atomic demo ----------------
app.get('/api/reports', h(async (req, res) => {
  const rk = await C('bills').aggregate([...LK('appointments', 'apptId', 'a'), ...LK('doctors', 'a.doctorId', 'd'), ...LK('departments', 'd.deptId', 'dep'),
    { $group: { _id: { dept: '$dep.name', doctor: '$d.name' }, revenue: { $sum: '$total' } } }, { $sort: { '_id.dept': 1, revenue: -1 } }]).toArray();
  let last = null, rank = 0;
  const ranking = rk.map((r) => { if (r._id.dept !== last) { last = r._id.dept; rank = 0; } rank++; return { dept_name: r._id.dept, doctor: r._id.doctor, revenue: r.revenue, dept_rank: rank }; });
  const dx = await C('appointments').aggregate([...DEPT, { $unwind: '$history' }, { $group: { _id: { dept: '$dep.name', dx: '$history.diagnosis' }, cases: { $sum: 1 } } }, { $sort: { '_id.dept': 1, cases: -1 } }]).toArray();
  const tests = await C('appointments').aggregate([...DEPT, { $unwind: '$tests' }, { $group: { _id: { dept: '$dep.name', t: '$tests.name' }, orders: { $sum: 1 } } }, { $sort: { '_id.dept': 1, orders: -1 } }]).toArray();
  const dues = await C('bills').find({ status: { $ne: 'Paid' } }).toArray();
  const pm = await byId('patients', dues.map((b) => b.patientId));
  res.json({
    appts: await deptAppts(), revenue: await revenue(), ranking,
    topDx: dx.map((r) => ({ dept_name: r._id.dept, diagnosis: r._id.dx, cases: r.cases })),
    tests: tests.map((r) => ({ dept_name: r._id.dept, test_name: r._id.t, orders: r.orders })),
    dues: dues.map((b) => ({ patient: pm[b.patientId]?.name, bill_id: b._id, total_amount: b.total, balance_due: b.total - b.paid })),
    audit: (await C('auditLog').find().sort({ changedAt: -1 }).limit(10).toArray()).map((a) => ({ table_name: a.collection, action: a.action, record_id: a.recordId, changed_by: a.changedBy, changed_at: a.changedAt })),
  });
}));

// explain the doctor-schedule query with and without an index
app.get('/api/explain', h(async (req, res) => {
  const leaf = (p) => { while (p.inputStage || p.inputStages) p = p.inputStage || p.inputStages[0]; return p; };
  const run = async (hint) => {
    const ex = await C('appointments').find({ doctorId: 1, date: ymd() }).sort({ time: 1 }).hint(hint).explain('executionStats');
    const l = leaf(ex.queryPlanner.winningPlan);
    return [{ type: l.stage, key: l.indexName || 'none', rows: ex.executionStats.totalDocsExamined, extra: `${ex.executionStats.nReturned} returned` }];
  };
  res.json({ noIndex: await run({ $natural: 1 }), withIndex: await run('idx_appt_doctor_date') });
}));

// concurrency demo: 8 simultaneous requests for 3 units of stock, only 3 can succeed
app.post('/api/demo/atomicity', h(async (req, res) => {
  const id = await nextId('medicines'), stock = 3, attempts = 8;
  await C('medicines').insertOne({ _id: id, name: 'DEMO (temporary)', unitPrice: 1, stock });
  const results = await Promise.all(Array.from({ length: attempts }, () => C('medicines').findOneAndUpdate({ _id: id, stock: { $gte: 1 } }, { $inc: { stock: -1 } })));
  const after = (await C('medicines').findOne({ _id: id })).stock;
  await C('medicines').deleteOne({ _id: id });
  res.json({ stockBefore: stock, attempts, succeeded: results.filter(Boolean).length, rejected: results.filter((r) => !r).length, stockAfter: after });
}));

const dist = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const port = process.env.PORT || 5000;
(async () => {
  await client.connect();
  db = client.db(process.env.MONGO_DB || 'healthcare_db');
  await ensureIndexes(db);
  app.listen(port, () => console.log('API running on port ' + port));
})().catch((e) => { console.error('Could not connect to MongoDB:', e.message); process.exit(1); });
