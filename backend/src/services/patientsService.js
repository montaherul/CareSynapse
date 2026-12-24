import { randomBytes } from 'node:crypto';
import { auditServiceAction } from '../middleware/audit.js';
import {
  addEncounter,
  listEncountersByPatientId
} from '../repositories/encountersRepository.js';
import {
  getPatientById,
  getPatientForUser,
  getUserById,
  listPatientAllergies,
  listPatientMedications
} from '../repositories/patientsRepository.js';
import { createRecordShare, getActiveShare, revokeShare } from '../repositories/sharesRepository.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

async function logDenied(user, entityType, entityId, reason) {
  await auditServiceAction({
    actor: user,
    action: 'denied',
    entityType,
    entityId: isUuid(entityId) ? entityId : null,
    details: { reason }
  });
}

async function requireUserId(user) {
  if (!isUuid(user?.id)) {
    await logDenied(user, 'patient', null, 'invalid_actor');
    throw new HttpError(401, 'Authentication required.');
  }
}

function markSimulated(record) {
  return { ...record, simulated: true };
}

export async function getMyTimeline(user) {
  await requireUserId(user);
  if (user.role !== 'patient') {
    await logDenied(user, 'patient', null, 'patient_role_required');
    throw new HttpError(403, 'Patient access required.');
  }

  const patient = await getPatientForUser(user.id);
  if (!patient) {
    await logDenied(user, 'patient', null, 'patient_record_not_linked');
    throw new HttpError(404, 'Patient record not found.');
  }

  const [entries, allergies, medications] = await Promise.all([
    listEncountersByPatientId(patient.id),
    listPatientAllergies(patient.id),
    listPatientMedications(patient.id)
  ]);
  const records = [
    { entityType: 'patient', entityId: patient.id },
    ...entries.map(({ id }) => ({ entityType: 'encounter', entityId: id })),
    ...allergies.map(({ id }) => ({ entityType: 'allergy', entityId: id })),
    ...medications.map(({ id }) => ({ entityType: 'medication', entityId: id }))
  ];

  await Promise.all(records.map(({ entityType, entityId }) => auditServiceAction({
    actor: user,
    action: 'view_record',
    entityType,
    entityId,
    details: { simulated: true }
  })));

  return {
    patient: markSimulated(patient),
    entries: entries.map(markSimulated),
    allergies: allergies.map(markSimulated),
    medications: medications.map(markSimulated)
  };
}

export async function sharePatientRecord(user, patientId, doctorId) {
  await requireUserId(user);
  if (!isUuid(patientId) || !isUuid(doctorId)) {
    throw new HttpError(400, 'A valid patient ID and doctorId are required.');
  }
  if (user.role !== 'patient') {
    await logDenied(user, 'patient', patientId, 'patient_role_required');
    throw new HttpError(403, 'Patient access required.');
  }

  const patient = await getPatientForUser(user.id);
  if (!patient) {
    await logDenied(user, 'patient', patientId, 'patient_record_not_linked');
    throw new HttpError(404, 'Patient record not found.');
  }
  if (patient.id.toLowerCase() !== patientId.toLowerCase()) {
    await logDenied(user, 'patient', patientId, 'patient_record_not_owned');
    throw new HttpError(403, 'Access denied.');
  }

  const doctor = await getUserById(doctorId);
  if (!doctor) {
    await logDenied(user, 'patient', patientId, 'share_recipient_not_found');
    throw new HttpError(404, 'Doctor not found.');
  }
  if (doctor.role !== 'doctor') {
    await logDenied(user, 'patient', patientId, 'share_recipient_not_doctor');
    throw new HttpError(400, 'doctorId must identify a doctor.');
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const shareCode = randomBytes(16).toString('hex');
    try {
      const share = await createRecordShare({ patientId, doctorId, shareCode });
      await auditServiceAction({
        actor: user,
        action: 'share',
        entityType: 'record_share',
        entityId: share.id,
        details: { doctorId, simulated: true }
      });
      return { shareCode: share.share_code };
    } catch (error) {
      if (error.code !== '23505') throw error;
      if (attempt === 2) throw new HttpError(409, 'Unable to create a unique share code.');
    }
  }
  throw new HttpError(409, 'Unable to create a unique share code.');
}

export async function listMyEncounters(user) {
  await requireUserId(user);
  if (user.role !== 'patient') {
    await logDenied(user, 'patient', null, 'patient_role_required');
    throw new HttpError(403, 'Patient access required.');
  }
  const patient = await getPatientForUser(user.id);
  if (!patient) {
    await logDenied(user, 'patient', null, 'patient_record_not_linked');
    throw new HttpError(404, 'Patient record not found.');
  }
  const encounters = await listEncountersByPatientId(patient.id);
  await Promise.all([
    auditServiceAction({
      actor: user,
      action: 'view_record',
      entityType: 'patient',
      entityId: patient.id,
      details: { recordType: 'encounters', simulated: true }
    }),
    ...encounters.map(({ id }) => auditServiceAction({
      actor: user,
      action: 'view_record',
      entityType: 'encounter',
      entityId: id,
      details: { simulated: true }
    }))
  ]);
  return encounters.map(markSimulated);
}

