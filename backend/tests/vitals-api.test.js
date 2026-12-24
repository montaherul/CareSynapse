import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { registerHooks } from 'node:module';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import {
  failNextAssessmentInsert,
  getVitalsFakeState,
  resetVitalsFakeDatabase
} from './support/vitalsFakeDatabase.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalDatabaseUrl = process.env.DATABASE_URL;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.DATABASE_URL = 'postgresql://test-only.invalid/vitals_test';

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
        url: new URL('./support/vitalsFakeDatabase.js', import.meta.url).href,
        shortCircuit: true
      };
    }
    return nextResolve(specifier, context);
  }
});

const { default: app } = await import('../src/app.js');
const server = createServer(app);
let baseUrl;
const patientId = randomUUID();
const otherPatientId = randomUUID();
const patientUserId = randomUUID();
const doctorId = randomUUID();
const driverId = randomUUID();
const adminId = randomUUID();

function tokenFor(id, role) {
  return jwt.sign({ id, name: `Simulated ${role}`, role }, process.env.JWT_SECRET);
}

async function request(path, { role = 'doctor', userId = doctorId, method = 'GET', body } = {}) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${tokenFor(userId, role)}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
}

before(async () => {
  resetVitalsFakeDatabase({
    patients: [{ id: patientId }, { id: otherPatientId }],
    users: [
      { id: patientUserId, role: 'patient', patient_id: patientId },
      { id: doctorId, role: 'doctor' },
      { id: driverId, role: 'driver' },
      { id: adminId, role: 'admin' }
    ]
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabaseUrl;
});

test('records vitals and a complete NEWS2 assessment atomically with simulated labeling', async () => {
  const response = await request(`/patients/${patientId}/vitals`, {
    method: 'POST',
    body: {
      respiratory_rate: 16,
      spo2: 97,
      on_oxygen: false,
      systolic_bp: 120,
      pulse: 80,
      consciousness: 'alert',
      temperature_c: 37
    }
  });
  const payload = await response.json();
  assert.equal(response.status, 201);
  assert.equal(payload.vitals.patient_id, patientId);
  assert.equal(payload.assessment.news2_score, 0);
  assert.equal(payload.assessment.band, 'low');
  assert.equal(payload.simulated, true);
  assert.match(payload.disclaimer, /triage support, not diagnosis/i);
  assert.equal(getVitalsFakeState().vitals.length, 1);
  assert.equal(getVitalsFakeState().assessments.length, 1);
  assert.ok(getVitalsFakeState().auditLogs.some((entry) => entry.action === 'create'));
});

test('incomplete measurements are accepted and cannot produce a numeric NEWS2 score', async () => {
  const response = await request(`/patients/${patientId}/vitals`, {
    method: 'POST',
    body: { on_oxygen: true, spo2: 90 }
  });
  const payload = await response.json();
  assert.equal(response.status, 201);
  assert.equal(payload.assessment.band, 'incomplete');
  assert.equal(payload.assessment.news2_score, null);
  assert.ok(payload.assessment.score_breakdown.missingVitals.length > 0);
});

test('assessment insertion failure rolls back the newly recorded vitals', async () => {
  const before = getVitalsFakeState().vitals.length;
  failNextAssessmentInsert();
  const response = await request(`/patients/${patientId}/vitals`, {
    method: 'POST',
    body: { on_oxygen: false, respiratory_rate: 17 }
  });
  assert.equal(response.status, 500);
  assert.equal(getVitalsFakeState().vitals.length, before);
  assert.equal(getVitalsFakeState().assessments.length, before);
});

test('patient reads are limited to their own records and views and denials are audited', async () => {
  const own = await request(`/patients/${patientId}/vitals`, {
    role: 'patient',
    userId: patientUserId
  });
  assert.equal(own.status, 200);
  assert.equal((await own.json()).vitals.length, 2);

  const denied = await request(`/patients/${otherPatientId}/triage`, {
    role: 'patient',
    userId: patientUserId
  });
  assert.equal(denied.status, 403);
  const audits = getVitalsFakeState().auditLogs;
  assert.ok(audits.some((entry) => entry.action === 'view_record' && entry.entity_type === 'vitals'));
  assert.ok(audits.some((entry) => entry.action === 'denied' && entry.details.reason === 'patient_record_not_owned'));
});

test('write and override role limits, value validation, and auditable override behavior', async () => {
  const driverResponse = await request(`/patients/${patientId}/vitals`, {
    role: 'driver',
    userId: driverId,
    method: 'POST',
    body: { on_oxygen: false }
  });
  assert.equal(driverResponse.status, 403);
  assert.ok(getVitalsFakeState().auditLogs.some((entry) =>
    entry.action === 'denied' && entry.details.reason === 'doctor_or_admin_role_required'
  ));

  const invalid = await request(`/patients/${patientId}/vitals`, {
    method: 'POST',
    body: { spo2: 101, on_oxygen: false }
  });
  assert.equal(invalid.status, 400);

  const assessmentId = getVitalsFakeState().assessments[0].id;
  const blankReason = await request(`/patients/${patientId}/triage/${assessmentId}/override`, {
    method: 'POST',
    body: { band: 'high', reason: '   ' }
  });
  assert.equal(blankReason.status, 400);

  const override = await request(`/patients/${patientId}/triage/${assessmentId}/override`, {
    role: 'admin',
    userId: adminId,
    method: 'POST',
    body: { band: 'medium', reason: 'Clinician reassessment' }
  });
  const payload = await override.json();
  assert.equal(override.status, 200);
  assert.equal(payload.assessment.override_band, 'medium');
  assert.equal(payload.assessment.overridden_by, adminId);
  assert.equal(payload.assessment.band, 'low');
  assert.equal(payload.simulated, true);
  assert.ok(getVitalsFakeState().auditLogs.some((entry) =>
    entry.action === 'override' &&
    entry.entity_id === assessmentId &&
    entry.details.reason === 'Clinician reassessment'
  ));
});

test('JWT is required and patient triage retrieval is separately available', async () => {
  const unauthenticated = await fetch(`${baseUrl}/patients/${patientId}/triage`);
  assert.equal(unauthenticated.status, 401);

  const response = await request(`/patients/${patientId}/triage`);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.assessments.length, 2);
  assert.equal(payload.simulated, true);
});
