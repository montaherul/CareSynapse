import {
  acceptReferral as acceptReferralService,
  createReferral as createReferralService,
  declineReferral as declineReferralService,
  getReferral as getReferralService,
  getServiceError,
  listReferrals as listReferralsService
} from '../services/referralService.js';

function sendError(response, error) {
  const { status, message } = getServiceError(error);
  return response.status(status).json({ error: message });
}

export async function createReferral(request, response) {
  try {
    const referral = await createReferralService(request.user, request.body);
    return response.status(201).json(referral);
  } catch (error) {
    return sendError(response, error);
  }
}

export async function listReferrals(request, response) {
  try {
    return response.json(await listReferralsService(request.user, request.query ?? {}));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function getReferral(request, response) {
  try {
    return response.json(await getReferralService(request.user, request.params.id));
  } catch (error) {
    return sendError(response, error);
  }
}

export async function acceptReferral(request, response) {
  try {
    const referral = await acceptReferralService(request.user, request.params.id, request.body ?? {});
    return response.json(referral);
  } catch (error) {
    return sendError(response, error);
  }
}

export async function declineReferral(request, response) {
  try {
    const referral = await declineReferralService(request.user, request.params.id, request.body ?? {});
    return response.json(referral);
  } catch (error) {
    return sendError(response, error);
  }
}
