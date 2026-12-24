import {
  acceptAmbulance as acceptTrip,
  getDriverOnline as getDriverOnlineStatus,
  getServiceError,
  listAmbulanceRequests as listRequests,
  requestAmbulance as createAmbulanceRequest,
  setDriverOnline as toggleDriverOnline,
  updateTripStatus as changeTripStatus
} from '../services/ambulanceService.js';

function sendError(response, error) {
  const { status, message } = getServiceError(error);
  return response.status(status).json({ error: message });
}

export async function requestAmbulance(request, response) {
  try {
    const created = await createAmbulanceRequest(request.user, request.body);
    return response.status(201).json(created);
  } catch (error) {
    return sendError(response, error);
  }
}

export async function listAmbulanceRequests(request, response) {
  try {
    return response.json({ requests: await listRequests(request.user, request.query) });
  } catch (error) {
    return sendError(response, error);
  }
}

export async function acceptAmbulance(request, response) {
  try {
    return response.json(await acceptTrip(request.user, request.params.id));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function updateTripStatus(request, response) {
  try {
    return response.json(await changeTripStatus(request.user, request.params.id, request.body?.status));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function setDriverOnline(request, response) {
  try {
    return response.json(await toggleDriverOnline(request.user, request.body?.online));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function getDriverOnline(request, response) {
  try {
    return response.json(await getDriverOnlineStatus(request.user));
  } catch (error) {
    return sendError(response, error);
  }
}
