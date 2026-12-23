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
