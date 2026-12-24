import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { registerHooks } from 'node:module';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import bcrypt from 'bcryptjs';
import {
  getAdminAuditLogs,
  resetAdminFakeDatabase
} from './support/adminFakeDatabase.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalDatabaseUrl = process.env.DATABASE_URL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.DATABASE_URL = 'postgresql://test-only.invalid/caresynapse_admin_test';

const fakeDatabaseUrl = new URL('./support/adminFakeDatabase.js', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'dotenv') {
      return {
        url: 'data:text/javascript,export function config() {}; export default { config() {} };',
        shortCircuit: true
      };
    }
    if (specifier === 'pg') return { url: fakeDatabaseUrl, shortCircuit: true };
    return nextResolve(specifier);
  }
});

const { default: app } = await import('../src/app.js');
const { setSocketEmitter } = await import('../src/sockets/emitter.js');
const server = createServer(app);
const socketEvents = [];
let baseUrl;
let users;
let credentials;
let links;

before(async () => {
  const patientAId = randomUUID();
  const patientBId = randomUUID();
  const password = randomBytes(32).toString('hex');
  credentials = password;
  users = await Promise.all(['patient', 'doctor', 'driver', 'admin'].map(async (role) => ({
    id: randomUUID(),
    name: `Simulated ${role}`,
    email: `${role}@admin-test.example`,
    password_hash: await bcrypt.hash(password, 4),
    role,
    is_verified: true
  })));
  const pendingId = randomUUID();
  const rejectedId = randomUUID();
  const confirmedId = randomUUID();
  links = { pendingId, rejectedId, confirmedId };

  resetAdminFakeDatabase({
    users,
    patients: [
      { id: patientAId, full_name: 'Simulated Patient A' },
      { id: patientBId, full_name: 'Simulated Patient B' }
    ],
    patientLinks: [
      {
        id: pendingId,
        patient_a_id: patientAId,
        patient_b_id: patientBId,
        match_score: 0.97,
        match_reasons: ['simulated-test-match'],
        status: 'pending',
        confirmed_by: null,
        created_at: '2026-01-01T00:00:00.000Z'
      },
      {
        id: rejectedId,
        patient_a_id: patientAId,
        patient_b_id: patientBId,
        match_score: 0.82,
        match_reasons: ['simulated-test-match'],
        status: 'pending',
        confirmed_by: null,
        created_at: '2026-01-02T00:00:00.000Z'
      },
      {
        id: confirmedId,
        patient_a_id: patientAId,
        patient_b_id: patientBId,
        match_score: 0.70,
        match_reasons: ['simulated-test-match'],
        status: 'confirmed',
        confirmed_by: users.find((user) => user.role === 'doctor').id,
        created_at: '2026-01-03T00:00:00.000Z'
      }
    ]
  });
  setSocketEmitter({
    to(room) {
      return {
        emit(event, payload) {
          socketEvents.push({ room, event, payload });
        }
      };
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabaseUrl;
});

async function loginAs(role) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `${role}@admin-test.example`, password: credentials })
  });
  assert.equal(response.status, 200);
  return (await response.json()).token;
}

function authHeaders(token) {
  return { authorization: `Bearer ${token}` };
}

test('admin audit-log listing is admin-only and logs denial and sensitive views', async () => {
  const doctorToken = await loginAs('doctor');
  const deniedResponse = await fetch(`${baseUrl}/api/admin/audit-logs`, {
    headers: authHeaders(doctorToken)
  });
  assert.equal(deniedResponse.status, 403);
  const deniedBody = await deniedResponse.json();
  assert.equal(typeof deniedBody.error, 'string');
  assert.deepEqual(Object.keys(deniedBody), ['error']);
  const doctor = users.find((user) => user.role === 'doctor');
  assert.ok(getAdminAuditLogs().some((entry) =>
    entry.actor_id === doctor.id &&
    entry.action === 'denied_access' &&
    entry.details.reason === 'insufficient_role'
  ));

  const adminToken = await loginAs('admin');
  const response = await fetch(`${baseUrl}/api/admin/audit-logs?limit=1&offset=0`, {
    headers: authHeaders(adminToken)
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.limit, 1);
  assert.equal(body.offset, 0);
  assert.equal(body.entries.length, 1);
  const admin = users.find((user) => user.role === 'admin');
  assert.ok(getAdminAuditLogs().some((entry) =>
    entry.actor_id === admin.id &&
    entry.action === 'view_record' &&
    entry.entity_type === 'audit_log'
  ));

  const filteredResponse = await fetch(
    `${baseUrl}/api/admin/audit-logs?entity_type=user&action=login&actor_id=${admin.id}`,
    { headers: authHeaders(adminToken) }
  );
  assert.equal(filteredResponse.status, 200);
  const filtered = await filteredResponse.json();
  assert.ok(filtered.entries.length > 0);
  assert.ok(filtered.entries.every((entry) =>
    entry.actor_id === admin.id &&
    entry.action === 'login' &&
    entry.entity_type === 'user'
  ));
});

test('audit-log pagination and filters reject malformed or unbounded values', async () => {
  const adminToken = await loginAs('admin');
  for (const query of ['limit=2x', 'limit=201', 'offset=-1', 'offset=100001', 'actorId=not-a-uuid']) {
    const response = await fetch(`${baseUrl}/api/admin/audit-logs?${query}`, {
      headers: authHeaders(adminToken)
    });
    assert.equal(response.status, 400, query);
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ['error']);
    assert.equal(typeof body.error, 'string');
  }
});

