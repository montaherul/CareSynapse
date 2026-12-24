import { auditServiceAction } from '../middleware/audit.js';
import {
  assignDriver,
  getAmbulanceRequestById,
  getDriverById,
  insertAmbulanceRequest,
  listAmbulanceRequests as listAmbulanceRequestsFromDb,
  setDriverOnline as setDriverOnlineInDb,
  updateAmbulanceStatus
} from '../repositories/ambulanceRepository.js';
import { getPatientForUser, getPatientUserId } from '../repositories/patientsRepository.js';
import { getReferralById } from '../repositories/referralsRepository.js';
import { emitEventToRooms } from '../sockets/emitter.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const UPDATABLE_STATUSES = new Set(['on_the_way', 'picked_up', 'reached', 'cancelled']);

// Forward trip flow; cancellation is handled separately (allowed from
// requested/accepted by an admin or the assigned driver).
const ALLOWED_TRANSITIONS = {
  accepted: new Set(['on_the_way']),
  on_the_way: new Set(['picked_up']),
  picked_up: new Set(['reached'])
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

async function logDenied(user, entityId, reason) {
  await auditServiceAction({
    actor: user,
    action: 'denied_access',
    entityType: 'ambulance_request',
    entityId: isUuid(entityId) ? entityId : null,
    details: { reason }
  });
}

function optionalUuid(value, field) {
  if (value === undefined || value === null) return null;
  if (!isUuid(value)) {
    throw new HttpError(400, `${field} must be a valid UUID.`);
  }
  return value;
}

async function resolveOwnPatient(user) {
  const patient = await getPatientForUser(user.id);
  if (!patient) {
    await logDenied(user, null, 'patient_record_not_linked');
    throw new HttpError(404, 'Patient record not found.');
  }
  return patient;
}

export async function requestAmbulance(user, input) {
  if (!['patient', 'doctor', 'admin'].includes(user?.role)) {
    await logDenied(user, null, 'insufficient_role');
    throw new HttpError(403, 'Only patients, doctors, or admins can request an ambulance.');
  }

  let data = input ?? {};
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpError(400, 'A JSON object is required.');
  }

  let pickupText = null;
  if (data.pickupText !== undefined && data.pickupText !== null) {
    if (typeof data.pickupText !== 'string') {
      throw new HttpError(400, 'pickupText must be a string.');
    }
    const trimmed = data.pickupText.trim();
    pickupText = trimmed.length > 0 ? trimmed : null;
  }

  const destinationFacilityId = optionalUuid(data.destinationFacilityId, 'destinationFacilityId');
  const referralId = optionalUuid(data.referralId, 'referralId');

  let etaMinutes = null;
  if (data.etaMinutes !== undefined && data.etaMinutes !== null) {
    if (!Number.isInteger(data.etaMinutes) || data.etaMinutes < 0) {
      throw new HttpError(400, 'etaMinutes must be a non-negative integer.');
    }
    etaMinutes = data.etaMinutes;
  }

  let patientId;
  if (user.role === 'patient') {
    // A patient always requests for their own linked record; any
    // patientId in the input is ignored/overridden.
    const patient = await resolveOwnPatient(user);
    patientId = patient.id;
  } else {
    if (!isUuid(data.patientId)) {
      throw new HttpError(400, 'patientId must be a valid UUID.');
    }
    patientId = data.patientId;
  }

  if (referralId) {
    const referral = await getReferralById(referralId);
    if (!referral) {
      throw new HttpError(404, 'Referral not found.');
    }
    if (String(referral.patient_id).toLowerCase() !== String(patientId).toLowerCase()) {
      await logDenied(user, referralId, 'referral_not_owned');
      throw new HttpError(403, 'Referral does not belong to this patient.');
    }
  }

  let request;
  try {
    request = await insertAmbulanceRequest({
      patientId,
      referralId,
      pickupText,
      destinationFacilityId,
      etaMinutes
    });
  } catch (error) {
    if (error.code === '23503') {
      throw new HttpError(404, 'Patient, referral or facility not found.');
    }
    throw error;
  }

  await auditServiceAction({
    actor: user,
    action: 'ambulance_requested',
    entityType: 'ambulance_request',
    entityId: request.id,
    details: { patientId }
  });
  const patientUserId = request.patient_id
    ? await getPatientUserId(request.patient_id)
    : null;
  emitEventToRooms(
    'ambulance:updated',
    { request: { id: request.id, status: request.status, driver_id: request.driver_id } },
    [
      'role:driver',
      'role:doctor',
      'role:admin',
      ...(patientUserId ? [`user:${patientUserId}`] : [])
    ]
  );
  return request;
}

