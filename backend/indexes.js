// Indexes: unique ones enforce rules (no double booking, one bill per appointment, unique phone)
module.exports = async (db) => {
  const a = db.collection('appointments');
  await a.createIndex({ doctorId: 1, date: 1, time: 1 }, { name: 'idx_appt_doctor_date' });
  await a.createIndex({ patientId: 1, date: -1 }, { name: 'idx_appt_patient' });
  await a.createIndex({ doctorId: 1, date: 1, time: 1, active: 1 }, { name: 'uniq_active_slot', unique: true, partialFilterExpression: { active: true } });
  await db.collection('patients').createIndex({ phone: 1 }, { name: 'uniq_phone', unique: true });
  await db.collection('patients').createIndex({ name: 1 }, { name: 'idx_patient_name' });
  await db.collection('bills').createIndex({ apptId: 1 }, { name: 'uniq_bill_appt', unique: true });
  await db.collection('users').createIndex({ username: 1 }, { name: 'uniq_username', unique: true });
};
