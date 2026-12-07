const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { createNotification } = require('../services/notificationService');
const { buildStudentsWorkbook, buildStudentPdf } = require('../services/exportService');

async function assertTrainerOwnsBatch(trainerId, batchId) {
  const res = await db.query(
    `SELECT tb.*, c.name AS college_name, d.name AS department_name, d.code AS department_code,
            ay.label AS academic_year_label, sec.label AS section_label
     FROM trainer_batch_assignments tba
     JOIN training_batches tb ON tb.id = tba.batch_id
     JOIN colleges c ON c.id = tb.college_id
     JOIN departments d ON d.id = tb.department_id
     JOIN academic_years ay ON ay.id = tb.academic_year_id
     JOIN sections sec ON sec.id = tb.section_id
     WHERE tba.trainer_id = $1 AND tba.batch_id = $2 AND tba.status = 'ACTIVE'`,
    [trainerId, batchId]
  );
  if (res.rowCount === 0) {
    throw new AppError('Forbidden: You are not actively assigned to this batch.', 403);
  }
  return res.rows[0];
}

async function assertTrainerOwnsStudent(trainerId, studentId) {
  const res = await db.query(
    `SELECT s.id, s.student_code, s.full_name, s.phone, s.account_status,
            u.email, c.name AS college_name, d.name AS department_name, d.code AS department_code,
            ay.label AS academic_year_label, sec.label AS section_label,
            tb.batch_name, t.full_name AS trainer_name
     FROM students s
     JOIN users u ON u.id = s.user_id
     JOIN colleges c ON c.id = s.college_id
     JOIN departments d ON d.id = s.department_id
     JOIN academic_years ay ON ay.id = s.academic_year_id
     JOIN sections sec ON sec.id = s.section_id
     JOIN student_batch_memberships sbm ON sbm.student_id = s.id AND sbm.status = 'ACTIVE'
     JOIN trainer_batch_assignments tba ON tba.batch_id = sbm.batch_id AND tba.status = 'ACTIVE'
     JOIN training_batches tb ON tb.id = sbm.batch_id
     JOIN trainers t ON t.id = tba.trainer_id
     WHERE tba.trainer_id = $1 AND s.id = $2
     LIMIT 1`,
    [trainerId, studentId]
  );
  if (res.rowCount === 0) {
    throw new AppError('Forbidden: This student does not belong to your assigned batches.', 403);
  }
  return res.rows[0];
}

