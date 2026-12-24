import { auditServiceAction } from '../middleware/audit.js';
import { listAuditLogs as listAuditLogRecords } from '../repositories/auditRepository.js';
import {
  getPatientLinkById,
  listPatientLinks as listPatientLinkRecords,
  updatePatientLinkStatus
} from '../repositories/patientLinksRepository.js';
import { emitEventToRooms } from '../sockets/emitter.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LINK_STATUSES = new Set(['pending', 'confirmed', 'rejected', 'unlinked']);
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;
const MAX_OFFSET = 100000;
const MAX_FILTER_LENGTH = 100;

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
    action: 'denied_access',
    entityType,
    entityId: isUuid(entityId) ? entityId : null,
    details: { reason }
  });
}

async function requireAdmin(user) {
  if (user?.role !== 'admin') {
    await logDenied(user, 'audit_log', null, 'admin_role_required');
    throw new HttpError(403, 'Admin access required.');
  }
}

async function requireDoctorOrAdmin(user, entityId = null) {
  if (user?.role !== 'doctor' && user?.role !== 'admin') {
    await logDenied(user, 'patient_link', entityId, 'doctor_or_admin_role_required');
    throw new HttpError(403, 'Doctor or admin access required.');
  }
}

function parsePageSize(query) {
  const raw = query?.limit;
  if (raw === undefined || raw === null || raw === '') return DEFAULT_PAGE_SIZE;
  const parsed = parseInteger(raw);
  if (parsed === null || parsed < 1 || parsed > MAX_PAGE_SIZE) {
    throw new HttpError(400, `limit must be an integer between 1 and ${MAX_PAGE_SIZE}.`);
  }
  return parsed;
}

function parseOffset(query) {
  const raw = query?.offset;
  if (raw === undefined || raw === null || raw === '') return 0;
  const parsed = parseInteger(raw);
  if (parsed === null || parsed < 0 || parsed > MAX_OFFSET) {
    throw new HttpError(400, `offset must be an integer between 0 and ${MAX_OFFSET}.`);
  }
  return parsed;
}

function parseInteger(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value);
  if (!/^\d+$/.test(text)) return null;
  const parsed = Number(text);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function parseFilter(query, camelCase, snakeCase = camelCase) {
  const value = query?.[camelCase] ?? query?.[snakeCase] ?? null;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > MAX_FILTER_LENGTH) {
    throw new HttpError(400, `${camelCase} must be a string of at most ${MAX_FILTER_LENGTH} characters.`);
  }
  const normalized = value.trim();
  return normalized || null;
}

export async function listAuditLogs(user, query = {}) {
  await requireAdmin(user);

  const limit = parsePageSize(query);
  const offset = parseOffset(query);
  const entityType = parseFilter(query, 'entityType', 'entity_type');
  const action = parseFilter(query, 'action');
  const actorId = parseFilter(query, 'actorId', 'actor_id');

  if (actorId && !isUuid(actorId)) {
    throw new HttpError(400, 'actorId must be a valid UUID.');
  }

  const entries = await listAuditLogRecords({
    entityType: entityType || null,
    action: action || null,
    actorId: actorId || null,
    limit,
    offset
  });
  await auditServiceAction({
    actor: user,
    action: 'view_record',
    entityType: 'audit_log',
    details: { limit, offset, entityType, action, actorId }
  });
  return { entries, limit, offset };
}

export async function listPatientLinks(user, query = {}) {
  await requireDoctorOrAdmin(user);

  const status = parseFilter(query, 'status');
  if (status && !LINK_STATUSES.has(status)) {
    throw new HttpError(400, 'status must be one of pending, confirmed, rejected, unlinked.');
  }
  const limit = parsePageSize(query);
  const offset = parseOffset(query);

  const links = await listPatientLinkRecords({ status, limit, offset });
  await auditServiceAction({
    actor: user,
    action: 'view_record',
    entityType: 'patient_link',
    details: { status, limit, offset }
  });
  return links;
}

async function decideLink(user, id, status) {
  await requireDoctorOrAdmin(user, id);

  if (!isUuid(id)) {
    throw new HttpError(404, 'Patient link not found.');
  }
  const existing = await getPatientLinkById(id);
  if (!existing) {
    throw new HttpError(404, 'Patient link not found.');
  }

  const updated = await updatePatientLinkStatus(id, status, user.id);
  if (!updated) {
    throw new HttpError(409, `Only pending patient links can be ${status}.`);
  }

  await auditServiceAction({
    actor: user,
    action: 'link',
    entityType: 'patient_link',
    entityId: id,
    details: { status }
  });
  emitEventToRooms(
    'patient-links:updated',
    { link: { id: updated.id, status: updated.status } },
    ['role:doctor', 'role:admin']
  );
  return updated;
}

export async function confirmPatientLink(user, id) {
  return decideLink(user, id, 'confirmed');
}

export async function rejectPatientLink(user, id) {
  return decideLink(user, id, 'rejected');
}

export function getServiceError(error) {
  if (error instanceof HttpError) return { status: error.status, message: error.message };
  return { status: 500, message: 'Internal server error.' };
}
