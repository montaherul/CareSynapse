import './env.js';
import pg from 'pg';

const { Pool } = pg;
let pool;

// Supabase URLs carry sslmode=require, which current pg treats as verify-full;
// Node then rejects Supabase's certificate chain. Strip it and use encrypted
// TLS without chain verification for remote databases (demo data only).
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