async function listMyBatches(req, res, next) {
  try {
    const trainerId = req.user.trainerId;
    const result = await db.query(
      `SELECT tb.id AS batch_id, tb.batch_name, tb.batch_code, tb.status AS batch_status,
              tba.id AS assignment_id, tba.assigned_at, tba.admin_message,
              c.id AS college_id, c.name AS college_name,
              d.id AS department_id, d.name AS department_name, d.code AS department_code,
              ay.id AS academic_year_id, ay.label AS academic_year_label,
              sec.id AS section_id, sec.label AS section_label,
              (SELECT COUNT(*)::int FROM student_batch_memberships sbm
               JOIN students s ON s.id = sbm.student_id
               WHERE sbm.batch_id = tb.id AND sbm.status = 'ACTIVE' AND s.account_status = 'ACTIVE') AS approved_student_count,
              (SELECT COUNT(*)::int FROM pending_student_submissions pss
               WHERE pss.batch_id = tb.id AND pss.submitted_by_trainer_id = $1 AND pss.status = 'PENDING_APPROVAL') AS pending_submission_count
       FROM trainer_batch_assignments tba
       JOIN training_batches tb ON tb.id = tba.batch_id
       JOIN colleges c ON c.id = tb.college_id
       JOIN departments d ON d.id = tb.department_id
       JOIN academic_years ay ON ay.id = tb.academic_year_id
       JOIN sections sec ON sec.id = tb.section_id
       WHERE tba.trainer_id = $1 AND tba.status = 'ACTIVE'
       ORDER BY tba.assigned_at DESC`,
      [trainerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function getMyBatchDetails(req, res, next) {
  try {
    const trainerId = req.user.trainerId;
    const batchId = Number(req.params.batchId);
    const { search = '' } = req.query;

    const batch = await assertTrainerOwnsBatch(trainerId, batchId);
    const term = `%${search.trim()}%`;

    const [studentsRes, pendingRes] = await Promise.all([
      db.query(
        `SELECT s.id, s.student_code, s.full_name, s.phone, s.account_status, u.email, sbm.joined_at
         FROM student_batch_memberships sbm
         JOIN students s ON s.id = sbm.student_id
         JOIN users u ON u.id = s.user_id
         WHERE sbm.batch_id = $1 AND sbm.status = 'ACTIVE' AND s.account_status = 'ACTIVE'
           AND (s.full_name ILIKE $2 OR s.student_code ILIKE $2 OR u.email ILIKE $2)
         ORDER BY s.student_code ASC`,
        [batchId, term]
      ),
      db.query(
        `SELECT * FROM pending_student_submissions
         WHERE batch_id = $1 AND submitted_by_trainer_id = $2
         ORDER BY created_at DESC`,
        [batchId, trainerId]
      ),
    ]);

    res.json({
      success: true,
      data: {
        batch,
        students: studentsRes.rows,
        pendingSubmissions: pendingRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function submitStudentToBatch(req, res, next) {
  try {
    const trainerId = req.user.trainerId;
    const batchId = Number(req.params.batchId);
    const { fullName, registerNumber, email, phone } = req.body;

    // Verify trainer owns batch and derive college/dept/year/section strictly from DB batch
    const batch = await assertTrainerOwnsBatch(trainerId, batchId);
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedReg = registerNumber.trim().toUpperCase();

    const existingConflict = await db.query(
      `SELECT 'STUDENT' AS src FROM students s
       JOIN users u ON u.id = s.user_id
       WHERE UPPER(s.student_code) = $1 OR LOWER(u.email) = $2
       UNION ALL
       SELECT 'PENDING' AS src FROM pending_student_submissions pss
       WHERE pss.status = 'PENDING_APPROVAL' AND (UPPER(pss.register_number) = $1 OR LOWER(pss.email) = $2)
       LIMIT 1`,
      [normalizedReg, normalizedEmail]
    );
    if (existingConflict.rowCount > 0) {
      throw new AppError(
        'A student or pending submission with this register number or email already exists.',
        409
      );
    }

    const inserted = await db.query(
      `INSERT INTO pending_student_submissions (
         submitted_by_trainer_id, batch_id, college_id, department_id, academic_year_id, section_id,
         full_name, register_number, email, phone, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'PENDING_APPROVAL')
       RETURNING *`,
      [
        trainerId,
        batchId,
        batch.college_id,
        batch.department_id,
        batch.academic_year_id,
        batch.section_id,
        fullName.trim(),
        normalizedReg,
        normalizedEmail,
        phone ? phone.trim() : null,
      ]
    );

    await createNotification({
      targetRole: 'ADMIN',
      type: 'STUDENT_APPROVAL_REQUEST',
      referenceType: 'pending_student_submission',
      referenceId: inserted.rows[0].id,
      title: `Pending Student Approval: ${fullName.trim()}`,
      message: `Trainer submitted ${fullName.trim()} (${normalizedReg}) for ${batch.batch_name} (${batch.college_name}).`,
      metadata: { batchId, submissionId: inserted.rows[0].id },
    });

    res.status(201).json({ success: true, data: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function listMyPendingSubmissions(req, res, next) {
  try {
    const result = await db.query(
      `SELECT pss.*, tb.batch_name, tb.batch_code, c.name AS college_name,
              d.code AS department_code, ay.label AS academic_year_label, sec.label AS section_label
       FROM pending_student_submissions pss
       JOIN training_batches tb ON tb.id = pss.batch_id
       JOIN colleges c ON c.id = pss.college_id
       JOIN departments d ON d.id = pss.department_id
       JOIN academic_years ay ON ay.id = pss.academic_year_id
       JOIN sections sec ON sec.id = pss.section_id
       WHERE pss.submitted_by_trainer_id = $1
       ORDER BY pss.created_at DESC`,
      [req.user.trainerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function resubmitRejectedStudent(req, res, next) {
  try {
    const trainerId = req.user.trainerId;
    const submissionId = Number(req.params.id);
    const { fullName, registerNumber, email, phone } = req.body;

    const cur = await db.query(
      'SELECT * FROM pending_student_submissions WHERE id = $1 AND submitted_by_trainer_id = $2',
      [submissionId, trainerId]
    );
    if (cur.rowCount === 0) throw new AppError('Submission not found.', 404);
    if (cur.rows[0].status !== 'REJECTED') {
      throw new AppError('Only rejected submissions can be edited and resubmitted.', 400);
    }

    const updated = await db.query(
      `UPDATE pending_student_submissions
       SET full_name = $1,
           register_number = $2,
           email = $3,
           phone = $4,
           status = 'PENDING_APPROVAL',
           rejection_reason = NULL,
           reviewed_by = NULL,
           reviewed_at = NULL,
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        fullName.trim(),
        registerNumber.trim().toUpperCase(),
        email.trim().toLowerCase(),
        phone ? phone.trim() : null,
        submissionId,
      ]
    );

    await createNotification({
      targetRole: 'ADMIN',
      type: 'STUDENT_APPROVAL_REQUEST',
      referenceType: 'pending_student_submission',
      referenceId: submissionId,
      title: `Resubmitted Student Approval: ${fullName.trim()}`,
      message: `Trainer corrected and resubmitted ${fullName.trim()} (${registerNumber.trim().toUpperCase()}).`,
      metadata: { batchId: cur.rows[0].batch_id, submissionId },
    });

    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function getMyStudentProfile(req, res, next) {
  try {
    const student = await assertTrainerOwnsStudent(req.user.trainerId, Number(req.params.studentId));
    const resultsRes = await db.query(
      `SELECT r.marks_obtained, r.total_marks, r.percentage, a.title AS assessment_title
       FROM results r
       JOIN assessments a ON a.id = r.assessment_id
       WHERE r.student_id = $1
       ORDER BY r.created_at DESC`,
      [student.id]
    );
    res.json({ success: true, data: { student, results: resultsRes.rows } });
  } catch (err) {
    next(err);
  }
}

async function updatePermittedStudent(req, res, next) {
  try {
    const student = await assertTrainerOwnsStudent(req.user.trainerId, Number(req.params.studentId));
    const { fullName, phone } = req.body;
    const updated = await db.query(
      `UPDATE students
       SET full_name = COALESCE($1, full_name),
           phone = COALESCE($2, phone),
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, student_code, full_name, phone`,
      [fullName ? fullName.trim() : null, phone !== undefined ? phone : null, student.id]
    );
    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function downloadMyStudentPdf(req, res, next) {
  try {
    const student = await assertTrainerOwnsStudent(req.user.trainerId, Number(req.params.studentId));
    const resultsRes = await db.query(
      `SELECT r.marks_obtained, r.total_marks, r.percentage, a.title AS assessment_title
       FROM results r
       JOIN assessments a ON a.id = r.assessment_id
       WHERE r.student_id = $1
       ORDER BY r.created_at DESC`,
      [student.id]
    );

    const pdfBuffer = await buildStudentPdf(student, resultsRes.rows);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="student-${student.student_code}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
}

async function exportMyBatchStudentsXlsx(req, res, next) {
  try {
    const trainerId = req.user.trainerId;
    const batchId = Number(req.params.batchId);
    const batch = await assertTrainerOwnsBatch(trainerId, batchId);

    const rowsRes = await db.query(
      `SELECT s.id, s.student_code, s.full_name, s.phone, s.account_status,
              u.email, c.name AS college_name, d.name AS department_name, d.code AS department_code,
              ay.label AS academic_year_label, sec.label AS section_label,
              tb.batch_name, t.full_name AS trainer_name
       FROM student_batch_memberships sbm
       JOIN students s ON s.id = sbm.student_id
       JOIN users u ON u.id = s.user_id
       JOIN training_batches tb ON tb.id = sbm.batch_id
       JOIN colleges c ON c.id = tb.college_id
       JOIN departments d ON d.id = tb.department_id
       JOIN academic_years ay ON ay.id = tb.academic_year_id
       JOIN sections sec ON sec.id = tb.section_id
       JOIN trainer_batch_assignments tba ON tba.batch_id = tb.id AND tba.trainer_id = $2 AND tba.status = 'ACTIVE'
       JOIN trainers t ON t.id = tba.trainer_id
       WHERE sbm.batch_id = $1 AND sbm.status = 'ACTIVE' AND s.account_status = 'ACTIVE'
       ORDER BY s.student_code ASC`,
      [batchId, trainerId]
    );

    const buffer = await buildStudentsWorkbook(rowsRes.rows, { sheetName: batch.batch_code });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="batch-${batch.batch_code}-students.xlsx"`);
    res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
}

async function listMyNotifications(req, res, next) {
  try {
    const [itemsRes, unreadRes] = await Promise.all([
      db.query(
        `SELECT * FROM notifications
         WHERE user_id = $1 OR (user_id IS NULL AND target_role IN ('TRAINER', 'ALL'))
         ORDER BY created_at DESC
         LIMIT 50`,
        [req.user.id]
      ),
      db.query(
        `SELECT COUNT(*)::int AS unread_count FROM notifications
         WHERE user_id = $1 AND is_read = FALSE`,
        [req.user.id]
      ),
    ]);

    res.json({
      success: true,
      data: {
        items: itemsRes.rows,
        unreadCount: unreadRes.rows[0].unread_count,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    const id = Number(req.params.id);
    await db.query(
      `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await db.query(
      `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
      [req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listMyBatches,
  getMyBatchDetails,
  submitStudentToBatch,
  listMyPendingSubmissions,
  resubmitRejectedStudent,
  getMyStudentProfile,
  updatePermittedStudent,
  downloadMyStudentPdf,
  exportMyBatchStudentsXlsx,
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
