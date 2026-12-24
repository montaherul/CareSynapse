import {
  confirmPatientLink as confirmPatientLinkService,
  getServiceError,
  listAuditLogs as listAuditLogsService,
  listPatientLinks as listPatientLinksService,
  rejectPatientLink as rejectPatientLinkService
} from '../services/adminService.js';

function sendError(response, error) {
  const { status, message } = getServiceError(error);
  return response.status(status).json({ error: message });
}

export async function listAuditLogs(request, response) {
  try {
    return response.json(await listAuditLogsService(request.user, request.query ?? {}));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function listPatientLinks(request, response) {
  try {
    return response.json(await listPatientLinksService(request.user, request.query ?? {}));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function confirmPatientLink(request, response) {
  try {
    return response.json(await confirmPatientLinkService(request.user, request.params.id));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function rejectPatientLink(request, response) {
  try {
    return response.json(await rejectPatientLinkService(request.user, request.params.id));
  } catch (error) {
    return sendError(response, error);
  }
}
