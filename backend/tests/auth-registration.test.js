import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { registerHooks } from 'node:module';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import { getAuditLogs, resetFakeDatabase } from './support/fakeDatabase.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalDatabaseUrl = process.env.DATABASE_URL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.DATABASE_URL = 'postgresql://test-only.invalid/caresynapse_test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'dotenv') {
      return {
        url: 'data:text/javascript,export function config() {}; export default { config() {} };',
        shortCircuit: true
      };
    }
    if (specifier === 'pg') {
      return {
        url: new URL('./support/fakeDatabase.js', import.meta.url).href,
        shortCircuit: true
      };
    }
    return nextResolve(specifier, context);
  }
});

const { default: app } = await import('../src/app.js');
const server = createServer(app);
let baseUrl;

before(async () => {
  resetFakeDatabase();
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

test('patient registration creates a linked account and staff roles self-register as active accounts', async () => {
  const registration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: '  Simulated New Patient ',
      email: '  NEW.PATIENT@EXAMPLE.TEST ',
      password: 'secure-demo-password'
    })
  });
  const created = await registration.json();

  assert.equal(registration.status, 201);
  assert.equal(typeof created.token, 'string');
  assert.equal(created.user.name, 'Simulated New Patient');
  assert.equal(created.user.role, 'patient');
  assert.equal('password_hash' in created.user, false);

  const timeline = await fetch(`${baseUrl}/api/patients/me/timeline`, {
    headers: { authorization: `Bearer ${created.token}` }
  });
  assert.equal(timeline.status, 200);
  assert.equal((await timeline.json()).patient.full_name, 'Simulated New Patient');

  const duplicate = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Another Name',
      email: 'new.patient@example.test',
      password: 'secure-demo-password'
    })
  });
  assert.equal(duplicate.status, 409);

  for (const role of ['doctor', 'driver']) {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: `Simulated ${role}`,
        email: `new.${role}@example.test`,
        password: 'secure-demo-password',
        role
      })
    });
    const createdStaffAccount = await response.json();

    assert.equal(response.status, 201);
    assert.equal(createdStaffAccount.user.role, role);
    assert.equal(typeof createdStaffAccount.token, 'string');
    assert.ok(!('password_hash' in createdStaffAccount.user));
  }

  const adminSignup = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Simulated Admin',
      email: 'new.admin@example.test',
      password: 'secure-demo-password',
      role: 'admin'
    })
  });
  assert.equal(adminSignup.status, 403);
  assert.ok(getAuditLogs().some((entry) => entry.action === 'create' && entry.actor_role === 'patient'));
  assert.ok(getAuditLogs().some((entry) => entry.action === 'create' && entry.actor_role === 'doctor'));
  assert.ok(getAuditLogs().some((entry) => entry.action === 'create' && entry.actor_role === 'driver'));
});

test('patient registration validates name, email, and minimum password length', async () => {
  for (const body of [
    { name: '', email: 'valid@example.test', password: 'secure-demo-password' },
    { name: 'Valid Name', email: 'not-an-email', password: 'secure-demo-password' },
    { name: 'Valid Name', email: 'valid@example.test', password: 'short' }
  ]) {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    assert.equal(response.status, 400);
  }
});

test('registration rejects unknown roles', async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Invalid Role',
      email: 'invalid.role@example.test',
      password: 'secure-demo-password',
      role: 'referral'
    })
  });

  assert.equal(response.status, 400);
});
