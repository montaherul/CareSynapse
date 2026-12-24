import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { registerHooks } from 'node:module';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import bcrypt from 'bcryptjs';
import { getAuditLogs, resetFakeDatabase } from './support/fakeDatabase.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalDatabaseUrl = process.env.DATABASE_URL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.DATABASE_URL = 'postgresql://test-only.invalid/caresynapse_test';

const fakeDatabaseUrl = new URL('./support/fakeDatabase.js', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'dotenv') {
      return {
        url: 'data:text/javascript,export function config() {}; export default { config() {} };',
        shortCircuit: true
      };
    }
    if (specifier === 'pg') return { url: fakeDatabaseUrl, shortCircuit: true };
    return nextResolve(specifier, context);
  }
});

const { default: app } = await import('../src/app.js');
const server = createServer(app);
let baseUrl;
let users;
let patients;
let credentials;

before(async () => {
  const patientAId = randomUUID();
  const patientBId = randomUUID();
  const roles = ['patient', 'doctor', 'driver', 'admin'];
  const password = randomBytes(32).toString('hex');

  credentials = password;
  users = await Promise.all(roles.map(async (role) => ({
    id: randomUUID(),
    name: `Simulated ${role}`,
    email: `${role}@example.test`,
    password_hash: await bcrypt.hash(password, 4),
    role,
    is_verified: true,
    patient_id: role === 'patient' ? patientAId : null
  })));
  users.push({
    id: randomUUID(),
    name: 'Simulated second patient',
    email: 'patient-other@example.test',
    password_hash: await bcrypt.hash(password, 4),
    role: 'patient',
    is_verified: true,
    patient_id: patientBId
  });
  patients = [
    { id: patientAId, full_name: 'Simulated Patient A' },
    { id: patientBId, full_name: 'Simulated Patient B' }
  ];

  resetFakeDatabase({ users, patients });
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
  return loginWithEmail(`${role}@example.test`);
}

async function loginWithEmail(email) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: credentials })
  });
  return { response, body: await response.json() };
}

test('login issues the fixed user shape and a token for each seeded role', async () => {
  for (const role of ['patient', 'doctor', 'driver', 'admin']) {
    const { response, body } = await loginAs(role);
    const expected = users.find((user) => user.role === role);
    assert.equal(response.status, 200);
    assert.equal(typeof body.token, 'string');
    assert.deepEqual(body.user, { id: expected.id, name: expected.name, role });
  }
});

test('a patient cannot share another patient’s record and the denial is audited', async () => {
  const { response: loginResponse, body: loginBody } = await loginAs('patient');
  assert.equal(loginResponse.status, 200);
  const doctor = users.find((user) => user.role === 'doctor');

  const response = await fetch(`${baseUrl}/api/patients/${patients[1].id}/share`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${loginBody.token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ doctorId: doctor.id })
  });

  assert.equal(response.status, 403);
  assert.equal(typeof (await response.json()).error, 'string');
  assert.ok(getAuditLogs().some((entry) =>
    entry.actor_id === users.find((user) => user.role === 'patient').id &&
    entry.action === 'denied' &&
    entry.entity_id === patients[1].id
  ));
});

