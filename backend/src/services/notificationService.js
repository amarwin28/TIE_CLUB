const db = require('../config/db');

async function createNotification({
  userId = null,
  targetRole = 'ALL',
  title,
  message,
}) {
  await db.query(
    `INSERT INTO notifications (user_id, target_role, title, message)
     VALUES ($1, $2, $3, $4)`,
    [userId, targetRole, title, message]
  );
}

module.exports = { createNotification };
