require('dotenv').config();
const { MongoClient } = require('mongodb');
const crypto = require('crypto');
const ensureIndexes = require('./indexes');

const ymd = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const hash = (pw) => { const s = crypto.randomBytes(8).toString('hex'); return s + ':' + crypto.scryptSync(pw, s, 32).toString('hex'); };

const SYMPTOMS = ['Abdominal pain', 'Anxiety', 'Back pain', 'Blurred vision', 'Body ache', 'Burning urination', 'Chest pain', 'Chills', 'Cold', 'Constipation', 'Cough', 'Diarrhea', 'Dizziness', 'Ear pain', 'Fatigue', 'Fever', 'Fracture pain', 'Frequent urination', 'Headache', 'Insomnia', 'Itching', 'Joint pain', 'Knee pain', 'Loss of appetite', 'Muscle cramps', 'Nausea', 'Night sweats', 'Palpitations', 'Runny nose', 'Shortness of breath', 'Skin rash', 'Sneezing', 'Sore throat', 'Swelling', 'Toothache', 'Vomiting', 'Weakness', 'Weight loss', 'Wheezing'];
const DIAGNOSES = ['Allergic rhinitis', 'Anaemia', 'Angina', 'Anxiety disorder', 'Arrhythmia', 'Asthma', 'Back strain', 'Bronchitis', 'Common cold', 'Conjunctivitis', 'Dengue', 'Dermatitis', 'Fracture', 'Gastritis', 'Gastroenteritis', 'Heart failure', 'Hypertension', 'Hypothyroidism', 'Influenza', 'Malaria', 'Migraine', 'Osteoarthritis', 'Otitis media', 'Pneumonia', 'Tonsillitis', 'Type 2 diabetes', 'Typhoid', 'Urinary tract infection', 'Viral fever', 'Vitamin D deficiency'];

