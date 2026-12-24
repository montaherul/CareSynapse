import { getPool } from '../config/db.js';

export async function findUserByEmail(email) {
  const result = await getPool().query(
    `SELECT id, name, email, password_hash, role, is_verified
     FROM users
     WHERE lower(email) = $1
     LIMIT 1`,
    [email]
  );
  return result.rows[0] ?? null;
}

export async function createSelfRegisteredAccount({ name, email, passwordHash, role }) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    let patientId = null;
    if (role === 'patient') {
      const patientResult = await client.query(
        `INSERT INTO patients (full_name, completeness_score)
         VALUES ($1, 0)
         RETURNING id`,
        [name]
      );
      patientId = patientResult.rows[0].id;
    }
    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash, role, patient_id, is_verified)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING id, name, email, role`,
      [name, email, passwordHash, role, patientId]
    );
    await client.query('COMMIT');
    return userResult.rows[0];
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Preserve the original transaction error.
    }
    throw error;
  } finally {
    client.release();
  }
}
