import '../backend/src/config/env.js';
import { closePool, getPool } from '../backend/src/config/db.js';
import { seedDemoFixture } from '../backend/src/repositories/demoFixtureRepository.js';

function getExplicitLocalDatabaseUrl() {
  if (process.env.CARESYNAPSE_ALLOW_SEED !== 'true') {
    throw new Error('Set CARESYNAPSE_ALLOW_SEED=true to explicitly enable local fixture seeding.');
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL must point to the intended PostgreSQL database.');
  }

  let databaseUrl;
  try {
    databaseUrl = new URL(connectionString);
  } catch {
    throw new Error('DATABASE_URL is not a valid PostgreSQL URL.');
  }

  if (!['postgres:', 'postgresql:'].includes(databaseUrl.protocol)) {
    throw new Error('DATABASE_URL must use PostgreSQL.');
  }

  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname);
  if (!isLoopback && process.env.CARESYNAPSE_ALLOW_REMOTE_SEED !== 'true') {
    throw new Error('Set CARESYNAPSE_ALLOW_REMOTE_SEED=true to explicitly enable remote fixture seeding.');
  }

  return connectionString;
}

async function main() {
  getExplicitLocalDatabaseUrl();
  const pool = getPool();

  try {
    await seedDemoFixture(pool);
    console.log('Simulated CareSynapse fixtures seeded deterministically.');
  } finally {
    await closePool();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