(async () => {
  const client = new MongoClient(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017');
  await client.connect();
  const db = client.db(process.env.MONGO_DB || 'healthcare_db');
  await db.dropDatabase();
  const t = ymd();

  await db.collection('departments').insertMany([
    { _id: 1, name: 'Cardiology', location: 'Block A' }, { _id: 2, name: 'Orthopedics', location: 'Block B' }, { _id: 3, name: 'Pediatrics', location: 'Block C' }]);
  await db.collection('doctors').insertMany([
    { _id: 1, deptId: 1, name: 'Dr. Meera Sharma', specialization: 'Cardiologist', fee: 800, active: true },
    { _id: 2, deptId: 2, name: 'Dr. Arjun Verma', specialization: 'Orthopedic Surgeon', fee: 700, active: true },
    { _id: 3, deptId: 3, name: 'Dr. Neha Gupta', specialization: 'Pediatrician', fee: 500, active: true }]);
  await db.collection('patients').insertMany([
    { _id: 1, name: 'Rohan Mehta', dob: '1990-05-14', gender: 'M', bloodGroup: 'B+', phone: '9876500001', address: null, registeredOn: t },
    { _id: 2, name: 'Anita Singh', dob: '1985-11-02', gender: 'F', bloodGroup: 'O+', phone: '9876500002', address: null, registeredOn: t },
    { _id: 3, name: 'Kabir Joshi', dob: '2016-03-21', gender: 'M', bloodGroup: 'A+', phone: '9876500003', address: null, registeredOn: t }]);
  await db.collection('diagnosticTests').insertMany([{ _id: 1, name: 'ECG', price: 400 }, { _id: 2, name: 'X-Ray', price: 350 }, { _id: 3, name: 'CBC', price: 250 }]);
  await db.collection('medicines').insertMany([
    { _id: 1, name: 'Aspirin 75mg', unitPrice: 2.5, stock: 470 }, { _id: 2, name: 'Atorvastatin 10mg', unitPrice: 8, stock: 270 },
    { _id: 3, name: 'Paracetamol 500mg', unitPrice: 1.5, stock: 42 }, { _id: 4, name: 'Amoxicillin 250mg', unitPrice: 6, stock: 18 }]);
  await db.collection('symptoms').insertMany(SYMPTOMS.map((s) => ({ _id: s })));
  await db.collection('diagnoses').insertMany(DIAGNOSES.map((s) => ({ _id: s })));
  await db.collection('users').insertMany([
    { username: 'admin', fullName: 'System Admin', role: 'admin', passwordHash: hash('admin123') },
    { username: 'doctor', fullName: 'Dr. Meera Sharma', role: 'doctor', passwordHash: hash('doctor123') },
    { username: 'reception', fullName: 'Front Desk', role: 'reception', passwordHash: hash('reception123') },
    { username: 'billing', fullName: 'Billing Desk', role: 'billing', passwordHash: hash('billing123') }]);

  const now = new Date();
  await db.collection('appointments').insertMany([
    { _id: 1, patientId: 1, doctorId: 1, date: '2026-11-10', time: '16:00', status: 'Completed', active: true, reason: 'Follow-up', createdAt: now,
      history: [{ symptoms: ['Headache', 'Dizziness'], diagnosis: 'Hypertension', recordedOn: now }],
      tests: [{ orderId: 1, testId: 1, name: 'ECG', price: 400, status: 'Ordered', result: null }],
      prescription: [{ medId: 1, name: 'Aspirin 75mg', unitPrice: 2.5, dosage: '1 tablet', frequency: 'Once daily', days: 30, quantity: 30 },
        { medId: 2, name: 'Atorvastatin 10mg', unitPrice: 8, dosage: '1 tablet', frequency: 'At night', days: 30, quantity: 30 }] },
    { _id: 2, patientId: 2, doctorId: 2, date: '2026-11-20', time: '11:30', status: 'Completed', active: true, reason: 'Knee pain', createdAt: now,
      history: [{ symptoms: ['Knee pain', 'Joint pain'], diagnosis: 'Osteoarthritis', recordedOn: now }],
      tests: [{ orderId: 2, testId: 2, name: 'X-Ray', price: 350, status: 'Ordered', result: null }], prescription: [] },
    { _id: 3, patientId: 3, doctorId: 3, date: '2026-11-18', time: '09:30', status: 'Completed', active: true, reason: 'Fever', createdAt: now,
      history: [{ symptoms: ['Fever', 'Cough'], diagnosis: 'Viral fever', recordedOn: now }],
      tests: [{ orderId: 3, testId: 3, name: 'CBC', price: 250, status: 'Completed', result: 'Within normal range', resultDate: '2026-11-18' }], prescription: [] },
    { _id: 4, patientId: 1, doctorId: 1, date: t, time: '10:00', status: 'Scheduled', active: true, reason: 'Chest pain', createdAt: now, history: [], tests: [], prescription: [] },
    { _id: 5, patientId: 2, doctorId: 3, date: '2026-11-12', time: '12:00', status: 'Cancelled', active: false, reason: 'Checkup', createdAt: now, history: [], tests: [], prescription: [] }]);

  await db.collection('bills').insertMany([
    { _id: 1, apptId: 1, patientId: 1, date: '2026-11-10', items: [{ description: 'Consultation', amount: 800 }, { description: 'ECG', amount: 400 }, { description: 'Aspirin 75mg', amount: 75 }, { description: 'Atorvastatin 10mg', amount: 240 }], total: 1515, payments: [], paid: 0, status: 'Unpaid' },
    { _id: 2, apptId: 2, patientId: 2, date: '2026-11-20', items: [{ description: 'Consultation', amount: 700 }, { description: 'X-Ray', amount: 350 }], total: 1050, payments: [{ amount: 200, method: 'UPI', paidOn: now }], paid: 200, status: 'Partial' },
    { _id: 3, apptId: 3, patientId: 3, date: '2026-11-18', items: [{ description: 'Consultation', amount: 500 }, { description: 'CBC', amount: 250 }], total: 750, payments: [], paid: 0, status: 'Unpaid' }]);

  await db.collection('counters').insertMany([
    { _id: 'patients', seq: 3 }, { _id: 'appointments', seq: 5 }, { _id: 'bills', seq: 3 }, { _id: 'testOrders', seq: 3 }, { _id: 'medicines', seq: 4 }]);
  await ensureIndexes(db);
  console.log('Database seeded: healthcare_db');
  await client.close();
})().catch((e) => { console.error('Seeding failed:', e.message); process.exit(1); });
