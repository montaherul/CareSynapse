import './env.js';
import pg from 'pg';

const { Pool } = pg;
let pool;

function getDatabasePoolConfig() {
  const connectionUrl = new URL(process.env.DATABASE_URL);
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(connectionUrl.hostname);

  connectionUrl.searchParams.delete('sslmode');

  return {
    connectionString: connectionUrl.toString(),
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ...(!isLoopback ? { ssl: { rejectUnauthorized: true } } : {})
  };
}

export function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required for database access.');
  }
  if (!pool) {
    pool = new Pool(getDatabasePoolConfig());
    pool.on('error', (error) => console.error('Unexpected PostgreSQL pool error:', error));
  }
  return pool;
}

export async function closePool() {
  if (!pool) return;
  await pool.end();
  pool = undefined;
}
