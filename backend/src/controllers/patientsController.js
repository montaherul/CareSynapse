import {
  createMyEncounter as createEncounterRecord,
  getMyTimeline,
  getServiceError,
  listMyEncounters,
  sharePatientRecord
} from '../services/patientsService.js';

function sendError(response, error) {
  const { status, message } = getServiceError(error);
  return response.status(status).json({ error: message });
}

export async function readMyTimeline(request, response) {
  try {
    return response.json(await getMyTimeline(request.user));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function createPatientShare(request, response) {
  try {
    const result = await sharePatientRecord(request.user, request.params.id, request.body?.doctorId);
    return response.json(result);
  } catch (error) {
    return sendError(response, error);
  }
}

export async function readMyEncounters(request, response) {
  try {
    return response.json({ entries: await listMyEncounters(request.user) });
  } catch (error) {
    return sendError(response, error);
  }
}

export async function createMyEncounter(request, response) {
  try {
    const encounter = await createEncounterRecord(request.user, request.body);
    return response.status(201).json(encounter);
  } catch (error) {
    return sendError(response, error);
  }
}