test('patient controls shared timeline access and revoke; doctor reads require active share code', async () => {
  resetFakeDatabase({ users, patients });
  const owner = await loginAs('patient');
  const doctor = await loginAs('doctor');
  const otherPatient = await loginWithEmail('patient-other@example.test');
  const ownerUser = users.find((user) => user.role === 'patient');
  const doctorUser = users.find((user) => user.role === 'doctor');

  const created = await fetch(`${baseUrl}/api/patients/${patients[0].id}/share`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${owner.body.token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ doctorId: doctorUser.id })
  });
  const share = await created.json();
  assert.equal(created.status, 200);
  assert.equal(typeof share.shareCode, 'string');
  assert.ok(getAuditLogs().some((entry) =>
    entry.actor_id === ownerUser.id &&
    entry.action === 'share' &&
    entry.entity_type === 'record_share'
  ));

  const sharedTimeline = await fetch(`${baseUrl}/api/patients/${patients[0].id}/shared-timeline`, {
    headers: {
      authorization: `Bearer ${doctor.body.token}`,
      'x-share-code': share.shareCode
    }
  });
  assert.equal(sharedTimeline.status, 200);
  assert.equal(sharedTimeline.headers.get('cache-control'), 'no-store');
  const timeline = await sharedTimeline.json();
  assert.equal(timeline.patient.id, patients[0].id);
  assert.deepEqual(timeline.entries, []);
  assert.deepEqual(timeline.allergies, []);
  assert.deepEqual(timeline.medications, []);
  assert.ok(getAuditLogs().some((entry) =>
    entry.actor_id === doctorUser.id &&
    entry.action === 'view_record' &&
    entry.entity_id === patients[0].id &&
    entry.details.viaShare === true
  ));

  const otherPatientAccess = await fetch(`${baseUrl}/api/patients/${patients[0].id}/shared-timeline`, {
    headers: {
      authorization: `Bearer ${otherPatient.body.token}`,
      'x-share-code': share.shareCode
    }
  });
  assert.equal(otherPatientAccess.status, 403);
  assert.ok(getAuditLogs().some((entry) =>
    entry.actor_id === users.find((user) => user.email === 'patient-other@example.test').id &&
    entry.action === 'denied' &&
    entry.entity_id === patients[0].id
  ));

  const secondShareResponse = await fetch(`${baseUrl}/api/patients/${patients[0].id}/share`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${owner.body.token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ doctorId: doctorUser.id })
  });
  assert.equal(secondShareResponse.status, 200);

  const revoked = await fetch(`${baseUrl}/api/patients/${patients[0].id}/share/revoke`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${owner.body.token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ doctorId: doctorUser.id })
  });
  assert.equal(revoked.status, 200);
  assert.deepEqual(await revoked.json(), { revoked: true, doctorId: doctorUser.id });
  assert.equal(getAuditLogs().filter((entry) =>
    entry.actor_id === ownerUser.id &&
    entry.action === 'share' &&
    entry.entity_type === 'record_share' &&
    entry.details.revoked === true
  ).length, 2);

  const afterRevoke = await fetch(`${baseUrl}/api/patients/${patients[0].id}/shared-timeline`, {
    headers: {
      authorization: `Bearer ${doctor.body.token}`,
      'x-share-code': share.shareCode
    }
  });
  assert.equal(afterRevoke.status, 403);
  assert.ok(getAuditLogs().some((entry) =>
    entry.actor_id === doctorUser.id &&
    entry.action === 'denied' &&
    entry.entity_id === patients[0].id &&
    entry.details.reason === 'shared_access_denied'
  ));
});

test('patient self-encounter listing is empty initially and audits the view', async () => {
  const { response: loginResponse, body: loginBody } = await loginAs('patient');
  assert.equal(loginResponse.status, 200);

  const response = await fetch(`${baseUrl}/api/patients/me/encounters`, {
    headers: { authorization: `Bearer ${loginBody.token}` }
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { entries: [] });

  const patient = users.find((user) => user.role === 'patient');
  assert.ok(getAuditLogs().some((entry) =>
    entry.actor_id === patient.id &&
    entry.action === 'view_record' &&
    entry.entity_type === 'patient' &&
    entry.entity_id === patient.patient_id
  ));
});

test('patient self-encounter creation binds the authenticated patient and audits creation', async () => {
  const { response: loginResponse, body: loginBody } = await loginAs('patient');
  assert.equal(loginResponse.status, 200);

  const response = await fetch(`${baseUrl}/api/patients/me/encounters`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${loginBody.token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ encounterType: 'self-reported' })
  });
  const encounter = await response.json();
  assert.equal(response.status, 201);
  assert.equal(encounter.patient_id, users.find((user) => user.role === 'patient').patient_id);
  assert.equal(encounter.encounter_type, 'self-reported');
  assert.equal(encounter.simulated, true);
  assert.ok(getAuditLogs().some((entry) =>
    entry.actor_id === users.find((user) => user.role === 'patient').id &&
    entry.action === 'create' &&
    entry.entity_type === 'encounter' &&
    entry.entity_id === encounter.id
  ));
});

test('patient cannot supply patientId when creating a self-encounter', async () => {
  const { response: loginResponse, body: loginBody } = await loginAs('patient');
  assert.equal(loginResponse.status, 200);

  const response = await fetch(`${baseUrl}/api/patients/me/encounters`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${loginBody.token}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      patientId: patients[1].id,
      encounterType: 'self-reported'
    })
  });
  assert.equal(response.status, 400);
  assert.equal(typeof (await response.json()).error, 'string');
});

test('only an admin can reset the demo and success uses the fixed response', async () => {
  const patient = await loginAs('patient');
  const denied = await fetch(`${baseUrl}/api/admin/demo-reset`, {
    method: 'POST',
    headers: { authorization: `Bearer ${patient.body.token}` }
  });
  assert.equal(denied.status, 403);
  assert.equal(typeof (await denied.json()).error, 'string');
  const patientUser = users.find((user) => user.role === 'patient');
  assert.ok(getAuditLogs().some((entry) =>
    entry.actor_id === patientUser.id &&
    entry.actor_role === 'patient' &&
    entry.action === 'denied_access' &&
    entry.details.reason === 'insufficient_role'
  ));

  const admin = await loginAs('admin');
  const reset = await fetch(`${baseUrl}/api/admin/demo-reset`, {
    method: 'POST',
    headers: { authorization: `Bearer ${admin.body.token}` }
  });
  assert.equal(reset.status, 200);
  assert.deepEqual(await reset.json(), { ok: true });
});
