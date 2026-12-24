import { apiFetch } from '../lib/api.js';

/**
 * These functions are thin adapters over the documented or requested backend
 * routes. They intentionally preserve the backend response shape so frontend
 * pages do not depend on fake or normalized data.
 */
function withQuery(path, filters) {
  if (!filters || typeof filters !== 'object') return path;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }

  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export async function getFacilities() {
  return apiFetch('/facilities');
}

export async function getCapacityBoard() {
  return apiFetch('/capacity-board');
}

export async function getReferrals(filters) {
  return apiFetch(withQuery('/referrals', filters));
}

export async function getAmbulanceRequests(filters) {
  return apiFetch(withQuery('/ambulance-requests', filters));
}

export async function getAdminAuditLogs(filters) {
  return apiFetch(withQuery('/admin/audit-logs', filters));
}

export async function getAdminPatientLinks(filters) {
  return apiFetch(withQuery('/admin/patient-links', filters));
}

export async function rankHospitals(input) {
  return apiFetch('/ai/rank-hospitals', {
    method: 'POST',
    ...(input === undefined ? {} : { body: JSON.stringify(input) })
  });
}

export async function forecastDemand(input) {
  return apiFetch('/ai/forecast', {
    method: 'POST',
    ...(input === undefined ? {} : { body: JSON.stringify(input) })
  });
}

export async function matchPatients(input) {
  return apiFetch('/ai/match', {
    method: 'POST',
    ...(input === undefined ? {} : { body: JSON.stringify(input) })
  });
}

export async function setDriverOnline(online) {
  return apiFetch('/drivers/me/online', {
    method: 'POST',
    body: JSON.stringify({ online })
  });
}

export async function getDriverOnline() {
  return apiFetch('/drivers/me/online');
}

export async function getOpenAmbulanceRequests() {
  return apiFetch('/ambulance-requests?scope=open');
}

export async function acceptAmbulanceRequest(requestId) {
  return apiFetch(`/ambulance-requests/${encodeURIComponent(requestId)}/accept`, {
    method: 'POST'
  });
}

export async function updateAmbulanceStatus(requestId, status) {
  return apiFetch(`/ambulance-requests/${encodeURIComponent(requestId)}/status`, {
    method: 'POST',
    body: JSON.stringify({ status })
  });
}

export async function confirmPatientLink(linkId) {
  return apiFetch(`/admin/patient-links/${encodeURIComponent(linkId)}/confirm`, {
    method: 'POST'
  });
}

export async function rejectPatientLink(linkId) {
  return apiFetch(`/admin/patient-links/${encodeURIComponent(linkId)}/reject`, {
    method: 'POST'
  });
}

export async function createReferral(input) {
  return apiFetch('/referrals', {
    method: 'POST',
    body: JSON.stringify(input)
  });
}

export async function acceptReferral(referralId, input = {}) {
  return apiFetch(`/referrals/${encodeURIComponent(referralId)}/accept`, {
    method: 'POST',
    body: JSON.stringify(input)
  });
}

export async function declineReferral(referralId, input = {}) {
  return apiFetch(`/referrals/${encodeURIComponent(referralId)}/decline`, {
    method: 'POST',
    body: JSON.stringify(input)
  });
}

export async function requestAmbulance(input) {
  return apiFetch('/ambulance-requests', {
    method: 'POST',
    body: JSON.stringify(input)
  });
}

export const careSynapseApi = Object.freeze({
  getFacilities,
  getCapacityBoard,
  getReferrals,
  getAmbulanceRequests,
  getAdminAuditLogs,
  getAdminPatientLinks,
  rankHospitals,
  forecastDemand,
  matchPatients,
  setDriverOnline,
  getDriverOnline,
  getOpenAmbulanceRequests,
  acceptAmbulanceRequest,
  updateAmbulanceStatus,
  confirmPatientLink,
  rejectPatientLink,
  createReferral,
  acceptReferral,
  declineReferral,
  requestAmbulance
});
