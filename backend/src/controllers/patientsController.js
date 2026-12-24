import {
  createMyEncounter as createEncounterRecord,
  getMyTimeline,
  getServiceError,
  getSharedTimeline,
  listMyEncounters,
  revokePatientShare,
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

export async function revokeShare(request, response) {
  try {
    const result = await revokePatientShare(request.user, request.params.id, request.body?.doctorId);
    return response.json(result);
  } catch (error) {
    return sendError(response, error);
  }
}

export async function readSharedTimeline(request, response) {
  try {
    const shareCode = request.get('x-share-code');
    return response.json(await getSharedTimeline(request.user, request.params.id, shareCode));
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
