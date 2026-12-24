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
    if (specifier === 'dotenv') return { url: 'data:text/javascript,export function config() {}; export default { config() {} };', shortCircuit: true };
    if (specifier === 'pg') return { url: fakeDatabaseUrl, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const { default: app } = await import('../src/app.js');
const { setSocketEmitter } = await import('../src/sockets/emitter.js');
const { getPatientUserId } = await import('../src/repositories/patientsRepository.js');
const server = createServer(app);
let baseUrl;
let users;
let credentials;
let facilities;
let resources;
const socketEvents = [];

const centralId = randomUUID();
const districtId = randomUUID();
const upazilaId = randomUUID();
const centralBedId = randomUUID();

before(async () => {
  credentials = randomBytes(32).toString('hex');
  const patientId = randomUUID();
  const makeUser = async (role, extra = {}) => ({
    id: randomUUID(),
    name: `Simulated ${role}`,
    email: `${role}@example.test`,
    password_hash: await bcrypt.hash(credentials, 4),
    role,
    is_verified: true,
    is_online: false,
    ...extra,
  });
  users = {
    patient: await makeUser('patient', { patient_id: patientId }),
    doctor: await makeUser('doctor'),
    driver: await makeUser('driver'),
    admin: await makeUser('admin'),
  };
  users.patient.patient_id = patientId;

  facilities = [
    { id: centralId, name: 'Central (SIMULATED)', latitude: 23.81, longitude: 90.41 },
    { id: districtId, name: 'District (SIMULATED)', latitude: 23.62, longitude: 90.5 },
    { id: upazilaId, name: 'Upazila (SIMULATED)', latitude: 23.65, longitude: 90.6 },
  ];
  resources = [
    { id: centralBedId, facility_id: centralId, resource_type: 'bed', specialty: 'general', total: 10, available: 1, upcoming_free: 2, version: 1 },
    { id: randomUUID(), facility_id: districtId, resource_type: 'bed', specialty: 'general', total: 5, available: 3, upcoming_free: 1, version: 1 },
    { id: randomUUID(), facility_id: upazilaId, resource_type: 'bed', specialty: 'general', total: 5, available: 2, upcoming_free: 0, version: 1 },
  ];
  const schedules = [
    { id: randomUUID(), doctor_id: users.doctor.id, facility_id: centralId, day_of_week: 1, start_time: '09:00:00', end_time: '17:00:00', is_on_call: false },
  ];

  resetFakeDatabase({
    users: Object.values(users),
    patients: [{ id: patientId, full_name: 'Simulated Patient' }],
    facilities,
    resources,
    schedules,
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
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabaseUrl;
});

async function loginAs(role) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `${role}@example.test`, password: credentials }),
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  return body.token;
}

