import { getPool } from '../config/db.js';

export async function getPatientForUser(userId) {
  const result = await getPool().query(
    `SELECT p.id, p.full_name, p.date_of_birth, p.gender, p.phone_masked,
            p.nid_masked, p.blood_group, p.source_facility_id,
            p.completeness_score, p.created_at
       FROM users u
       JOIN patients p ON p.id = u.patient_id
      WHERE u.id = $1`,
    [userId]
  );
  return result.rows[0] ?? null;
}

export async function getPatientUserId(patientId) {
  const result = await getPool().query(
    `SELECT id
       FROM users
      WHERE patient_id = $1 AND role = 'patient'
      LIMIT 1`,
    [patientId]
  );
  return result.rows[0]?.id ?? null;
}

export async function listPatientAllergies(patientId) {
  const result = await getPool().query(
    `SELECT id, substance, reaction, source_facility_id, recorded_at
       FROM allergies
      WHERE patient_id = $1
      ORDER BY recorded_at DESC, id`,
    [patientId]
  );
  return result.rows;
}

export async function listPatientMedications(patientId) {
  const result = await getPool().query(
    `SELECT id, name, dose, frequency, is_current, recorded_at
       FROM medications
      WHERE patient_id = $1
      ORDER BY recorded_at DESC, id`,
    [patientId]
  );
  return result.rows;
}

export async function getPatientById(patientId) {
  const result = await getPool().query(
    `SELECT id, full_name, date_of_birth, gender, phone_masked,
            nid_masked, blood_group, source_facility_id,
            completeness_score, created_at
       FROM patients
      WHERE id = $1`,
    [patientId]
  );
  return result.rows[0] ?? null;
}

export async function getUserById(userId) {
  const result = await getPool().query(
    'SELECT id, role FROM users WHERE id = $1',
    [userId]
  );
  return result.rows[0] ?? null;
}