test('doctor patient-link listing validates filters and audits the sensitive view', async () => {
  const patientToken = await loginAs('patient');
  const denied = await fetch(`${baseUrl}/api/admin/patient-links`, {
    headers: authHeaders(patientToken)
  });
  assert.equal(denied.status, 403);
  const patient = users.find((user) => user.role === 'patient');
  assert.ok(getAdminAuditLogs().some((entry) =>
    entry.actor_id === patient.id &&
    entry.action === 'denied_access' &&
    entry.details.reason === 'insufficient_role'
  ));

  const doctorToken = await loginAs('doctor');
  const response = await fetch(`${baseUrl}/api/admin/patient-links?status=pending&limit=1`, {
    headers: authHeaders(doctorToken)
  });
  assert.equal(response.status, 200);
  const rows = await response.json();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'pending');
  const doctor = users.find((user) => user.role === 'doctor');
  assert.ok(getAdminAuditLogs().some((entry) =>
    entry.actor_id === doctor.id &&
    entry.action === 'view_record' &&
    entry.entity_type === 'patient_link'
  ));

  const invalid = await fetch(`${baseUrl}/api/admin/patient-links?status=unknown`, {
    headers: authHeaders(doctorToken)
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(Object.keys(await invalid.json()), ['error']);
});

test('only pending links transition and realtime emits follow successful updates', async () => {
  const doctorToken = await loginAs('doctor');
  const confirmResponse = await fetch(`${baseUrl}/api/admin/patient-links/${links.pendingId}/confirm`, {
    method: 'POST',
    headers: authHeaders(doctorToken)
  });
  assert.equal(confirmResponse.status, 200);
  assert.equal((await confirmResponse.json()).status, 'confirmed');
  assert.equal(socketEvents.length, 2);
  assert.ok(socketEvents.every((entry) => entry.event === 'patient-links:updated'));
  assert.deepEqual(
    socketEvents.map((entry) => entry.room).sort(),
    ['role:admin', 'role:doctor']
  );
  const doctor = users.find((user) => user.role === 'doctor');
  assert.ok(getAdminAuditLogs().some((entry) =>
    entry.actor_id === doctor.id &&
    entry.action === 'link' &&
    entry.entity_type === 'patient_link' &&
    entry.entity_id === links.pendingId &&
    entry.details.status === 'confirmed'
  ));

  const repeated = await fetch(`${baseUrl}/api/admin/patient-links/${links.pendingId}/confirm`, {
    method: 'POST',
    headers: authHeaders(doctorToken)
  });
  assert.equal(repeated.status, 409);
  assert.deepEqual(Object.keys(await repeated.json()), ['error']);
  assert.equal(socketEvents.length, 2);

  const rejectResponse = await fetch(`${baseUrl}/api/admin/patient-links/${links.rejectedId}/reject`, {
    method: 'POST',
    headers: authHeaders(doctorToken)
  });
  assert.equal(rejectResponse.status, 200);
  assert.equal((await rejectResponse.json()).status, 'rejected');
  assert.equal(socketEvents.length, 4);
  assert.ok(getAdminAuditLogs().some((entry) =>
    entry.actor_id === doctor.id &&
    entry.action === 'link' &&
    entry.entity_type === 'patient_link' &&
    entry.entity_id === links.rejectedId &&
    entry.details.status === 'rejected'
  ));

  const alreadyConfirmed = await fetch(`${baseUrl}/api/admin/patient-links/${links.confirmedId}/reject`, {
    method: 'POST',
    headers: authHeaders(doctorToken)
  });
  assert.equal(alreadyConfirmed.status, 409);
  assert.equal(socketEvents.length, 4);
});
