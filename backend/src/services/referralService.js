import { evaluateAndForecast } from '../../../ai/forecast.js';
import { rankHospitals } from '../../../ai/ranking.js';
import { auditServiceAction } from '../middleware/audit.js';
import { listFacilities, getFacilityById, listResourcesByFacility } from '../repositories/capacityRepository.js';
import { getPatientForUser, getPatientUserId } from '../repositories/patientsRepository.js';
import {
  acceptReferralWithBedHold,
  countQueueLength,
  declineReferral as declineReferralRecord,
  findBedResource,
  getReferralById,
  insertReferral,
  listDailyDemandSeries,
  listReferrals as listReferralRecords,
  releaseExpiredHolds
} from '../repositories/referralsRepository.js';
import { listSchedulesForFacility } from '../repositories/schedulesRepository.js';
import { emitEventToRooms } from '../sockets/emitter.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RESOURCE_TYPES = new Set(['bed', 'icu', 'oxygen', 'hdu']);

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

async function requireDoctorOrAdmin(user, referralId = null) {
  if (user?.role !== 'doctor' && user?.role !== 'admin') {
    await logDenied(user, 'referral', referralId, 'doctor_or_admin_role_required');
    throw new HttpError(403, 'Doctor or admin access required.');
  }
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

function travelMinutes(origin, facility) {
  if (!origin || !facility || String(origin.id) === String(facility.id)) return 15;
  const lat1 = Number(origin.latitude);
  const lon1 = Number(origin.longitude);
  const lat2 = Number(facility.latitude);
  const lon2 = Number(facility.longitude);
  if ([lat1, lon1, lat2, lon2].some((v) => Number.isNaN(v) || v == null)) return 15;
  if (origin.latitude == null || origin.longitude == null || facility.latitude == null || facility.longitude == null) {
    return 15;
  }
  const km = haversineKm(lat1, lon1, lat2, lon2);
  return Math.round((km / 30) * 60 * 10) / 10;
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

async function buildCandidates(facilities, origin, resourceType, specialtyNeeded) {
  const candidates = [];
  for (const facility of facilities) {
    const resource = await findBedResource(facility.id, resourceType, specialtyNeeded || null);
    const availableBeds = resource?.available ?? 0;

    const series = await listDailyDemandSeries(facility.id);
    let forecastLoadPct = 50;
    if (series.length >= 14) {
      const fc = evaluateAndForecast(series, { horizon: 7 });
      const forecastValues = Array.isArray(fc?.forecast) ? fc.forecast : [];
      const peak = forecastValues.length ? Math.max(...forecastValues) : 0;
      const total = resource?.total || peak || 1;
      forecastLoadPct = clamp((peak / total) * 100, 0, 100);
    }

    const schedules = await listSchedulesForFacility(facility.id);

    candidates.push({
      id: facility.id,
      hospital_id: facility.id,
      name: facility.name ?? null,
      available_beds: availableBeds,
      travel_minutes: travelMinutes(origin, facility),
      queue_length: await countQueueLength(facility.id),
      doctor_available: schedules.length > 0,
      forecast_load_pct: forecastLoadPct,
      specialties: resource?.specialty ? [resource.specialty] : specialtyNeeded ? [specialtyNeeded] : []
    });
  }
  return candidates;
}

export async function createReferral(user, input) {
  await requireDoctorOrAdmin(user);
  await releaseExpiredHolds();

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'A JSON object is required.');
  }

  const patientId = input.patientId ?? input.patient_id ?? null;
  const toFacilityId = input.toFacilityId ?? input.to_facility_id ?? null;
  const fromFacilityId = input.fromFacilityId ?? input.from_facility_id ?? null;
  const specialtyNeeded = input.specialtyNeeded ?? input.specialty_needed ?? null;
  const resourceType = input.resourceType ?? input.resource_type ?? 'bed';

  if (!isUuid(patientId)) {
    throw new HttpError(400, 'A valid patientId is required.');
  }
  if (toFacilityId !== null && !isUuid(toFacilityId)) {
    throw new HttpError(400, 'toFacilityId must be a valid UUID.');
  }
  if (fromFacilityId !== null && !isUuid(fromFacilityId)) {
    throw new HttpError(400, 'fromFacilityId must be a valid UUID.');
  }
  if (specialtyNeeded !== null && typeof specialtyNeeded !== 'string') {
    throw new HttpError(400, 'specialtyNeeded must be a string.');
  }
  if (!RESOURCE_TYPES.has(resourceType)) {
    throw new HttpError(400, 'resourceType must be one of bed, icu, oxygen, hdu.');
  }

  const facilities = await listFacilities();
  if (toFacilityId && !facilities.some((f) => String(f.id).toLowerCase() === toFacilityId.toLowerCase())) {
    throw new HttpError(404, 'Facility not found.');
  }

  const origin = fromFacilityId ? await getFacilityById(fromFacilityId) : null;
  const candidates = await buildCandidates(facilities, origin, resourceType, specialtyNeeded);
  const ranked = rankHospitals(candidates, specialtyNeeded || '');
  const chosen = toFacilityId
    ? ranked.find((r) => String(r.hospital_id).toLowerCase() === toFacilityId.toLowerCase())
    : ranked[0];

  if (!chosen) {
    throw new HttpError(400, 'No facility available for referral.');
  }

  const chosenResource = await findBedResource(chosen.hospital_id, resourceType, specialtyNeeded || null);

  let referral;
  try {
    referral = await insertReferral({
      patientId,
      fromFacilityId,
      toFacilityId: chosen.hospital_id,
      resourceId: chosenResource?.id ?? null,
      specialtyNeeded: specialtyNeeded ? specialtyNeeded.trim() || null : null,
      rankScore: chosen.total_score,
      scoreBreakdown: chosen.breakdown,
      requestedBy: user.id
    });
  } catch (error) {
    if (error.code === '23503') {
      throw new HttpError(404, 'Patient or facility not found.');
    }
    throw error;
  }

  await auditServiceAction({
    actor: user,
    action: 'referral',
    entityType: 'referral',
    entityId: referral.id,
    details: {
      patientId,
      fromFacilityId,
      toFacilityId: chosen.hospital_id,
      specialtyNeeded: specialtyNeeded || null,
      resourceType,
      rankScore: chosen.total_score
    }
  });
  const patientUserId = await getPatientUserId(patientId);
  emitEventToRooms(
    'referral:updated',
    { referral: { id: referral.id, status: referral.status, to_facility_id: referral.to_facility_id, hold_expires_at: referral.hold_expires_at } },
    ['role:doctor', 'role:admin', ...(patientUserId ? [`user:${patientUserId}`] : [])]
  );
  emitEventToRooms('capacity:updated', { facilityId: chosen.hospital_id }, ['role:doctor', 'role:admin', 'role:patient']);
  return referral;
}

