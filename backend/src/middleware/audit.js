import { writeAuditLog } from '../repositories/auditRepository.js';

function sanitizeDetails(value) {
  if (Array.isArray(value)) return value.map(sanitizeDetails);
  if (!value || typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !/(diagnos|clinical|medical|notes|record|password|token)/i.test(key))
      .map(([key, nestedValue]) => [key, sanitizeDetails(nestedValue)])
  );
}

export async function auditServiceAction({
  actor,
  actorId,
  actorRole,
  action,
  entityType,
  entityId = null,
  details = {}
}) {
  await writeAuditLog({
    actorId: actor?.id ?? actorId,
    actorRole: actor?.role ?? actorRole,
    action,
    entityType,
    entityId,
    details: sanitizeDetails(details)
  });
}

export function auditAction({ action, entityType, getEntityId, getDetails }) {
  return async (request, _response, next) => {
    try {
      await auditServiceAction({
        actor: request.user,
        action,
        entityType,
        entityId: getEntityId?.(request) ?? null,
        details: getDetails?.(request) ?? {}
      });
      next();
    } catch (error) {
      next(error);
    }
  };
}
