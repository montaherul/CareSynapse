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

export async function getActiveShare({ patientId, doctorId, shareCode }) {
  const result = await getPool().query(
    `SELECT id, patient_id, doctor_id, share_code, status, expires_at, created_at
       FROM record_shares
      WHERE patient_id = $1 AND doctor_id = $2 AND share_code = $3
        AND status = 'active'
        AND (expires_at IS NULL OR expires_at > now())`,
    [patientId, doctorId, shareCode]
  );
  return result.rows[0] ?? null;
}

export async function revokeShare({ patientId, doctorId }) {
  const result = await getPool().query(
    `UPDATE record_shares
        SET status = 'revoked'
      WHERE patient_id = $1 AND doctor_id = $2 AND status = 'active'
      RETURNING id, patient_id, doctor_id, share_code, status, expires_at, created_at`,
    [patientId, doctorId]
  );
  return result.rows;
}