export async function listReferrals(user, query = {}) {
  await releaseExpiredHolds();

  const filters = {
    status: query.status ?? null,
    toFacilityId: query.toFacilityId ?? query.to_facility_id ?? null,
    fromFacilityId: query.fromFacilityId ?? query.from_facility_id ?? null,
    patientId: query.patientId ?? query.patient_id ?? null
  };

  if (user?.role === 'patient') {
    const patient = await getPatientForUser(user.id);
    if (!patient) {
      await logDenied(user, 'referral', null, 'patient_record_not_linked');
      throw new HttpError(404, 'Patient record not found.');
    }
    filters.patientId = patient.id;
  }

  return listReferralRecords(filters);
}

export async function getReferral(user, id) {
  await releaseExpiredHolds();
  if (!isUuid(id)) {
    throw new HttpError(404, 'Referral not found.');
  }
  const referral = await getReferralById(id);
  if (!referral) {
    throw new HttpError(404, 'Referral not found.');
  }

  if (user?.role === 'patient') {
    const patient = await getPatientForUser(user.id);
    if (!patient) {
      await logDenied(user, 'referral', referral.id, 'patient_record_not_linked');
      throw new HttpError(404, 'Patient record not found.');
    }
    if (String(referral.patient_id).toLowerCase() !== String(patient.id).toLowerCase()) {
      await logDenied(user, 'referral', referral.id, 'referral_not_owned');
      throw new HttpError(403, 'Access denied.');
    }
  }

  return referral;
}

