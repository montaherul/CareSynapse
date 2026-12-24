import {
  checkScheduleConflict as checkScheduleConflictRecord,
  getCapacityBoard as getCapacityBoardRecord,
  getFacilityCapacity as getFacilityCapacityRecord,
  getServiceError,
  getUpcomingBeds as getUpcomingBedsRecord
} from '../services/capacityService.js';

function sendError(response, error) {
  const { status, message } = getServiceError(error);
  return response.status(status).json({ error: message });
}

export async function getCapacityBoard(request, response) {
  try {
    return response.json(await getCapacityBoardRecord());
  } catch (error) {
    return sendError(response, error);
  }
}

export async function getFacilityCapacity(request, response) {
  try {
    return response.json(await getFacilityCapacityRecord(request.params.id));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function getUpcomingBeds(request, response) {
  try {
    return response.json(await getUpcomingBedsRecord(request.params.id));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function checkScheduleConflict(request, response) {
  try {
    const { doctorId, dayOfWeek, startTime, endTime } = request.body ?? {};
    return response.json(await checkScheduleConflictRecord({ doctorId, dayOfWeek, startTime, endTime }));
  } catch (error) {
    return sendError(response, error);
  }
}
