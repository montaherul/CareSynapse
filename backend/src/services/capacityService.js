import {
  getFacilityById,
  listAllResources,
  listFacilities,
  listResourcesByFacility
} from '../repositories/capacityRepository.js';
import { findScheduleConflicts } from '../repositories/schedulesRepository.js';
import { releaseExpiredHolds } from '../repositories/referralsRepository.js';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function getCapacityBoard() {
  await releaseExpiredHolds();
  const [facilities, resources] = await Promise.all([listFacilities(), listAllResources()]);
  const byFacility = new Map();
  for (const resource of resources) {
    const list = byFacility.get(resource.facility_id) ?? [];
    list.push(resource);
    byFacility.set(resource.facility_id, list);
  }
  return facilities.map((facility) => ({
    facility,
    resources: byFacility.get(facility.id) ?? []
  }));
}

export async function getFacilityCapacity(facilityId) {
  await releaseExpiredHolds();
  const facility = await getFacilityById(facilityId);
  if (!facility) throw new HttpError(404, 'Facility not found.');
  const resources = await listResourcesByFacility(facilityId);
  const totals = resources.reduce(
    (acc, resource) => ({
      total: acc.total + Number(resource.total ?? 0),
      available: acc.available + Number(resource.available ?? 0),
      upcoming_free: acc.upcoming_free + Number(resource.upcoming_free ?? 0)
    }),
    { total: 0, available: 0, upcoming_free: 0 }
  );
  return { facility, resources, totals };
}

export async function getUpcomingBeds(facilityId) {
  await releaseExpiredHolds();
  const facility = await getFacilityById(facilityId);
  if (!facility) throw new HttpError(404, 'Facility not found.');
  const resources = await listResourcesByFacility(facilityId);
  return resources
    .filter((resource) => Number(resource.upcoming_free ?? 0) > 0)
    .sort((a, b) => Number(b.upcoming_free ?? 0) - Number(a.upcoming_free ?? 0));
}

export async function checkScheduleConflict(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'A JSON object is required.');
  }
  const { doctorId, dayOfWeek, startTime, endTime } = input;
  if (typeof doctorId !== 'string' || !UUID_PATTERN.test(doctorId)) {
    throw new HttpError(400, 'doctorId must be a valid UUID.');
  }
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    throw new HttpError(400, 'dayOfWeek must be an integer between 0 and 6.');
  }
  if (
    typeof startTime !== 'string' || !TIME_PATTERN.test(startTime) ||
    typeof endTime !== 'string' || !TIME_PATTERN.test(endTime) ||
    endTime <= startTime
  ) {
    throw new HttpError(400, 'startTime and endTime must be HH:MM strings with endTime after startTime.');
  }
  const conflicts = await findScheduleConflicts({ doctorId, dayOfWeek, startTime, endTime });
  return { conflict: conflicts.length > 0, conflicts };
}

export function getServiceError(error) {
  if (error instanceof HttpError) return { status: error.status, message: error.message };
  return { status: 500, message: 'Internal server error.' };
}