export async function acceptReferral(user, id, input = {}) {
  await requireDoctorOrAdmin(user, id);
  await releaseExpiredHolds();

  if (!isUuid(id)) {
    throw new HttpError(404, 'Referral not found.');
  }
  const referral = await getReferralById(id);
  if (!referral) {
    throw new HttpError(404, 'Referral not found.');
  }
  if (referral.status !== 'requested') {
    throw new HttpError(409, 'Only requested referrals can be accepted.');
  }

  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};

  let resourceRow = null;
  let resourceId = referral.resource_id ?? null;
  if (resourceId) {
    const resources = await listResourcesByFacility(referral.to_facility_id);
    resourceRow = resources.find((r) => String(r.id) === String(resourceId)) ?? null;
  } else {
    resourceRow = await findBedResource(referral.to_facility_id, 'bed', referral.specialty_needed ?? null);
    resourceId = resourceRow?.id ?? null;
  }

  const rawVersion = body.version ?? body.expectedVersion ?? body.expected_version ?? resourceRow?.version ?? null;
  const expectedVersion = rawVersion === null ? null : Number(rawVersion);
  if (rawVersion !== null && (!Number.isInteger(expectedVersion) || expectedVersion < 0)) {
    throw new HttpError(400, 'version must be a non-negative integer.');
  }

  const rawHoldMinutes = body.holdMinutes ?? body.hold_minutes ?? 15;
  const holdMinutes = Number(rawHoldMinutes);
  if (!Number.isInteger(holdMinutes) || holdMinutes <= 0) {
    throw new HttpError(400, 'holdMinutes must be a positive integer.');
  }

  const result = await acceptReferralWithBedHold({
    referralId: id,
    doctorId: user.id,
    resourceId,
    expectedVersion,
    holdMinutes
  });

  if (!result.ok) {
    await auditServiceAction({
      actor: user,
      action: 'bed_hold_conflict',
      entityType: 'referral',
      entityId: id,
      details: { reason: result.reason }
    });
    throw new HttpError(409, 'Bed is no longer available — capacity changed, refresh and retry.');
  }

  await auditServiceAction({
    actor: user,
    action: 'bed_hold',
    entityType: 'referral',
    entityId: id,
    details: {
      facilityId: referral.to_facility_id,
      resourceId,
      holdMinutes
    }
  });
  const patientUserId = await getPatientUserId(referral.patient_id);
  emitEventToRooms(
    'referral:updated',
    { referral: { id: result.referral.id, status: result.referral.status, to_facility_id: result.referral.to_facility_id, hold_expires_at: result.referral.hold_expires_at } },
    ['role:doctor', 'role:admin', ...(patientUserId ? [`user:${patientUserId}`] : [])]
  );
  emitEventToRooms('capacity:updated', { facilityId: referral.to_facility_id }, ['role:doctor', 'role:admin', 'role:patient']);
  return result.referral;
}

export async function declineReferral(user, id, input = {}) {
  await requireDoctorOrAdmin(user, id);

  if (!isUuid(id)) {
    throw new HttpError(404, 'Referral not found.');
  }
  const existing = await getReferralById(id);
  if (!existing) {
    throw new HttpError(404, 'Referral not found.');
  }
  if (existing.status !== 'requested') {
    throw new HttpError(409, 'Only requested referrals can be declined.');
  }

  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const rawReason = body.reason ?? body.declineReason ?? body.decline_reason ?? null;
  if (rawReason !== null && typeof rawReason !== 'string') {
    throw new HttpError(400, 'reason must be a string.');
  }
  const reason = rawReason?.trim() ? rawReason.trim() : null;

  const referral = await declineReferralRecord(id, user.id, reason);
  if (!referral) {
    throw new HttpError(409, 'Only requested referrals can be declined.');
  }

  await auditServiceAction({
    actor: user,
    action: 'referral_declined',
    entityType: 'referral',
    entityId: id,
    details: { reason }
  });
  const patientUserId = await getPatientUserId(existing.patient_id);
  emitEventToRooms(
    'referral:updated',
    { referral: { id: referral.id, status: referral.status, to_facility_id: referral.to_facility_id, hold_expires_at: referral.hold_expires_at } },
    ['role:doctor', 'role:admin', ...(patientUserId ? [`user:${patientUserId}`] : [])]
  );
  return referral;
}

export function getServiceError(error) {
  if (error instanceof HttpError) return { status: error.status, message: error.message };
  return { status: 500, message: 'Internal server error.' };
}
