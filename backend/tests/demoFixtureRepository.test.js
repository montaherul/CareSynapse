import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import { seedDemoFixture } from '../src/repositories/demoFixtureRepository.js';

function getInsertInfo(statement) {
  const match = statement.text.match(/^INSERT INTO (\w+) \(([^)]+)\)/i);
  assert.ok(match, 'fixture write should be an INSERT statement');
  const columns = match[2].split(',').map((column) => column.trim());
  assert.equal(statement.values.length % columns.length, 0);
  return {
    table: match[1],
    columns,
    rowCount: statement.values.length / columns.length
  };
}

test('demo fixture writes deterministic upserts with expected counts and password hash', async () => {
  const calls = [];
  let releaseCount = 0;
  const client = {
    async query(text, values = []) {
      calls.push({ text, values: [...values] });
      if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(text.trim())) return { rowCount: 0 };

      const { rowCount } = getInsertInfo({ text, values });
      return { rowCount };
    },
    release() {
      releaseCount += 1;
    }
  };
  const pool = { async connect() { return client; } };

  await seedDemoFixture(pool);
  const firstRun = calls.splice(0);
  await seedDemoFixture(pool);
  const secondRun = calls.splice(0);

  assert.deepEqual(secondRun, firstRun);
  assert.equal(releaseCount, 2);
  assert.equal(firstRun[0].text.trim(), 'BEGIN');
  assert.equal(firstRun.at(-1).text.trim(), 'COMMIT');

  const inserts = firstRun.slice(1, -1);
  const expectedCounts = {
    facilities: 4,
    patients: 2,
    users: 4,
    patient_links: 1,
    record_shares: 1,
    audit_logs: 1,
    facility_resources: 11,
    doctor_schedules: 4,
    daily_demand: 90 * 4
  };

  assert.deepEqual(
    Object.fromEntries(inserts.map((statement) => {
      const { table, rowCount } = getInsertInfo(statement);
      return [table, rowCount];
    })),
    expectedCounts
  );
  for (const statement of inserts) {
    assert.match(statement.text, /ON CONFLICT \(id\) DO UPDATE SET/i);
    assert.match(statement.text, /\bWHERE\b/i);
  }

  const userInsert = inserts.find((statement) => getInsertInfo(statement).table === 'users');
  const { columns } = getInsertInfo(userInsert);
  const passwordHashIndex = columns.indexOf('password_hash');
  assert.notEqual(passwordHashIndex, -1);
  const hashes = Array.from({ length: expectedCounts.users }, (_, index) =>
    userInsert.values[index * columns.length + passwordHashIndex]
  );
  assert.equal(new Set(hashes).size, 1);
  assert.equal(await bcrypt.compare('123', hashes[0]), true);
});
