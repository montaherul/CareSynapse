import { getPool } from '../config/db.js';

export async function createRecordShare({ patientId, doctorId, shareCode }) {
  const result = await getPool().query(
    `INSERT INTO record_shares (patient_id, doctor_id, share_code, status)
     VALUES ($1, $2, $3, 'active')
     RETURNING id, patient_id, doctor_id, share_code, status, expires_at, created_at`,
    [patientId, doctorId, shareCode]
  );
  return result.rows[0];
}
