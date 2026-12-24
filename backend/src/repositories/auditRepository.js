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

export async function listAuditLogs({ entityType = null, action = null, actorId = null, limit = 50, offset = 0 } = {}) {
  const conditions = [];
  const params = [];

  if (entityType) {
    params.push(entityType);
    conditions.push(`entity_type = $${params.length}`);
  }
  if (action) {
    params.push(action);
    conditions.push(`action = $${params.length}`);
  }
  if (actorId) {
    params.push(actorId);
    conditions.push(`actor_id = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  params.push(limit);
  const limitIndex = params.length;
  params.push(offset);
  const offsetIndex = params.length;

  const result = await getPool().query(
    `SELECT actor_id, actor_role, action, entity_type, entity_id, details, created_at
       FROM audit_logs ${where}
      ORDER BY created_at DESC
      LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    params
  );
  return result.rows;
}
