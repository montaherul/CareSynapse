import { writeAuditLog } from '../repositories/auditRepository.js';

export function auditAction({ action, entityType, getEntityId, getDetails }) {
  return async (request, _response, next) => {
    try {
      await writeAuditLog({
        actorId: request.user?.id,
        actorRole: request.user?.role,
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
