import { scoreNews2 } from '../../../ai/news2.js';
import { auditServiceAction } from '../middleware/audit.js';
import {
  insertVitalsAndAssessment,
  listAssessmentsByPatientId,
  listVitalsByPatientId,
  patientExists,
  setAssessmentOverride
} from '../repositories/vitalsRepository.js';
import { getPatientForUser, getPatientUserId } from '../repositories/patientsRepository.js';
import { emitEventToRooms } from '../sockets/emitter.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CONSCIOUSNESS = new Set(['alert', 'confusion', 'voice', 'pain', 'unresponsive']);
const BANDS = new Set(['low', 'low_medium', 'medium', 'high']);
const VITAL_FIELDS = new Set([
  'facility_id', 'respiratory_rate', 'spo2', 'on_oxygen', 'systolic_bp',
  'pulse', 'consciousness', 'temperature_c', 'measured_at'
]);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isUuid = (value) => typeof value === 'string' && UUID_PATTERN.test(value);

async function logDenied(user, entityType, entityId, reason) {
  await auditServiceAction({
    actor: user,
    action: 'denied',
    entityType,
    entityId: isUuid(entityId) ? entityId : null,
    details: { reason }
  });
}

async function requireActor(user) {
  if (!isUuid(user?.id)) {
    await logDenied(user, 'patient', null, 'invalid_actor');
    throw new HttpError(401, 'Authentication required.');
  }
}

async function requireClinician(user, patientId) {
  await requireActor(user);
  if (user.role !== 'doctor' && user.role !== 'admin') {
    await logDenied(user, 'patient', patientId, 'doctor_or_admin_role_required');
    throw new HttpError(403, 'Doctor or admin access required.');
  }
}

async function authorizeRead(user, patientId) {
  await requireActor(user);
  if (user.role === 'doctor' || user.role === 'admin') return;
  if (user.role !== 'patient') {
    await logDenied(user, 'patient', patientId, 'patient_or_clinician_role_required');
    throw new HttpError(403, 'Access denied.');
  }
  const linkedPatient = await getPatientForUser(user.id);
  if (!linkedPatient) {
    await logDenied(user, 'patient', patientId, 'patient_record_not_linked');
    throw new HttpError(404, 'Patient record not found.');
  }
  if (linkedPatient.id.toLowerCase() !== patientId.toLowerCase()) {
    await logDenied(user, 'patient', patientId, 'patient_record_not_owned');
    throw new HttpError(403, 'Access denied.');
  }
}

function validatePatientId(patientId) {
  if (!isUuid(patientId)) throw new HttpError(400, 'A valid patientId is required.');
}

function nullableInteger(input, field, min, max) {
  const value = input[field] ?? null;
  if (value === null) return null;
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, `${field} must be an integer from ${min} to ${max}, or null.`);
  }
  return value;
}

function validateVitals(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'A JSON object is required.');
  }
  const extraFields = Object.keys(input).filter((key) => !VITAL_FIELDS.has(key));
  if (extraFields.length) throw new HttpError(400, 'Unknown vitals field.');

  const facilityId = input.facility_id ?? null;
  if (facilityId !== null && !isUuid(facilityId)) {
    throw new HttpError(400, 'facility_id must be a valid UUID or null.');
  }
  if (typeof input.on_oxygen !== 'boolean') {
    throw new HttpError(400, 'on_oxygen must be a boolean.');
  }
  const consciousness = input.consciousness ?? null;
  if (consciousness !== null && !CONSCIOUSNESS.has(consciousness)) {
    throw new HttpError(400, 'consciousness must be alert, confusion, voice, pain, unresponsive, or null.');
  }
  const temperature = input.temperature_c ?? null;
  if (
    temperature !== null &&
    (typeof temperature !== 'number' || !Number.isFinite(temperature) || temperature < 25 || temperature > 45)
  ) {
    throw new HttpError(400, 'temperature_c must be a number from 25 to 45, or null.');
  }
  const measuredAt = input.measured_at ?? null;
  const dateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i;
  if (
    measuredAt !== null &&
    (typeof measuredAt !== 'string' || !dateTimePattern.test(measuredAt) || !Number.isFinite(Date.parse(measuredAt)))
  ) {
    throw new HttpError(400, 'measured_at must be a valid date-time string or null.');
  }

  return {
    facility_id: facilityId,
    respiratory_rate: nullableInteger(input, 'respiratory_rate', 1, 100),
    spo2: nullableInteger(input, 'spo2', 0, 100),
    on_oxygen: input.on_oxygen,
    systolic_bp: nullableInteger(input, 'systolic_bp', 1, 300),
    pulse: nullableInteger(input, 'pulse', 1, 300),
    consciousness,
    temperature_c: temperature,
    measured_at: measuredAt === null ? null : new Date(measuredAt).toISOString()
  };
}

