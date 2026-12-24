import {
  createVitalsAssessment as createVitalsAssessmentService,
  getPatientTriage as getPatientTriageService,
  getPatientVitals as getPatientVitalsService,
  getServiceError,
  overrideAssessment as overrideAssessmentService
} from '../services/vitalsService.js';

function sendError(response, error) {
  const { status, message } = getServiceError(error);
  return response.status(status).json({ error: message });
}

export async function createVitalsAssessment(request, response) {
  try {
    const result = await createVitalsAssessmentService(
      request.user,
      request.params.patientId,
      request.body
    );
    return response.status(201).json(result);
  } catch (error) {
    return sendError(response, error);
  }
}

export async function getPatientVitals(request, response) {
  try {
    return response.json(await getPatientVitalsService(request.user, request.params.patientId));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function getPatientTriage(request, response) {
  try {
    return response.json(await getPatientTriageService(request.user, request.params.patientId));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function overrideAssessment(request, response) {
  try {
    return response.json(await overrideAssessmentService(
      request.user,
      request.params.patientId,
      request.params.assessmentId,
      request.body
    ));
  } catch (error) {
    return sendError(response, error);
  }
}