export async function createMyEncounter(user, input) {
  await requireUserId(user);
  if (user.role !== 'patient') {
    await logDenied(user, 'patient', null, 'patient_role_required');
    throw new HttpError(403, 'Patient access required.');
  }

  const patient = await getPatientForUser(user.id);
  if (!patient) {
    await logDenied(user, 'patient', null, 'patient_record_not_linked');
    throw new HttpError(404, 'Patient record not found.');
  }

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'A JSON object is required.');
  }
  const allowedFields = new Set(['facilityId', 'encounterType', 'visitedAt']);
  if (Object.keys(input).some((field) => !allowedFields.has(field))) {
    throw new HttpError(400, 'Only facilityId, encounterType, and visitedAt are accepted.');
  }

  const facilityId = input.facilityId ?? null;
  if (facilityId !== null && !isUuid(facilityId)) {
    throw new HttpError(400, 'facilityId must be a valid UUID.');
  }

  const encounterType = input.encounterType ?? 'visit';
  if (typeof encounterType !== 'string' || encounterType.trim().length === 0) {
    throw new HttpError(400, 'encounterType must be a non-empty string.');
  }

  let visitedAt = input.visitedAt ?? null;
  if (visitedAt !== null) {
    if (typeof visitedAt !== 'string' || Number.isNaN(Date.parse(visitedAt))) {
      throw new HttpError(400, 'visitedAt must be a valid date-time string.');
    }
    visitedAt = new Date(visitedAt).toISOString();
  }

  let encounter;
  try {
    encounter = await addEncounter({
      patientId: patient.id,
      facilityId,
      doctorId: null,
      encounterType: encounterType.trim(),
      visitedAt
    });
  } catch (error) {
    if (error.code === '23503' && facilityId) {
      throw new HttpError(404, 'Facility not found.');
    }
    throw error;
  }
  await auditServiceAction({
    actor: user,
    action: 'create',
    entityType: 'encounter',
    entityId: encounter.id,
    details: { simulated: true }
  });
  return markSimulated(encounter);
}

export async function revokePatientShare(user, patientId, doctorId) {
  await requireUserId(user);
  if (!isUuid(patientId) || !isUuid(doctorId)) {
    throw new HttpError(400, 'A valid patient ID and doctorId are required.');
  }
  if (user.role !== 'patient') {
    await logDenied(user, 'patient', patientId, 'patient_role_required');
    throw new HttpError(403, 'Patient access required.');
  }

  const patient = await getPatientForUser(user.id);
  if (!patient) {
    await logDenied(user, 'patient', patientId, 'patient_record_not_linked');
    throw new HttpError(404, 'Patient record not found.');
  }
  if (patient.id.toLowerCase() !== patientId.toLowerCase()) {
    await logDenied(user, 'patient', patientId, 'patient_record_not_owned');
    throw new HttpError(403, 'Access denied.');
  }

  const revokedShares = await revokeShare({ patientId, doctorId });
  if (revokedShares.length === 0) {
    throw new HttpError(404, 'Active share not found.');
  }

  await Promise.all(revokedShares.map((share) => auditServiceAction({
    actor: user,
    action: 'share',
    entityType: 'record_share',
    entityId: share.id,
    details: { doctorId, revoked: true, simulated: true }
  })));
  return { revoked: true, doctorId };
}

export async function getSharedTimeline(user, patientId, shareCode) {
  await requireUserId(user);
  if (!isUuid(patientId)) {
    throw new HttpError(400, 'A valid patient ID is required.');
  }
  if (typeof shareCode !== 'string' || shareCode.length === 0) {
    throw new HttpError(400, 'shareCode is required.');
  }
  if (user.role !== 'doctor') {
    await logDenied(user, 'patient', patientId, 'doctor_role_required');
    throw new HttpError(403, 'Doctor access required.');
  }

  const share = await getActiveShare({ patientId, doctorId: user.id, shareCode });
  if (!share) {
    await logDenied(user, 'patient', patientId, 'shared_access_denied');
    throw new HttpError(403, 'Access denied or share expired.');
  }

  const patient = await getPatientById(patientId);
  if (!patient) {
    await logDenied(user, 'patient', patientId, 'shared_patient_record_not_found');
    throw new HttpError(404, 'Patient record not found.');
  }

  const [entries, allergies, medications] = await Promise.all([
    listEncountersByPatientId(patient.id),
    listPatientAllergies(patient.id),
    listPatientMedications(patient.id)
  ]);
  const records = [
    { entityType: 'patient', entityId: patient.id },
    ...entries.map(({ id }) => ({ entityType: 'encounter', entityId: id })),
    ...allergies.map(({ id }) => ({ entityType: 'allergy', entityId: id })),
    ...medications.map(({ id }) => ({ entityType: 'medication', entityId: id }))
  ];
  await Promise.all(records.map(({ entityType, entityId }) => auditServiceAction({
    actor: user,
    action: 'view_record',
    entityType,
    entityId,
    details: { simulated: true, viaShare: true }
  })));

  return {
    patient: markSimulated(patient),
    entries: entries.map(markSimulated),
    allergies: allergies.map(markSimulated),
    medications: medications.map(markSimulated)
  };
}

export function getServiceError(error) {
  if (error instanceof HttpError) return { status: error.status, message: error.message };
  return { status: 500, message: 'Internal server error.' };
}
