import { getPool } from '../config/db.js';

const LINK_SELECT = `
  SELECT l.id, l.patient_a_id, l.patient_b_id,
         pa.full_name AS patient_a_name, pb.full_name AS patient_b_name,
         l.match_score, l.match_reasons, l.status, l.confirmed_by, l.created_at
    FROM patient_links l
    JOIN patients pa ON pa.id = l.patient_a_id
    JOIN patients pb ON pb.id = l.patient_b_id`;

export async function listPatientLinks({ status = null, limit = 50, offset = 0 } = {}) {
  const params = [];
  const where = status ? `WHERE l.status = $${params.push(status)}` : '';
  const limitIndex = params.push(limit);
  const offsetIndex = params.push(offset);
  const result = await getPool().query(
    `${LINK_SELECT}
      ${where}
      ORDER BY l.match_score DESC, l.created_at DESC, l.id DESC
      LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    params
  );
  return result.rows;
}

export async function getPatientLinkById(id) {
  const result = await getPool().query(`${LINK_SELECT} WHERE l.id = $1`, [id]);
  return result.rows[0] ?? null;
}

export async function updatePatientLinkStatus(id, status, confirmedBy) {
  const result = await getPool().query(
    `UPDATE patient_links
        SET status = $2, confirmed_by = $3
      WHERE id = $1 AND status = 'pending'
      RETURNING *`,
    [id, status, confirmedBy ?? null]
  );
  return result.rows[0] ?? null;
}
