import { getPool } from '../config/db.js';

export async function writeAuditLog({ actorId, actorRole, action, entityType, entityId, details }) {
  await getPool().query(
    `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      actorId ?? null,
      actorRole ?? null,
      action,
      entityType ?? null,
      entityId ?? null,
      JSON.stringify(details ?? {})
    ]
  );
}