export async function listAmbulanceRequests(user, query = {}) {
  const filters = query && typeof query === 'object' && !Array.isArray(query) ? query : {};
  const status = filters.status || undefined;

  if (user?.role === 'patient') {
    const patient = await resolveOwnPatient(user);
    return listAmbulanceRequestsFromDb({ patientId: patient.id, status });
  }

  if (user?.role === 'driver') {
    if (filters.driverId && !isUuid(filters.driverId)) {
      throw new HttpError(400, 'driverId must be a valid UUID.');
    }
    // A driver sees their own trips plus open (requested) ones. With an
    // explicit driverId/status the repository narrows first, then the
    // same own-or-requested rule is applied in JS. scope=open means
    // only unassigned requested trips.
    const statusFilter = filters.scope === 'open' ? 'requested' : status;
    const rows = filters.driverId
      ? await listAmbulanceRequestsFromDb({ status: statusFilter, driverId: filters.driverId })
      : await listAmbulanceRequestsFromDb({ status: statusFilter });
    return rows.filter((row) => {
      if (filters.scope === 'open') {
        return row.status === 'requested' && !row.driver_id;
      }
      return row.driver_id === user.id || row.status === 'requested';
    });
  }

  if (user?.role === 'admin' || user?.role === 'doctor') {
    if (filters.driverId && !isUuid(filters.driverId)) {
      throw new HttpError(400, 'driverId must be a valid UUID.');
    }
    if (filters.patientId && !isUuid(filters.patientId)) {
      throw new HttpError(400, 'patientId must be a valid UUID.');
    }
    return listAmbulanceRequestsFromDb({
      status,
      driverId: filters.driverId || undefined,
      patientId: filters.patientId || undefined
    });
  }

  await logDenied(user, null, 'insufficient_role');
  throw new HttpError(403, 'Insufficient permissions.');
}

export async function acceptAmbulance(user, id) {
  if (user?.role !== 'driver') {
    await logDenied(user, id, 'insufficient_role');
    throw new HttpError(403, 'Only drivers can accept ambulance trips.');
  }
  if (!isUuid(id)) {
    throw new HttpError(400, 'A valid ambulance request ID is required.');
  }

  const driver = await getDriverById(user.id);
  if (!driver) {
    await logDenied(user, id, 'driver_not_found');
    throw new HttpError(404, 'Driver not found.');
  }
  if (!driver.is_online) {
    await logDenied(user, id, 'driver_offline');
    throw new HttpError(403, 'Driver must be online to accept trips.');
  }

  const request = await assignDriver(id, user.id);
  if (!request) {
    const existing = await getAmbulanceRequestById(id);
    if (!existing) {
      throw new HttpError(404, 'Ambulance request not found.');
    }
    throw new HttpError(409, 'Request is no longer open.');
  }

  await auditServiceAction({
    actor: user,
    action: 'ambulance_accepted',
    entityType: 'ambulance_request',
    entityId: request.id,
    details: { driverId: user.id }
  });
  const patientUserId = request.patient_id
    ? await getPatientUserId(request.patient_id)
    : null;
  emitEventToRooms(
    'ambulance:updated',
    { request: { id: request.id, status: request.status, driver_id: request.driver_id } },
    [
      'role:driver',
      'role:doctor',
      'role:admin',
      ...(request.driver_id ? [`user:${request.driver_id}`] : []),
      ...(patientUserId ? [`user:${patientUserId}`] : [])
    ]
  );
  return request;
}

