const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');
const { createNotification, notifyTrainerAssignment } = require('../services/notificationService');
const {
  buildStudentsWorkbook,
  buildTrainersWorkbook,
  buildEventRegistrationsWorkbook,
  buildStudentPdf,
} = require('../services/exportService');

/* ==========================================================================
   1. ADMIN — TRAINER PROFILE & MULTI-BATCH OVERVIEW
   ========================================================================== */
async function getTrainerProfile(req, res, next) {
  try {
    const trainerId = Number(req.params.id);
    const trRes = await db.query(
      `SELECT t.id, t.user_id, t.full_name, t.designation, t.expertise,
              t.experience_years, t.phone, t.bio, t.status, t.created_at,
              u.email, u.account_status
       FROM trainers t
       JOIN users u ON u.id = t.user_id
       WHERE t.id = $1`,
      [trainerId]
    );
    if (trRes.rowCount === 0) throw new AppError('Trainer not found.', 404);

    const [batchesRes, historyRes] = await Promise.all([
      db.query(
        `SELECT tba.id AS assignment_id, tba.status AS assignment_status, tba.assigned_at, tba.admin_message,
                tb.id AS batch_id, tb.batch_name, tb.batch_code, tb.status AS batch_status,
                c.id AS college_id, c.name AS college_name,
                d.id AS department_id, d.name AS department_name, d.code AS department_code,
                ay.id AS academic_year_id, ay.label AS academic_year_label,
                sec.id AS section_id, sec.label AS section_label,
                (SELECT COUNT(*)::int FROM student_batch_memberships sbm
                 JOIN students s ON s.id = sbm.student_id
                 WHERE sbm.batch_id = tb.id AND sbm.status = 'ACTIVE' AND s.account_status = 'ACTIVE') AS student_count
         FROM trainer_batch_assignments tba
         JOIN training_batches tb ON tb.id = tba.batch_id
         JOIN colleges c ON c.id = tb.college_id
         JOIN departments d ON d.id = tb.department_id
         JOIN academic_years ay ON ay.id = tb.academic_year_id
         JOIN sections sec ON sec.id = tb.section_id
         WHERE tba.trainer_id = $1 AND tba.status = 'ACTIVE'
         ORDER BY tb.created_at DESC`,
        [trainerId]
      ),
      db.query(
        `SELECT tah.id, tah.action, tah.admin_message, tah.created_at,
                tb.batch_name, tb.batch_code, c.name AS college_name,
                u.email AS acted_by_email
         FROM trainer_assignment_history tah
         JOIN training_batches tb ON tb.id = tah.batch_id
         JOIN colleges c ON c.id = tb.college_id
         LEFT JOIN users u ON u.id = tah.acted_by
         WHERE tah.trainer_id = $1
         ORDER BY tah.created_at DESC
         LIMIT 50`,
        [trainerId]
      ),
    ]);

    res.json({
      success: true,
      data: {
        trainer: trRes.rows[0],
        batches: batchesRes.rows,
        history: historyRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

/* ==========================================================================
   2. ADMIN — BATCH MANAGEMENT
   ========================================================================== */
async function listBatches(req, res, next) {
  try {
    const { search = '', collegeId, departmentId, academicYearId, sectionId, trainerId } = req.query;
    const conditions = [];
    const params = [];

    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(tb.batch_name ILIKE $${params.length} OR tb.batch_code ILIKE $${params.length})`);
    }
    if (collegeId) {
      params.push(Number(collegeId));
      conditions.push(`tb.college_id = $${params.length}`);
    }
    if (departmentId) {
      params.push(Number(departmentId));
      conditions.push(`tb.department_id = $${params.length}`);
    }
    if (academicYearId) {
      params.push(Number(academicYearId));
      conditions.push(`tb.academic_year_id = $${params.length}`);
    }
    if (sectionId) {
      params.push(Number(sectionId));
      conditions.push(`tb.section_id = $${params.length}`);
    }
    if (trainerId) {
      params.push(Number(trainerId));
      conditions.push(
        `EXISTS (SELECT 1 FROM trainer_batch_assignments tba2 WHERE tba2.batch_id = tb.id AND tba2.trainer_id = $${params.length} AND tba2.status = 'ACTIVE')`
      );
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await db.query(
      `SELECT tb.*,
              c.name AS college_name,
              d.name AS department_name, d.code AS department_code,
              ay.label AS academic_year_label,
              sec.label AS section_label,
              (SELECT COUNT(*)::int FROM student_batch_memberships sbm
               JOIN students s ON s.id = sbm.student_id
               WHERE sbm.batch_id = tb.id AND sbm.status = 'ACTIVE' AND s.account_status = 'ACTIVE') AS student_count,
              COALESCE((
                SELECT json_agg(json_build_object('trainer_id', t.id, 'full_name', t.full_name, 'assignment_id', tba.id))
                FROM trainer_batch_assignments tba
                JOIN trainers t ON t.id = tba.trainer_id
                WHERE tba.batch_id = tb.id AND tba.status = 'ACTIVE'
              ), '[]'::json) AS trainers
       FROM training_batches tb
       JOIN colleges c ON c.id = tb.college_id
       JOIN departments d ON d.id = tb.department_id
       JOIN academic_years ay ON ay.id = tb.academic_year_id
       JOIN sections sec ON sec.id = tb.section_id
       ${whereClause}
       ORDER BY tb.created_at DESC`,
      params
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createBatch(req, res, next) {
  try {
    const { batchName, batchCode, collegeId, departmentId, academicYearId, sectionId } = req.body;
    const inserted = await db.query(
      `INSERT INTO training_batches (batch_name, batch_code, college_id, department_id, academic_year_id, section_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        batchName.trim(),
        batchCode.trim().toUpperCase(),
        Number(collegeId),
        Number(departmentId),
        Number(academicYearId),
        Number(sectionId),
        req.user.id,
      ]
    );

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CREATE_BATCH',
      entityType: 'training_batch',
      entityId: inserted.rows[0].id,
      details: { batchName: inserted.rows[0].batch_name, batchCode: inserted.rows[0].batch_code },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateBatch(req, res, next) {
  try {
    const batchId = Number(req.params.id);
    const { batchName, batchCode, status } = req.body;

    const updated = await db.query(
      `UPDATE training_batches
       SET batch_name = COALESCE($1, batch_name),
           batch_code = COALESCE($2, batch_code),
           status = COALESCE($3, status),
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [batchName ? batchName.trim() : null, batchCode ? batchCode.trim().toUpperCase() : null, status || null, batchId]
    );
    if (updated.rowCount === 0) throw new AppError('Training batch not found.', 404);

    // Notify actively assigned trainers about batch update
    const assignedRes = await db.query(
      `SELECT t.user_id, tb.batch_name, c.name AS college_name, d.name AS department_name,
              ay.label AS academic_year_label, sec.label AS section_label
       FROM trainer_batch_assignments tba
       JOIN trainers t ON t.id = tba.trainer_id
       JOIN training_batches tb ON tb.id = tba.batch_id
       JOIN colleges c ON c.id = tb.college_id
       JOIN departments d ON d.id = tb.department_id
       JOIN academic_years ay ON ay.id = tb.academic_year_id
       JOIN sections sec ON sec.id = tb.section_id
       WHERE tba.batch_id = $1 AND tba.status = 'ACTIVE'`,
      [batchId]
    );

    for (const row of assignedRes.rows) {
      await notifyTrainerAssignment({
        trainerUserId: row.user_id,
        type: 'BATCH_UPDATED',
        batchId,
        title: `Batch Updated: ${row.batch_name}`,
        message: `Details for ${row.batch_name} (${row.college_name} • ${row.department_name} • ${row.academic_year_label} • Sec ${row.section_label}) were updated by Admin.`,
        metadata: {
          batchId,
          batchName: row.batch_name,
          collegeName: row.college_name,
          department: row.department_name,
          academicYear: row.academic_year_label,
          section: row.section_label,
          assignmentDate: new Date().toISOString(),
        },
      });
    }

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'UPDATE_BATCH',
      entityType: 'training_batch',
      entityId: batchId,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function getBatchDetails(req, res, next) {
  try {
    const batchId = Number(req.params.id);
    const batchRes = await db.query(
      `SELECT tb.*, c.name AS college_name, d.name AS department_name, d.code AS department_code,
              ay.label AS academic_year_label, sec.label AS section_label
       FROM training_batches tb
       JOIN colleges c ON c.id = tb.college_id
       JOIN departments d ON d.id = tb.department_id
       JOIN academic_years ay ON ay.id = tb.academic_year_id
       JOIN sections sec ON sec.id = tb.section_id
       WHERE tb.id = $1`,
      [batchId]
    );
    if (batchRes.rowCount === 0) throw new AppError('Batch not found.', 404);

    const [trainersRes, studentsRes, historyRes] = await Promise.all([
      db.query(
        `SELECT tba.id AS assignment_id, tba.assigned_at, tba.admin_message,
                t.id AS trainer_id, t.full_name, t.designation, u.email
         FROM trainer_batch_assignments tba
         JOIN trainers t ON t.id = tba.trainer_id
         JOIN users u ON u.id = t.user_id
         WHERE tba.batch_id = $1 AND tba.status = 'ACTIVE'`,
        [batchId]
      ),
      db.query(
        `SELECT s.id, s.student_code, s.full_name, s.phone, s.account_status, u.email, sbm.joined_at
         FROM student_batch_memberships sbm
         JOIN students s ON s.id = sbm.student_id
         JOIN users u ON u.id = s.user_id
         WHERE sbm.batch_id = $1 AND sbm.status = 'ACTIVE' AND s.account_status = 'ACTIVE'
         ORDER BY s.student_code ASC`,
        [batchId]
      ),
      db.query(
        `SELECT tah.id, tah.action, tah.admin_message, tah.created_at, t.full_name AS trainer_name
         FROM trainer_assignment_history tah
         JOIN trainers t ON t.id = tah.trainer_id
         WHERE tah.batch_id = $1
         ORDER BY tah.created_at DESC`,
        [batchId]
      ),
    ]);

    res.json({
      success: true,
      data: {
        batch: batchRes.rows[0],
        trainers: trainersRes.rows,
        students: studentsRes.rows,
        history: historyRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

/* ==========================================================================
   3. ADMIN — TRAINER ASSIGNMENT PORTAL (Multi-Batch + Append-Only History)
   ========================================================================== */
async function listBatchAssignments(req, res, next) {
  try {
    const { search = '', trainerId, collegeId, departmentId, academicYearId, sectionId, batchId, includeInactive } = req.query;
    const conditions = [];
    const params = [];

    if (!includeInactive) {
      conditions.push(`tba.status = 'ACTIVE'`);
    }
    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(t.full_name ILIKE $${params.length} OR tb.batch_name ILIKE $${params.length} OR c.name ILIKE $${params.length})`);
    }
    if (trainerId) {
      params.push(Number(trainerId));
      conditions.push(`tba.trainer_id = $${params.length}`);
    }
    if (collegeId) {
      params.push(Number(collegeId));
      conditions.push(`tb.college_id = $${params.length}`);
    }
    if (departmentId) {
      params.push(Number(departmentId));
      conditions.push(`tb.department_id = $${params.length}`);
    }
    if (academicYearId) {
      params.push(Number(academicYearId));
      conditions.push(`tb.academic_year_id = $${params.length}`);
    }
    if (sectionId) {
      params.push(Number(sectionId));
      conditions.push(`tb.section_id = $${params.length}`);
    }
    if (batchId) {
      params.push(Number(batchId));
      conditions.push(`tba.batch_id = $${params.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await db.query(
      `SELECT tba.*,
              t.full_name AS trainer_name, u.email AS trainer_email,
              tb.batch_name, tb.batch_code,
              c.id AS college_id, c.name AS college_name,
              d.id AS department_id, d.name AS department_name, d.code AS department_code,
              ay.id AS academic_year_id, ay.label AS academic_year_label,
              sec.id AS section_id, sec.label AS section_label,
              (SELECT COUNT(*)::int FROM student_batch_memberships sbm WHERE sbm.batch_id = tb.id AND sbm.status = 'ACTIVE') AS student_count
       FROM trainer_batch_assignments tba
       JOIN trainers t ON t.id = tba.trainer_id
       JOIN users u ON u.id = t.user_id
       JOIN training_batches tb ON tb.id = tba.batch_id
       JOIN colleges c ON c.id = tb.college_id
       JOIN departments d ON d.id = tb.department_id
       JOIN academic_years ay ON ay.id = tb.academic_year_id
       JOIN sections sec ON sec.id = tb.section_id
       ${whereClause}
       ORDER BY tba.assigned_at DESC`,
      params
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function listAssignmentHistory(req, res, next) {
  try {
    const result = await db.query(
      `SELECT tah.*, t.full_name AS trainer_name, tb.batch_name, tb.batch_code,
              c.name AS college_name, d.code AS department_code, ay.label AS academic_year_label, sec.label AS section_label,
              u.email AS acted_by_email
       FROM trainer_assignment_history tah
       JOIN trainers t ON t.id = tah.trainer_id
       JOIN training_batches tb ON tb.id = tah.batch_id
       JOIN colleges c ON c.id = tb.college_id
       JOIN departments d ON d.id = tb.department_id
       JOIN academic_years ay ON ay.id = tb.academic_year_id
       JOIN sections sec ON sec.id = tb.section_id
       LEFT JOIN users u ON u.id = tah.acted_by
       ORDER BY tah.created_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createBatchAssignment(req, res, next) {
  try {
    const { trainerId, batchId, adminMessage } = req.body;

    const outcome = await db.withTransaction(async (client) => {
      const trRes = await client.query(
        'SELECT id, user_id, full_name, status FROM trainers WHERE id = $1',
        [Number(trainerId)]
      );
      if (trRes.rowCount === 0 || trRes.rows[0].status !== 'ACTIVE') {
        throw new AppError('Selected trainer is inactive or does not exist.', 400);
      }

      const bRes = await client.query(
        `SELECT tb.*, c.name AS college_name, d.name AS department_name,
                ay.label AS academic_year_label, sec.label AS section_label
         FROM training_batches tb
         JOIN colleges c ON c.id = tb.college_id
         JOIN departments d ON d.id = tb.department_id
         JOIN academic_years ay ON ay.id = tb.academic_year_id
         JOIN sections sec ON sec.id = tb.section_id
         WHERE tb.id = $1`,
        [Number(batchId)]
      );
      if (bRes.rowCount === 0) throw new AppError('Selected batch not found.', 404);

      const existing = await client.query(
        `SELECT id FROM trainer_batch_assignments WHERE batch_id = $1 AND trainer_id = $2 AND status = 'ACTIVE'`,
        [Number(batchId), Number(trainerId)]
      );
      if (existing.rowCount > 0) {
        throw new AppError('This trainer is already actively assigned to the selected batch.', 409);
      }

      const inserted = await client.query(
        `INSERT INTO trainer_batch_assignments (batch_id, trainer_id, status, admin_message, assigned_by)
         VALUES ($1, $2, 'ACTIVE', $3, $4)
         RETURNING *`,
        [Number(batchId), Number(trainerId), adminMessage || null, req.user.id]
      );

      // Append-only history entry
      await client.query(
        `INSERT INTO trainer_assignment_history (assignment_id, batch_id, trainer_id, action, admin_message, acted_by)
         VALUES ($1, $2, $3, 'ASSIGNED', $4, $5)`,
        [inserted.rows[0].id, Number(batchId), Number(trainerId), adminMessage || null, req.user.id]
      );

      return { assignment: inserted.rows[0], trainer: trRes.rows[0], batch: bRes.rows[0] };
    });

    await notifyTrainerAssignment({
      trainerUserId: outcome.trainer.user_id,
      type: 'BATCH_ASSIGNED',
      batchId: outcome.batch.id,
      title: `New Batch Assigned: ${outcome.batch.batch_name}`,
      message: `You have been assigned to ${outcome.batch.batch_name} (${outcome.batch.college_name} • ${outcome.batch.department_name} • ${outcome.batch.academic_year_label} • Sec ${outcome.batch.section_label}).${adminMessage ? ` Admin note: ${adminMessage}` : ''}`,
      metadata: {
        batchId: outcome.batch.id,
        batchName: outcome.batch.batch_name,
        collegeName: outcome.batch.college_name,
        department: outcome.batch.department_name,
        academicYear: outcome.batch.academic_year_label,
        section: outcome.batch.section_label,
        assignmentDate: outcome.assignment.assigned_at,
        adminMessage: adminMessage || null,
      },
    });

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'ASSIGN_TRAINER_BATCH',
      entityType: 'trainer_batch_assignment',
      entityId: outcome.assignment.id,
      details: { trainerId, batchId },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: outcome.assignment });
  } catch (err) {
    next(err);
  }
}

async function updateOrReassignBatchAssignment(req, res, next) {
  try {
    const assignmentId = Number(req.params.id);
    const { trainerId, adminMessage } = req.body;

    const outcome = await db.withTransaction(async (client) => {
      const currentRes = await client.query(
        `SELECT tba.*, t.user_id AS old_trainer_user_id, t.full_name AS old_trainer_name,
                tb.batch_name, c.name AS college_name, d.name AS department_name,
                ay.label AS academic_year_label, sec.label AS section_label
         FROM trainer_batch_assignments tba
         JOIN trainers t ON t.id = tba.trainer_id
         JOIN training_batches tb ON tb.id = tba.batch_id
         JOIN colleges c ON c.id = tb.college_id
         JOIN departments d ON d.id = tb.department_id
         JOIN academic_years ay ON ay.id = tb.academic_year_id
         JOIN sections sec ON sec.id = tb.section_id
         WHERE tba.id = $1`,
        [assignmentId]
      );
      if (currentRes.rowCount === 0) throw new AppError('Assignment not found.', 404);
      const current = currentRes.rows[0];

      const targetTrainerId = trainerId ? Number(trainerId) : current.trainer_id;

      if (targetTrainerId === current.trainer_id) {
        const upd = await client.query(
          `UPDATE trainer_batch_assignments
           SET admin_message = COALESCE($1, admin_message), updated_at = NOW()
           WHERE id = $2
           RETURNING *`,
          [adminMessage ?? null, assignmentId]
        );
        await client.query(
          `INSERT INTO trainer_assignment_history (assignment_id, batch_id, trainer_id, action, admin_message, acted_by)
           VALUES ($1, $2, $3, 'UPDATED', $4, $5)`,
          [assignmentId, current.batch_id, targetTrainerId, adminMessage || null, req.user.id]
        );
        return { mode: 'UPDATED', current, updated: upd.rows[0], newTrainer: null };
      }

      // Reassignment: close old row & create new active row (append-only history!)
      const newTrRes = await client.query(
        'SELECT id, user_id, full_name, status FROM trainers WHERE id = $1',
        [targetTrainerId]
      );
      if (newTrRes.rowCount === 0 || newTrRes.rows[0].status !== 'ACTIVE') {
        throw new AppError('Target trainer is inactive or not found.', 400);
      }

      await client.query(
        `UPDATE trainer_batch_assignments
         SET status = 'INACTIVE', ended_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [assignmentId]
      );

      const newAssign = await client.query(
        `INSERT INTO trainer_batch_assignments (batch_id, trainer_id, status, admin_message, assigned_by)
         VALUES ($1, $2, 'ACTIVE', $3, $4)
         RETURNING *`,
        [current.batch_id, targetTrainerId, adminMessage || null, req.user.id]
      );

      await client.query(
        `INSERT INTO trainer_assignment_history (assignment_id, batch_id, trainer_id, action, admin_message, acted_by)
         VALUES ($1, $2, $3, 'REASSIGNED', $4, $5)`,
        [newAssign.rows[0].id, current.batch_id, targetTrainerId, adminMessage || `Reassigned from ${current.old_trainer_name}`, req.user.id]
      );

      return { mode: 'REASSIGNED', current, updated: newAssign.rows[0], newTrainer: newTrRes.rows[0] };
    });

    const b = outcome.current;
    if (outcome.mode === 'UPDATED') {
      await notifyTrainerAssignment({
        trainerUserId: b.old_trainer_user_id,
        type: 'ASSIGNMENT_UPDATED',
        batchId: b.batch_id,
        title: `Assignment Updated: ${b.batch_name}`,
        message: `Your assignment for ${b.batch_name} (${b.college_name}) was updated.${adminMessage ? ` Note: ${adminMessage}` : ''}`,
        metadata: {
          batchId: b.batch_id,
          batchName: b.batch_name,
          collegeName: b.college_name,
          department: b.department_name,
          academicYear: b.academic_year_label,
          section: b.section_label,
          assignmentDate: new Date().toISOString(),
          adminMessage: adminMessage || null,
        },
      });
    } else {
      await notifyTrainerAssignment({
        trainerUserId: b.old_trainer_user_id,
        type: 'ASSIGNMENT_REMOVED',
        batchId: b.batch_id,
        title: `Batch Reassigned: ${b.batch_name}`,
        message: `${b.batch_name} (${b.college_name}) has been reassigned to another trainer.`,
        metadata: { batchId: b.batch_id, batchName: b.batch_name, collegeName: b.college_name },
      });
      await notifyTrainerAssignment({
        trainerUserId: outcome.newTrainer.user_id,
        type: 'BATCH_ASSIGNED',
        batchId: b.batch_id,
        title: `New Batch Assigned: ${b.batch_name}`,
        message: `You have been assigned to ${b.batch_name} (${b.college_name} • ${b.department_name} • ${b.academic_year_label} • Sec ${b.section_label}).`,
        metadata: {
          batchId: b.batch_id,
          batchName: b.batch_name,
          collegeName: b.college_name,
          department: b.department_name,
          academicYear: b.academic_year_label,
          section: b.section_label,
          assignmentDate: outcome.updated.assigned_at,
          adminMessage: adminMessage || null,
        },
      });
    }

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: outcome.mode === 'UPDATED' ? 'UPDATE_BATCH_ASSIGNMENT' : 'REASSIGN_TRAINER_BATCH',
      entityType: 'trainer_batch_assignment',
      entityId: outcome.updated.id,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: outcome.updated });
  } catch (err) {
    next(err);
  }
}

async function removeBatchAssignment(req, res, next) {
  try {
    const assignmentId = Number(req.params.id);
    const closed = await db.withTransaction(async (client) => {
      const cur = await client.query(
        `SELECT tba.*, t.user_id AS trainer_user_id, tb.batch_name, c.name AS college_name
         FROM trainer_batch_assignments tba
         JOIN trainers t ON t.id = tba.trainer_id
         JOIN training_batches tb ON tb.id = tba.batch_id
         JOIN colleges c ON c.id = tb.college_id
         WHERE tba.id = $1 AND tba.status = 'ACTIVE'`,
        [assignmentId]
      );
      if (cur.rowCount === 0) throw new AppError('Active assignment not found.', 404);

      await client.query(
        `UPDATE trainer_batch_assignments SET status = 'INACTIVE', ended_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [assignmentId]
      );
      await client.query(
        `INSERT INTO trainer_assignment_history (assignment_id, batch_id, trainer_id, action, acted_by)
         VALUES ($1, $2, $3, 'REMOVED', $4)`,
        [assignmentId, cur.rows[0].batch_id, cur.rows[0].trainer_id, req.user.id]
      );
      return cur.rows[0];
    });

    await notifyTrainerAssignment({
      trainerUserId: closed.trainer_user_id,
      type: 'ASSIGNMENT_REMOVED',
      batchId: closed.batch_id,
      title: `Assignment Removed: ${closed.batch_name}`,
      message: `Your assignment to ${closed.batch_name} (${closed.college_name}) was removed by Admin.`,
      metadata: { batchId: closed.batch_id, batchName: closed.batch_name, collegeName: closed.college_name },
    });

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'REMOVE_BATCH_ASSIGNMENT',
      entityType: 'trainer_batch_assignment',
      entityId: assignmentId,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Batch assignment deactivated and history preserved.' });
  } catch (err) {
    next(err);
  }
}

/* ==========================================================================
   4. ADMIN — PENDING STUDENT APPROVAL WORKFLOW
   ========================================================================== */
async function listPendingStudentSubmissions(req, res, next) {
  try {
    const { status = '' } = req.query;
    const params = [];
    let where = '';
    if (status) {
      params.push(status);
      where = 'WHERE pss.status = $1';
    }

    const result = await db.query(
      `SELECT pss.*,
              t.full_name AS trainer_name,
              tb.batch_name, tb.batch_code,
              c.name AS college_name, d.name AS department_name, d.code AS department_code,
              ay.label AS academic_year_label, sec.label AS section_label,
              EXISTS (
                SELECT 1 FROM students s
                JOIN users u ON u.id = s.user_id
                WHERE UPPER(s.student_code) = UPPER(pss.register_number) OR LOWER(u.email) = LOWER(pss.email)
              ) AS has_existing_student_match
       FROM pending_student_submissions pss
       JOIN trainers t ON t.id = pss.submitted_by_trainer_id
       JOIN training_batches tb ON tb.id = pss.batch_id
       JOIN colleges c ON c.id = pss.college_id
       JOIN departments d ON d.id = pss.department_id
       JOIN academic_years ay ON ay.id = pss.academic_year_id
       JOIN sections sec ON sec.id = pss.section_id
       ${where}
       ORDER BY pss.created_at DESC`,
      params
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function approvePendingStudent(req, res, next) {
  try {
    const submissionId = Number(req.params.id);

    const outcome = await db.withTransaction(async (client) => {
      const subRes = await client.query(
        `SELECT pss.*, t.user_id AS trainer_user_id, tb.batch_name, c.name AS college_name
         FROM pending_student_submissions pss
         JOIN trainers t ON t.id = pss.submitted_by_trainer_id
         JOIN training_batches tb ON tb.id = pss.batch_id
         JOIN colleges c ON c.id = pss.college_id
         WHERE pss.id = $1
         FOR UPDATE OF pss`,
        [submissionId]
      );
      if (subRes.rowCount === 0) throw new AppError('Pending submission not found.', 404);

      const sub = subRes.rows[0];
      if (sub.status !== 'PENDING_APPROVAL') {
        throw new AppError(`Submission is already ${sub.status}.`, 409);
      }

      const existingByCode = await client.query(
        `SELECT s.id, s.user_id, s.student_code, u.email
         FROM students s
         JOIN users u ON u.id = s.user_id
         WHERE UPPER(s.student_code) = UPPER($1)`,
        [sub.register_number]
      );
      const existingByEmail = await client.query(
        `SELECT u.id AS user_id, u.email, u.role, s.id AS student_id, s.student_code
         FROM users u
         LEFT JOIN students s ON s.user_id = u.id
         WHERE LOWER(u.email) = LOWER($1)`,
        [sub.email]
      );

      let studentId = null;

      if (existingByCode.rowCount > 0 || existingByEmail.rowCount > 0) {
        const byCode = existingByCode.rows[0];
        const byEmail = existingByEmail.rows[0];

        // Allow linking only if it is the exact same existing student (no duplicate/conflict)
        if (
          byCode &&
          byEmail &&
          byCode.id === byEmail.student_id &&
          byEmail.role === 'STUDENT'
        ) {
          studentId = byCode.id;
        } else {
          throw new AppError(
            'Duplicate student conflict: register number or email already belongs to another account.',
            409
          );
        }
      } else {
        const tempPassword = crypto.randomBytes(12).toString('hex');
        const passwordHash = await bcrypt.hash(tempPassword, 10);

        const userIns = await client.query(
          `INSERT INTO users (email, password_hash, role, account_status)
           VALUES ($1, $2, 'STUDENT', 'ACTIVE')
           RETURNING id`,
          [sub.email.trim().toLowerCase(), passwordHash]
        );

        const stIns = await client.query(
          `INSERT INTO students (
             user_id, student_code, full_name, college_id, academic_year_id,
             department_id, section_id, phone, registration_status, account_status
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'APPROVED', 'ACTIVE')
           RETURNING id`,
          [
            userIns.rows[0].id,
            sub.register_number.trim().toUpperCase(),
            sub.full_name.trim(),
            sub.college_id,
            sub.academic_year_id,
            sub.department_id,
            sub.section_id,
            sub.phone || null,
          ]
        );
        studentId = stIns.rows[0].id;
      }

      // Link student to batch safely without duplicates
      await client.query(
        `INSERT INTO student_batch_memberships (student_id, batch_id, status)
         VALUES ($1, $2, 'ACTIVE')
         ON CONFLICT (student_id, batch_id) DO UPDATE SET status = 'ACTIVE'`,
        [studentId, sub.batch_id]
      );

      const upd = await client.query(
        `UPDATE pending_student_submissions
         SET status = 'APPROVED',
             reviewed_by = $1,
             reviewed_at = NOW(),
             approved_student_id = $2,
             updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [req.user.id, studentId, submissionId]
      );

      return { submission: upd.rows[0], sub, studentId };
    });

    await createNotification({
      userId: outcome.sub.trainer_user_id,
      targetRole: 'TRAINER',
      type: 'STUDENT_APPROVED',
      referenceType: 'training_batch',
      referenceId: outcome.sub.batch_id,
      title: `Student Approved: ${outcome.sub.full_name}`,
      message: `${outcome.sub.full_name} (${outcome.sub.register_number}) was approved for ${outcome.sub.batch_name}.`,
      metadata: { batchId: outcome.sub.batch_id, studentId: outcome.studentId },
    });

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'APPROVE_STUDENT_SUBMISSION',
      entityType: 'pending_student_submission',
      entityId: submissionId,
      details: { studentId: outcome.studentId, batchId: outcome.sub.batch_id },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: outcome.submission });
  } catch (err) {
    next(err);
  }
}

async function rejectPendingStudent(req, res, next) {
  try {
    const submissionId = Number(req.params.id);
    const { rejectionReason } = req.body;
    if (!rejectionReason || !rejectionReason.trim()) {
      throw new AppError('Rejection reason is required.', 400);
    }

    const updated = await db.withTransaction(async (client) => {
      const cur = await client.query(
        `SELECT pss.*, t.user_id AS trainer_user_id, tb.batch_name
         FROM pending_student_submissions pss
         JOIN trainers t ON t.id = pss.submitted_by_trainer_id
         JOIN training_batches tb ON tb.id = pss.batch_id
         WHERE pss.id = $1
         FOR UPDATE OF pss`,
        [submissionId]
      );
      if (cur.rowCount === 0) throw new AppError('Submission not found.', 404);
      if (cur.rows[0].status !== 'PENDING_APPROVAL') {
        throw new AppError(`Cannot reject submission in ${cur.rows[0].status} status.`, 409);
      }

      const upd = await client.query(
        `UPDATE pending_student_submissions
         SET status = 'REJECTED',
             rejection_reason = $1,
             reviewed_by = $2,
             reviewed_at = NOW(),
             updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [rejectionReason.trim(), req.user.id, submissionId]
      );
      return { submission: upd.rows[0], meta: cur.rows[0] };
    });

    await createNotification({
      userId: updated.meta.trainer_user_id,
      targetRole: 'TRAINER',
      type: 'STUDENT_REJECTED',
      referenceType: 'pending_student_submission',
      referenceId: submissionId,
      title: `Student Submission Rejected: ${updated.meta.full_name}`,
      message: `Submission for ${updated.meta.full_name} (${updated.meta.batch_name}) was rejected: ${rejectionReason.trim()}`,
      metadata: { batchId: updated.meta.batch_id, submissionId },
    });

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'REJECT_STUDENT_SUBMISSION',
      entityType: 'pending_student_submission',
      entityId: submissionId,
      details: { rejectionReason: rejectionReason.trim() },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated.submission });
  } catch (err) {
    next(err);
  }
}

/* ==========================================================================
   5. ADMIN — STUDENT PROFILE, PDF & EXCEL EXPORTS
   ========================================================================== */
async function getAdminStudentProfile(req, res, next) {
  try {
    const studentId = Number(req.params.id);
    const stRes = await db.query(
      `SELECT s.id, s.student_code, s.full_name, s.phone, s.registration_status, s.account_status,
              u.email, c.name AS college_name, d.name AS department_name, d.code AS department_code,
              ay.label AS academic_year_label, sec.label AS section_label,
              COALESCE(
                (SELECT string_agg(tb.batch_name, ', ')
                 FROM student_batch_memberships sbm
                 JOIN training_batches tb ON tb.id = sbm.batch_id
                 WHERE sbm.student_id = s.id AND sbm.status = 'ACTIVE'),
                '-'
              ) AS batch_name,
              COALESCE(
                (SELECT string_agg(DISTINCT t.full_name, ', ')
                 FROM student_batch_memberships sbm
                 JOIN trainer_batch_assignments tba ON tba.batch_id = sbm.batch_id AND tba.status = 'ACTIVE'
                 JOIN trainers t ON t.id = tba.trainer_id
                 WHERE sbm.student_id = s.id AND sbm.status = 'ACTIVE'),
                (SELECT t.full_name FROM trainer_assignments ta
                 JOIN trainers t ON t.id = ta.trainer_id
                 WHERE ta.college_id = s.college_id AND ta.academic_year_id = s.academic_year_id
                   AND ta.department_id = s.department_id AND ta.section_id = s.section_id AND ta.status = 'ACTIVE'
                 LIMIT 1)
              ) AS trainer_name
       FROM students s
       JOIN users u ON u.id = s.user_id
       JOIN colleges c ON c.id = s.college_id
       JOIN departments d ON d.id = s.department_id
       JOIN academic_years ay ON ay.id = s.academic_year_id
       JOIN sections sec ON sec.id = s.section_id
       WHERE s.id = $1`,
      [studentId]
    );
    if (stRes.rowCount === 0) throw new AppError('Student not found.', 404);

    const resultsRes = await db.query(
      `SELECT r.marks_obtained, r.total_marks, r.percentage, r.status, a.title AS assessment_title
       FROM results r
       JOIN assessments a ON a.id = r.assessment_id
       WHERE r.student_id = $1
       ORDER BY r.created_at DESC`,
      [studentId]
    );

    res.json({ success: true, data: { student: stRes.rows[0], results: resultsRes.rows } });
  } catch (err) {
    next(err);
  }
}

async function downloadAdminStudentPdf(req, res, next) {
  try {
    const studentId = Number(req.params.id);
    const stRes = await db.query(
      `SELECT s.id, s.student_code, s.full_name, s.phone, s.account_status,
              u.email, c.name AS college_name, d.name AS department_name, d.code AS department_code,
              ay.label AS academic_year_label, sec.label AS section_label,
              (SELECT string_agg(tb.batch_name, ', ')
               FROM student_batch_memberships sbm
               JOIN training_batches tb ON tb.id = sbm.batch_id
               WHERE sbm.student_id = s.id AND sbm.status = 'ACTIVE') AS batch_name,
              (SELECT string_agg(DISTINCT t.full_name, ', ')
               FROM student_batch_memberships sbm
               JOIN trainer_batch_assignments tba ON tba.batch_id = sbm.batch_id AND tba.status = 'ACTIVE'
               JOIN trainers t ON t.id = tba.trainer_id
               WHERE sbm.student_id = s.id AND sbm.status = 'ACTIVE') AS trainer_name
       FROM students s
       JOIN users u ON u.id = s.user_id
       JOIN colleges c ON c.id = s.college_id
       JOIN departments d ON d.id = s.department_id
       JOIN academic_years ay ON ay.id = s.academic_year_id
       JOIN sections sec ON sec.id = s.section_id
       WHERE s.id = $1`,
      [studentId]
    );
    if (stRes.rowCount === 0) throw new AppError('Student not found.', 404);

    const resultsRes = await db.query(
      `SELECT r.marks_obtained, r.total_marks, r.percentage, a.title AS assessment_title
       FROM results r
       JOIN assessments a ON a.id = r.assessment_id
       WHERE r.student_id = $1
       ORDER BY r.created_at DESC`,
      [studentId]
    );

    const pdfBuffer = await buildStudentPdf(stRes.rows[0], resultsRes.rows);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="student-${stRes.rows[0].student_code}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

async function exportAdminStudentsXlsx(req, res, next) {
  try {
    const { search = '', collegeId, academicYearId, departmentId, sectionId, trainerId, batchId } = req.query;
    const conditions = [`s.registration_status = 'APPROVED'`];
    const params = [];

    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(s.full_name ILIKE $${params.length} OR s.student_code ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }
    if (collegeId) {
      params.push(Number(collegeId));
      conditions.push(`s.college_id = $${params.length}`);
    }
    if (academicYearId) {
      params.push(Number(academicYearId));
      conditions.push(`s.academic_year_id = $${params.length}`);
    }
    if (departmentId) {
      params.push(Number(departmentId));
      conditions.push(`s.department_id = $${params.length}`);
    }
    if (sectionId) {
      params.push(Number(sectionId));
      conditions.push(`s.section_id = $${params.length}`);
    }
    if (batchId) {
      params.push(Number(batchId));
      conditions.push(
        `EXISTS (SELECT 1 FROM student_batch_memberships sbm WHERE sbm.student_id = s.id AND sbm.batch_id = $${params.length} AND sbm.status = 'ACTIVE')`
      );
    }
    if (trainerId) {
      params.push(Number(trainerId));
      conditions.push(
        `(EXISTS (
           SELECT 1 FROM student_batch_memberships sbm
           JOIN trainer_batch_assignments tba ON tba.batch_id = sbm.batch_id AND tba.status = 'ACTIVE'
           WHERE sbm.student_id = s.id AND sbm.status = 'ACTIVE' AND tba.trainer_id = $${params.length}
         ) OR EXISTS (
           SELECT 1 FROM trainer_assignments ta
           WHERE ta.college_id = s.college_id AND ta.academic_year_id = s.academic_year_id
             AND ta.department_id = s.department_id AND ta.section_id = s.section_id
             AND ta.status = 'ACTIVE' AND ta.trainer_id = $${params.length}
         ))`
      );
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const rowsRes = await db.query(
      `SELECT s.id, s.student_code, s.full_name, s.phone, s.account_status,
              u.email, c.name AS college_name, d.name AS department_name, d.code AS department_code,
              ay.label AS academic_year_label, sec.label AS section_label,
              (SELECT string_agg(tb.batch_name, ', ')
               FROM student_batch_memberships sbm
               JOIN training_batches tb ON tb.id = sbm.batch_id
               WHERE sbm.student_id = s.id AND sbm.status = 'ACTIVE') AS batch_name,
              (SELECT string_agg(DISTINCT t.full_name, ', ')
               FROM student_batch_memberships sbm
               JOIN trainer_batch_assignments tba ON tba.batch_id = sbm.batch_id AND tba.status = 'ACTIVE'
               JOIN trainers t ON t.id = tba.trainer_id
               WHERE sbm.student_id = s.id AND sbm.status = 'ACTIVE') AS trainer_name
       FROM students s
       JOIN users u ON u.id = s.user_id
       JOIN colleges c ON c.id = s.college_id
       JOIN departments d ON d.id = s.department_id
       JOIN academic_years ay ON ay.id = s.academic_year_id
       JOIN sections sec ON sec.id = s.section_id
       ${whereClause}
       ORDER BY s.id ASC`,
      params
    );

    const buffer = await buildStudentsWorkbook(rowsRes.rows);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="tie-club-students.xlsx"');
    res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
}

async function exportAdminTrainersXlsx(req, res, next) {
  try {
    const [trainersRes, assignRes] = await Promise.all([
      db.query(
        `SELECT t.id, t.full_name, t.designation, t.expertise, t.experience_years, t.phone, t.status, u.email,
                (SELECT COUNT(*)::int FROM trainer_batch_assignments tba WHERE tba.trainer_id = t.id AND tba.status = 'ACTIVE') AS batch_count,
                (SELECT COUNT(DISTINCT sbm.student_id)::int
                 FROM trainer_batch_assignments tba
                 JOIN student_batch_memberships sbm ON sbm.batch_id = tba.batch_id AND sbm.status = 'ACTIVE'
                 WHERE tba.trainer_id = t.id AND tba.status = 'ACTIVE') AS student_count
         FROM trainers t
         JOIN users u ON u.id = t.user_id
         ORDER BY t.id ASC`
      ),
      db.query(
        `SELECT tba.id, tba.status, t.full_name AS trainer_name, u.email AS trainer_email,
                tb.batch_name, tb.batch_code, c.name AS college_name, d.name AS department_name,
                ay.label AS academic_year_label, sec.label AS section_label,
                (SELECT COUNT(*)::int FROM student_batch_memberships sbm WHERE sbm.batch_id = tb.id AND sbm.status = 'ACTIVE') AS student_count
         FROM trainer_batch_assignments tba
         JOIN trainers t ON t.id = tba.trainer_id
         JOIN users u ON u.id = t.user_id
         JOIN training_batches tb ON tb.id = tba.batch_id
         JOIN colleges c ON c.id = tb.college_id
         JOIN departments d ON d.id = tb.department_id
         JOIN academic_years ay ON ay.id = tb.academic_year_id
         JOIN sections sec ON sec.id = tb.section_id
         ORDER BY tba.assigned_at DESC`
      ),
    ]);

    const buffer = await buildTrainersWorkbook({
      trainers: trainersRes.rows,
      assignments: assignRes.rows,
    });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="tie-club-trainers-assignments.xlsx"');
    res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
}

async function exportEventRegistrationsXlsx(req, res, next) {
  try {
    const { search = '', institution = '', city = '', participantType = '', status = '', eventName = '' } = req.query;
    const conditions = [];
    const params = [];

    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      const i = params.length;
      conditions.push(`(full_name ILIKE $${i} OR email ILIKE $${i} OR institution ILIKE $${i} OR registration_reference ILIKE $${i})`);
    }
    if (institution.trim()) {
      params.push(`%${institution.trim()}%`);
      conditions.push(`institution ILIKE $${params.length}`);
    }
    if (city.trim()) {
      params.push(city.trim());
      conditions.push(`LOWER(city) = LOWER($${params.length})`);
    }
    if (participantType.trim()) {
      params.push(participantType.trim());
      conditions.push(`participant_type = $${params.length}`);
    }
    if (status.trim()) {
      params.push(status.trim());
      conditions.push(`status = $${params.length}`);
    }

    // Currently Thinkathon registrations are stored in thinkathon_registrations
    if (eventName && eventName !== 'ALL' && eventName !== 'THE INDIAN THINKATHON') {
      const emptyBuffer = await buildEventRegistrationsWorkbook([]);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="event-registrations.xlsx"');
      return res.send(Buffer.from(emptyBuffer));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rowsRes = await db.query(
      `SELECT id, registration_reference, full_name, email, phone, institution, city,
              participant_type, status, created_at, 'THE INDIAN THINKATHON'::text AS event_name
       FROM thinkathon_registrations
       ${where}
       ORDER BY created_at DESC`,
      params
    );

    const buffer = await buildEventRegistrationsWorkbook(rowsRes.rows);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="event-registrations.xlsx"');
    return res.send(Buffer.from(buffer));
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getTrainerProfile,
  listBatches,
  createBatch,
  updateBatch,
  getBatchDetails,
  listBatchAssignments,
  listAssignmentHistory,
  createBatchAssignment,
  updateOrReassignBatchAssignment,
  removeBatchAssignment,
  listPendingStudentSubmissions,
  approvePendingStudent,
  rejectPendingStudent,
  getAdminStudentProfile,
  downloadAdminStudentPdf,
  exportAdminStudentsXlsx,
  exportAdminTrainersXlsx,
  exportEventRegistrationsXlsx,
};