async function call(role, method, path, body) {
  const token = await loginAs(role);
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

function roomsFor(event) {
  return socketEvents
    .filter((entry) => entry.event === event)
    .map((entry) => entry.room);
}

test('patient record mapping resolves authenticated user IDs and missing mappings remain null', async () => {
  assert.equal(
    await getPatientUserId(users.patient.patient_id),
    users.patient.id
  );
  assert.equal(await getPatientUserId(randomUUID()), null);
});

test('capacity board, facility capacity and upcoming beds', async () => {
  const board = await call('doctor', 'GET', '/api/capacity-board');
  assert.equal(board.status, 200);
  assert.equal(board.body.length, 3);

  const capacity = await call('doctor', 'GET', `/api/facilities/${centralId}/capacity`);
  assert.equal(capacity.status, 200);
  assert.equal(capacity.body.totals.available, 1);

  const upcoming = await call('doctor', 'GET', `/api/facilities/${centralId}/upcoming-beds`);
  assert.equal(upcoming.status, 200);
  assert.ok(upcoming.body.length >= 1);

  const missing = await call('doctor', 'GET', `/api/facilities/${randomUUID()}/capacity`);
  assert.equal(missing.status, 404);
});

test('doctor schedule conflict check with RBAC', async () => {
  const overlap = await call('doctor', 'POST', '/api/doctor-schedules/check-conflict', {
    doctorId: users.doctor.id, dayOfWeek: 1, startTime: '10:00', endTime: '12:00',
  });
  assert.equal(overlap.status, 200);
  assert.equal(overlap.body.conflict, true);

  const free = await call('doctor', 'POST', '/api/doctor-schedules/check-conflict', {
    doctorId: users.doctor.id, dayOfWeek: 1, startTime: '18:00', endTime: '19:00',
  });
  assert.equal(free.body.conflict, false);

  const badDay = await call('doctor', 'POST', '/api/doctor-schedules/check-conflict', {
    doctorId: users.doctor.id, dayOfWeek: 9, startTime: '10:00', endTime: '12:00',
  });
  assert.equal(badDay.status, 400);

  const asPatient = await call('patient', 'POST', '/api/doctor-schedules/check-conflict', {
    doctorId: users.doctor.id, dayOfWeek: 1, startTime: '10:00', endTime: '12:00',
  });
  assert.equal(asPatient.status, 403);
});

test('referral creation ranks hospitals; patient cannot create', async () => {
  socketEvents.length = 0;
  const created = await call('doctor', 'POST', '/api/referrals', {
    patientId: users.patient.patient_id,
    fromFacilityId: upazilaId,
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.status, 'requested');
  assert.equal(typeof created.body.rank_score, 'number');
  assert.ok(created.body.score_breakdown.specialty !== undefined);
  const referralRooms = roomsFor('referral:updated');
  assert.ok(referralRooms.includes('role:doctor'));
  assert.ok(referralRooms.includes('role:admin'));
  assert.ok(referralRooms.includes(`user:${users.patient.id}`));
  assert.ok(!referralRooms.includes(`user:${users.patient.patient_id}`));
  assert.ok(!referralRooms.includes('role:patient'));

  const asPatient = await call('patient', 'POST', '/api/referrals', {
    patientId: users.patient.patient_id,
  });
  assert.equal(asPatient.status, 403);
});

test('atomic bed hold: exactly one racer wins the last bed', async () => {
  socketEvents.length = 0;
  const patientId = users.patient.patient_id;
  const make = async () => {
    const res = await call('doctor', 'POST', '/api/referrals', { patientId, toFacilityId: centralId });
    assert.equal(res.status, 201);
    return res.body;
  };
  const first = await make();
  const second = await make();

  const accept1 = await call('doctor', 'POST', `/api/referrals/${first.id}/accept`, { version: 1 });
  assert.equal(accept1.status, 200);
  assert.equal(accept1.body.status, 'held');
  const heldRooms = roomsFor('referral:updated');
  assert.ok(heldRooms.includes('role:doctor'));
  assert.ok(heldRooms.includes('role:admin'));
  assert.ok(heldRooms.includes(`user:${users.patient.id}`));
  assert.ok(!heldRooms.includes(`user:${patientId}`));
  assert.ok(!heldRooms.includes('role:patient'));

  const accept2 = await call('doctor', 'POST', `/api/referrals/${second.id}/accept`, { version: 1 });
  assert.equal(accept2.status, 409);

  const capacity = await call('doctor', 'GET', `/api/facilities/${centralId}/capacity`);
  const bed = capacity.body.resources.find((r) => r.id === centralBedId);
  assert.equal(bed.available, 0);
  assert.equal(bed.version, 2);

  const logs = getAuditLogs();
  assert.ok(logs.some((l) => l.action === 'bed_hold' && l.entity_id === first.id));
  assert.ok(logs.some((l) => l.action === 'bed_hold_conflict' && l.entity_id === second.id));

  const patientAccept = await call('patient', 'POST', `/api/referrals/${second.id}/accept`, { version: 2 });
  assert.equal(patientAccept.status, 403);
});

test('referral decline flow', async () => {
  socketEvents.length = 0;
  const created = await call('doctor', 'POST', '/api/referrals', {
    patientId: users.patient.patient_id,
    toFacilityId: districtId,
  });
  assert.equal(created.status, 201);

  const declined = await call('doctor', 'POST', `/api/referrals/${created.body.id}/decline`, { reason: 'No suitable bed' });
  assert.equal(declined.status, 200);
  assert.equal(declined.body.status, 'declined');
  const declineRooms = roomsFor('referral:updated');
  assert.ok(declineRooms.includes('role:doctor'));
  assert.ok(declineRooms.includes('role:admin'));
  assert.ok(declineRooms.includes(`user:${users.patient.id}`));
  assert.ok(!declineRooms.includes(`user:${users.patient.patient_id}`));
  assert.ok(!declineRooms.includes('role:patient'));

  const again = await call('doctor', 'POST', `/api/referrals/${created.body.id}/decline`, { reason: 'again' });
  assert.equal(again.status, 409);
});

test('driver availability reads and toggles without inventing account state', async () => {
  const initial = await call('driver', 'GET', '/api/drivers/me/online');
  assert.equal(initial.status, 200);
  assert.deepEqual(initial.body, { online: false });

  const online = await call('driver', 'POST', '/api/drivers/me/online', { online: true });
  assert.equal(online.status, 200);
  assert.equal(online.body.is_online, true);

  const loaded = await call('driver', 'GET', '/api/drivers/me/online');
  assert.equal(loaded.status, 200);
  assert.deepEqual(loaded.body, { online: true });

  const denied = await call('patient', 'GET', '/api/drivers/me/online');
  assert.equal(denied.status, 403);

  await call('driver', 'POST', '/api/drivers/me/online', { online: false });
});

test('ambulance flow: offline driver blocked, online accept and trip transitions', async () => {
  socketEvents.length = 0;
  const created = await call('patient', 'POST', '/api/ambulance-requests', { pickupText: 'Home (SIMULATED)' });
  assert.equal(created.status, 201);
  assert.equal(created.body.status, 'requested');
  const requestId = created.body.id;
  const createRooms = roomsFor('ambulance:updated');
  assert.ok(createRooms.includes('role:driver'));
  assert.ok(createRooms.includes('role:doctor'));
  assert.ok(createRooms.includes('role:admin'));
  assert.ok(createRooms.includes(`user:${users.patient.id}`));
  assert.ok(!createRooms.includes(`user:${users.patient.patient_id}`));
  assert.ok(!createRooms.includes('role:patient'));

  const offlineAccept = await call('driver', 'POST', `/api/ambulance-requests/${requestId}/accept`, {});
  assert.equal(offlineAccept.status, 403);

  const online = await call('driver', 'POST', '/api/drivers/me/online', { online: true });
  assert.equal(online.status, 200);
  assert.equal(online.body.is_online, true);

  const accepted = await call('driver', 'POST', `/api/ambulance-requests/${requestId}/accept`, {});
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.status, 'accepted');
  assert.equal(accepted.body.driver_id, users.driver.id);
  const acceptRooms = roomsFor('ambulance:updated');
  assert.ok(acceptRooms.includes('role:driver'));
  assert.ok(acceptRooms.includes('role:doctor'));
  assert.ok(acceptRooms.includes('role:admin'));
  assert.ok(acceptRooms.includes(`user:${users.driver.id}`));
  assert.ok(acceptRooms.includes(`user:${users.patient.id}`));
  assert.ok(!acceptRooms.includes(`user:${users.patient.patient_id}`));
  assert.ok(!acceptRooms.includes('role:patient'));

  const skip = await call('driver', 'POST', `/api/ambulance-requests/${requestId}/status`, { status: 'reached' });
  assert.equal(skip.status, 409);

  for (const status of ['on_the_way', 'picked_up', 'reached']) {
    socketEvents.length = 0;
    const step = await call('driver', 'POST', `/api/ambulance-requests/${requestId}/status`, { status });
    assert.equal(step.status, 200);
    assert.equal(step.body.status, status);
    const statusRooms = roomsFor('ambulance:updated');
    assert.ok(statusRooms.includes('role:doctor'));
    assert.ok(statusRooms.includes('role:admin'));
    assert.ok(statusRooms.includes(`user:${users.driver.id}`));
    assert.ok(statusRooms.includes(`user:${users.patient.id}`));
    assert.ok(!statusRooms.includes(`user:${users.patient.patient_id}`));
    assert.ok(!statusRooms.includes('role:driver'));
  }

  const doctorAccept = await call('doctor', 'POST', `/api/ambulance-requests/${requestId}/accept`, {});
  assert.equal(doctorAccept.status, 403);

  socketEvents.length = 0;
  const unassignedCancelRequest = await call('patient', 'POST', '/api/ambulance-requests', {
    pickupText: 'Admin cancellation (SIMULATED)'
  });
  assert.equal(unassignedCancelRequest.status, 201);
  socketEvents.length = 0;
  const unassignedCancel = await call(
    'admin',
    'POST',
    `/api/ambulance-requests/${unassignedCancelRequest.body.id}/status`,
    { status: 'cancelled' }
  );
  assert.equal(unassignedCancel.status, 200);
  const unassignedCancelRooms = roomsFor('ambulance:updated');
  assert.ok(unassignedCancelRooms.includes('role:driver'));
  assert.ok(unassignedCancelRooms.includes('role:doctor'));
  assert.ok(unassignedCancelRooms.includes('role:admin'));
  assert.ok(unassignedCancelRooms.includes(`user:${users.patient.id}`));
  assert.ok(!unassignedCancelRooms.includes(`user:${users.patient.patient_id}`));

  const assignedCancelRequest = await call('patient', 'POST', '/api/ambulance-requests', {
    pickupText: 'Assigned cancellation (SIMULATED)'
  });
  assert.equal(assignedCancelRequest.status, 201);
  const assignedAccepted = await call(
    'driver',
    'POST',
    `/api/ambulance-requests/${assignedCancelRequest.body.id}/accept`,
    {}
  );
  assert.equal(assignedAccepted.status, 200);
  socketEvents.length = 0;
  const assignedCancel = await call(
    'admin',
    'POST',
    `/api/ambulance-requests/${assignedCancelRequest.body.id}/status`,
    { status: 'cancelled' }
  );
  assert.equal(assignedCancel.status, 200);
  const assignedCancelRooms = roomsFor('ambulance:updated');
  assert.ok(assignedCancelRooms.includes('role:doctor'));
  assert.ok(assignedCancelRooms.includes('role:admin'));
  assert.ok(assignedCancelRooms.includes(`user:${users.driver.id}`));
  assert.ok(assignedCancelRooms.includes(`user:${users.patient.id}`));
  assert.ok(!assignedCancelRooms.includes(`user:${users.patient.patient_id}`));
  assert.ok(!assignedCancelRooms.includes('role:driver'));
});

test('missing patient mapping omits patient room and role fallback', async () => {
  socketEvents.length = 0;
  const missingPatientId = randomUUID();
  const created = await call('doctor', 'POST', '/api/ambulance-requests', {
    patientId: missingPatientId,
    pickupText: 'Missing mapping (SIMULATED)'
  });
  assert.equal(created.status, 201);

  const rooms = roomsFor('ambulance:updated');
  assert.ok(rooms.includes('role:driver'));
  assert.ok(rooms.includes('role:doctor'));
  assert.ok(rooms.includes('role:admin'));
  assert.ok(!rooms.includes(`user:${missingPatientId}`));
  assert.ok(!rooms.includes('role:patient'));
});

test('concurrent drivers cannot accept the same request twice', async () => {
  const created = await call('patient', 'POST', '/api/ambulance-requests', {
    pickupText: 'Concurrent acceptance (SIMULATED)'
  });
  assert.equal(created.status, 201);

  await call('driver', 'POST', '/api/drivers/me/online', { online: true });
  const [first, second] = await Promise.all([
    call('driver', 'POST', `/api/ambulance-requests/${created.body.id}/accept`, {}),
    call('driver', 'POST', `/api/ambulance-requests/${created.body.id}/accept`, {})
  ]);

  assert.equal(first.status, 200);
  assert.equal(second.status, 409);
  await call('driver', 'POST', '/api/drivers/me/online', { online: false });
});