function markSimulated(record) {
  return { ...record, simulated: true };
}

async function verifyPatientExists(patientId) {
  if (!(await patientExists(patientId))) throw new HttpError(404, 'Patient not found.');
}

async function auditViews(user, patientId, records, type) {
  const entries = [
    auditServiceAction({
      actor: user,
      action: 'view_record',
      entityType: 'patient',
      entityId: patientId,
      details: { recordType: type, simulated: true }
    }),
    ...records.map(({ id }) => auditServiceAction({
      actor: user,
      action: 'view_record',
      entityType: type === 'vitals' ? 'vitals' : 'triage_assessment',
      entityId: id,
      details: { patientId, simulated: true }
    }))
  ];
  await Promise.all(entries);
}

export async function createVitalsAssessment(user, patientId, input) {
  await requireClinician(user, patientId);
  validatePatientId(patientId);
  const vitals = validateVitals(input);
  await verifyPatientExists(patientId);

  const news2 = scoreNews2(vitals);
  const result = await insertVitalsAndAssessment({
    patientId,
    recordedBy: user.id,
    vitals,
    score: {
      news2Score: news2.missingVitals.length > 0 ? null : news2.totalScore,
      band: news2.band,
      breakdown: news2
    }
  });
  await auditServiceAction({
    actor: user,
    action: 'create',
    entityType: 'vitals',
    entityId: result.vitals.id,
    details: { patientId, assessmentId: result.assessment.id, band: result.assessment.band, simulated: true }
  });
  const patientUserId = await getPatientUserId(patientId);
  emitEventToRooms(
    'triage:updated',
    {
      assessmentId: result.assessment.id,
      vitalsId: result.vitals.id,
      simulated: true
    },
    ['role:doctor', 'role:admin', ...(patientUserId ? [`user:${patientUserId}`] : [])]
  );
  return {
    vitals: markSimulated(result.vitals),
    assessment: markSimulated(result.assessment),
    simulated: true,
    disclaimer: 'NEWS2 is triage support, not diagnosis.'
  };
}

async function readRecords(user, patientId, reader, type) {
  validatePatientId(patientId);
  await authorizeRead(user, patientId);
  await verifyPatientExists(patientId);
  const records = await reader(patientId);
  await auditViews(user, patientId, records, type);
  return records.map(markSimulated);
}

export async function getPatientVitals(user, patientId) {
  const vitals = await readRecords(user, patientId, listVitalsByPatientId, 'vitals');
  return { vitals, simulated: true };
}

export async function getPatientTriage(user, patientId) {
  const assessments = await readRecords(user, patientId, listAssessmentsByPatientId, 'triage');
  return {
    assessments,
    simulated: true,
    disclaimer: 'NEWS2 is triage support, not diagnosis.'
  };
}

export async function overrideAssessment(user, patientId, assessmentId, input) {
  await requireClinician(user, patientId);
  validatePatientId(patientId);
  if (!isUuid(assessmentId)) throw new HttpError(400, 'A valid assessmentId is required.');
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'A JSON object is required.');
  }
  const unknownFields = Object.keys(input).filter((key) => !['band', 'reason'].includes(key));
  if (unknownFields.length) throw new HttpError(400, 'Unknown override field.');
  if (!BANDS.has(input.band)) {
    throw new HttpError(400, 'band must be low, low_medium, medium, or high.');
  }
  if (typeof input.reason !== 'string' || !input.reason.trim() || input.reason.trim().length > 500) {
    throw new HttpError(400, 'reason must be a nonempty string of at most 500 characters.');
  }
  await verifyPatientExists(patientId);
  const assessment = await setAssessmentOverride({
    patientId,
    assessmentId,
    band: input.band,
    reason: input.reason.trim(),
    actorId: user.id
  });
  if (!assessment) throw new HttpError(404, 'Triage assessment not found.');
  await auditServiceAction({
    actor: user,
    action: 'override',
    entityType: 'triage_assessment',
    entityId: assessment.id,
    details: { patientId, band: assessment.override_band, reason: assessment.override_reason, simulated: true }
  });
  const patientUserId = await getPatientUserId(patientId);
  emitEventToRooms(
    'triage:updated',
    {
      assessmentId: assessment.id,
      overrideBand: assessment.override_band,
      simulated: true
    },
    ['role:doctor', 'role:admin', ...(patientUserId ? [`user:${patientUserId}`] : [])]
  );
  return {
    assessment: markSimulated(assessment),
    simulated: true,
    disclaimer: 'NEWS2 is triage support, not diagnosis.'
  };
}

export function getServiceError(error) {
  if (error instanceof HttpError) return { status: error.status, message: error.message };
  if (error?.code === '23503') return { status: 404, message: 'Patient or facility not found.' };
  return { status: 500, message: 'Internal server error.' };
}
