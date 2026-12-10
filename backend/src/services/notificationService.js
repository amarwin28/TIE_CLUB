const db = require('../config/db');

async function createNotification({
  userId = null,
  targetRole = 'ALL',
  title,
  message,
  type = 'GENERAL',
  referenceType = null,
  referenceId = null,
  metadata = null,
}) {
  await db.query(
    `INSERT INTO notifications (user_id, target_role, title, message, type, reference_type, reference_id, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
    [
      userId,
      targetRole,
      title,
      message,
      type || 'GENERAL',
      referenceType,
      referenceId,
      metadata ? JSON.stringify(metadata) : null,
    ]
  );
}

/**
 * Create a batch assignment notification for a trainer, avoiding duplicate identical alerts
 * within the last 10 seconds.
 */
async function notifyTrainerAssignment({
  trainerUserId,
  title,
  message,
  type,
  batchId,
  metadata,
}) {
  if (!trainerUserId) return;

  const dup = await db.query(
    `SELECT id FROM notifications
     WHERE user_id = $1
       AND type = $2
       AND reference_type = 'training_batch'
       AND reference_id = $3
       AND title = $4
       AND created_at > NOW() - INTERVAL '10 seconds'
     LIMIT 1`,
    [trainerUserId, type, batchId, title]
  );
  if (dup.rowCount > 0) return;

  await createNotification({
    userId: trainerUserId,
    targetRole: 'TRAINER',
    title,
    message,
    type,
    referenceType: 'training_batch',
    referenceId: batchId,
    metadata,
  });
}

module.exports = { createNotification, notifyTrainerAssignment };
