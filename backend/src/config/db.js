import './env.js';
import pg from 'pg';

const { Pool } = pg;
let pool;

// Supabase demo connection: TLS encryption enabled, but certificate
// chain verification is disabled. Use proper CA verification in production.
function resolveConnectionConfig(connectionString) {
  try {
    const url = new URL(connectionString);
    const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);

    url.searchParams.delete('sslmode');
    url.searchParams.delete('uselibpqcompat');

    return {
      connectionString: url.toString(),
      ...(isLoopback ? {} : { ssl: { rejectUnauthorized: false } })
    };
  } catch {
    return { connectionString };
  }
}

export function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required for database access.');
  }

  if (!pool) {
    pool = new Pool({
      ...resolveConnectionConfig(process.env.DATABASE_URL),
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    });

    pool.on('error', (error) => console.error('Unexpected PostgreSQL pool error:', error));
  }

  return pool;
}

export async function closePool() {
  if (!pool) return;
  await pool.end();
  pool = undefined;
}
