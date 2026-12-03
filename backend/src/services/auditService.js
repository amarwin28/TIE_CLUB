const db = require('../config/db');

async function logAudit({
  actorUserId = null,
  actorRole = null,
  action,
  entityType,
  entityId = null,
  details = {},
  ipAddress = null,
}) {
  try {
    await db.query(
      `INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
      [
        actorUserId,
        actorRole,
        action,
        entityType,
        entityId ? String(entityId) : null,
        JSON.stringify(details),
        ipAddress,
      ]
    );
  } catch (err) {
    console.error('Audit log write failed:', err.message);
  }
}

module.exports = { logAudit };