export async function updateTripStatus(user, id, status) {
  // Accept either a bare status string or a { status } body object.
  const nextStatus = status && typeof status === 'object' ? status.status : status;

  if (user?.role !== 'driver' && user?.role !== 'admin') {
    await logDenied(user, id, 'insufficient_role');
    throw new HttpError(403, 'Only drivers or admins can update trip status.');
  }
  if (!isUuid(id)) {
    throw new HttpError(400, 'A valid ambulance request ID is required.');
  }
  if (!UPDATABLE_STATUSES.has(nextStatus)) {
    throw new HttpError(400, 'status must be one of on_the_way, picked_up, reached, cancelled.');
  }

  const current = await getAmbulanceRequestById(id);
  if (!current) {
    throw new HttpError(404, 'Ambulance request not found.');
  }

  if (user.role === 'driver' && current.driver_id !== user.id) {
    await logDenied(user, id, 'driver_not_assigned');
    throw new HttpError(403, 'Only the assigned driver can update this trip.');
  }

  const forwardAllowed = ALLOWED_TRANSITIONS[current.status]?.has(nextStatus) ?? false;
  const cancellationAllowed =
    nextStatus === 'cancelled' && (current.status === 'requested' || current.status === 'accepted');
  if (!forwardAllowed && !cancellationAllowed) {
    throw new HttpError(409, `Invalid status transition: ${current.status} -> ${nextStatus}.`);
  }

  const request = await updateAmbulanceStatus(id, nextStatus, user.role === 'driver' ? user.id : null);
  if (!request) {
    const existing = await getAmbulanceRequestById(id);
    if (!existing) {
      throw new HttpError(404, 'Ambulance request not found.');
    }
    throw new HttpError(409, `Invalid status transition: ${current.status} -> ${nextStatus}.`);
  }

  await auditServiceAction({
    actor: user,
    action: 'ambulance_status',
    entityType: 'ambulance_request',
    entityId: request.id,
    details: { status: nextStatus }
  });
  const patientUserId = request.patient_id
    ? await getPatientUserId(request.patient_id)
    : null;
  const recipientRooms = [
    'role:doctor',
    'role:admin',
    ...(request.driver_id ? [`user:${request.driver_id}`] : []),
    ...(patientUserId ? [`user:${patientUserId}`] : [])
  ];
  if (
    user.role === 'admin' &&
    nextStatus === 'cancelled' &&
    current.status === 'requested' &&
    !current.driver_id
  ) {
    recipientRooms.unshift('role:driver');
  }
  emitEventToRooms(
    'ambulance:updated',
    { request: { id: request.id, status: request.status, driver_id: request.driver_id } },
    recipientRooms
  );
  return request;
}

export async function setDriverOnline(user, online) {
  // Accept either a bare boolean or a { online } body object.
  const value = online && typeof online === 'object' ? online.online : online;

  if (user?.role !== 'driver') {
    await logDenied(user, null, 'insufficient_role');
    throw new HttpError(403, 'Only drivers can change driver availability.');
  }
  if (typeof value !== 'boolean') {
    throw new HttpError(400, 'online must be a boolean.');
  }

  const driver = await setDriverOnlineInDb(user.id, value);
  if (!driver) {
    await logDenied(user, null, 'driver_not_found');
    throw new HttpError(404, 'Driver not found.');
  }

  await auditServiceAction({
    actor: user,
    action: 'driver_online_toggle',
    entityType: 'user',
    entityId: driver.id,
    details: { online: value }
  });
  return driver;
}

export async function getDriverOnline(user) {
  if (user?.role !== 'driver') {
    await logDenied(user, null, 'insufficient_role');
    throw new HttpError(403, 'Only drivers can read driver availability.');
  }
  const driver = await getDriverById(user.id);
  if (!driver) {
    await logDenied(user, null, 'driver_not_found');
    throw new HttpError(404, 'Driver not found.');
  }
  return { online: Boolean(driver.is_online) };
}

export function getServiceError(error) {
  if (error instanceof HttpError) return { status: error.status, message: error.message };
  return { status: 500, message: 'Internal server error.' };
}
