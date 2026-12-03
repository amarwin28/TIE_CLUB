const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');

async function getDashboard(req, res, next) {
  try {
    const trainerId = req.user.trainerId;

    const [assignmentsRes, studentsRes, eventsRes, submissionsRes, resultsRes] = await Promise.all([
      db.query(
        `SELECT COUNT(*)::int AS total_batches, COUNT(DISTINCT college_id)::int AS total_colleges
         FROM trainer_assignments WHERE trainer_id = $1 AND status = 'ACTIVE'`,
        [trainerId]
      ),
      db.query(
        `SELECT COUNT(*)::int AS total_students
         FROM students s
         JOIN trainer_assignments ta
           ON ta.college_id = s.college_id
          AND ta.academic_year_id = s.academic_year_id
          AND ta.department_id = s.department_id
          AND ta.section_id = s.section_id
         WHERE ta.trainer_id = $1 AND ta.status = 'ACTIVE' AND s.account_status = 'ACTIVE'`,
        [trainerId]
      ),
      db.query("SELECT COUNT(*)::int AS upcoming_events FROM events WHERE status = 'PUBLISHED'"),
      db.query(
        `SELECT COUNT(*)::int AS pending_submissions
         FROM assessment_submissions sub
         JOIN assessments a ON a.id = sub.assessment_id
         WHERE a.trainer_id = $1 AND sub.status = 'SUBMITTED'`,
        [trainerId]
      ),
      db.query(
        `SELECT r.id, r.marks_obtained, r.total_marks, r.percentage, r.status,
                s.student_code, s.full_name AS student_name, a.title AS assessment_title
         FROM results r
         JOIN assessments a ON a.id = r.assessment_id
         JOIN students s ON s.id = r.student_id
         WHERE a.trainer_id = $1
         ORDER BY r.created_at DESC
         LIMIT 5`,
        [trainerId]
      ),
    ]);

    res.json({
      success: true,
      data: {
        stats: {
          assignedColleges: assignmentsRes.rows[0].total_colleges,
          assignedBatches: assignmentsRes.rows[0].total_batches,
          totalStudents: studentsRes.rows[0].total_students,
          upcomingEvents: eventsRes.rows[0].upcoming_events,
          pendingSubmissions: submissionsRes.rows[0].pending_submissions,
        },
        recentResults: resultsRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getMyAssignments(req, res, next) {
  try {
    const result = await db.query(
      `SELECT ta.id, ta.status, ta.created_at,
              c.id AS college_id, c.name AS college_name,
              ay.id AS academic_year_id, ay.label AS academic_year_label,
              d.id AS department_id, d.name AS department_name, d.code AS department_code,
              sec.id AS section_id, sec.label AS section_label
       FROM trainer_assignments ta
       JOIN colleges c ON c.id = ta.college_id
       JOIN academic_years ay ON ay.id = ta.academic_year_id
       JOIN departments d ON d.id = ta.department_id
       JOIN sections sec ON sec.id = ta.section_id
       WHERE ta.trainer_id = $1
       ORDER BY c.name ASC, ay.year_number ASC`,
      [req.user.trainerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function getMyStudents(req, res, next) {
  try {
    const { search = '' } = req.query;
    const term = `%${search.trim()}%`;
    const result = await db.query(
      `SELECT s.id, s.student_code, s.full_name, u.email,
              c.name AS college_name, ay.label AS academic_year_label,
              d.name AS department_name, d.code AS department_code,
              sec.label AS section_label,
              COALESCE(ROUND(AVG(r.percentage), 2), 0) AS avg_percentage
       FROM students s
       JOIN users u ON u.id = s.user_id
       JOIN colleges c ON c.id = s.college_id
       JOIN academic_years ay ON ay.id = s.academic_year_id
       JOIN departments d ON d.id = s.department_id
       JOIN sections sec ON sec.id = s.section_id
       JOIN trainer_assignments ta
         ON ta.college_id = s.college_id
        AND ta.academic_year_id = s.academic_year_id
        AND ta.department_id = s.department_id
        AND ta.section_id = s.section_id
       LEFT JOIN results r ON r.student_id = s.id
       WHERE ta.trainer_id = $1 AND ta.status = 'ACTIVE' AND s.account_status = 'ACTIVE'
         AND (s.full_name ILIKE $2 OR s.student_code ILIKE $2)
       GROUP BY s.id, u.email, c.name, ay.label, d.name, d.code, sec.label
       ORDER BY s.student_code ASC`,
      [req.user.trainerId, term]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function listEvents(req, res, next) {
  try {
    const result = await db.query(
      `SELECT e.*, c.name AS college_name
       FROM events e
       LEFT JOIN colleges c ON c.id = e.college_id
       WHERE e.status = 'PUBLISHED' OR e.created_by = $1
       ORDER BY e.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createOrSubmitEvent(req, res, next) {
  try {
    const { collegeId, title, category, eventDate, venue, description, registrationInfo, submitForApproval } = req.body;
    const status = submitForApproval ? 'PENDING_APPROVAL' : 'DRAFT';
    const inserted = await db.query(
      `INSERT INTO events (college_id, title, category, event_date, venue, description, registration_info, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [collegeId ? Number(collegeId) : null, title, category || 'Training Workshop', eventDate, venue, description, registrationInfo || null, status, req.user.id]
    );
    res.status(201).json({ success: true, data: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function uploadEventPoster(req, res, next) {
  try {
    const { eventId, title, subtitle } = req.body;
    const imageUrl = req.file ? `/uploads/posters/${req.file.filename}` : req.body.imageUrl;
    if (!imageUrl) throw new AppError('Poster file or URL is required.', 400);

    const inserted = await db.query(
      `INSERT INTO event_posters (event_id, title, subtitle, image_url, uploaded_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [eventId ? Number(eventId) : null, title, subtitle || null, imageUrl, req.user.id]
    );
    res.status(201).json({ success: true, data: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function listAssessments(req, res, next) {
  try {
    const result = await db.query(
      `SELECT a.*, c.name AS college_name, ay.label AS academic_year_label,
              d.code AS department_code, sec.label AS section_label
       FROM assessments a
       JOIN colleges c ON c.id = a.college_id
       JOIN academic_years ay ON ay.id = a.academic_year_id
       JOIN departments d ON d.id = a.department_id
       JOIN sections sec ON sec.id = a.section_id
       WHERE a.trainer_id = $1
       ORDER BY a.created_at DESC`,
      [req.user.trainerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createAssessment(req, res, next) {
  try {
    const trainerId = req.user.trainerId;
    const {
      title,
      description,
      instructions,
      collegeId,
      academicYearId,
      departmentId,
      sectionId,
      totalMarks,
      durationMinutes,
      deadline,
      submitForApproval = true,
      questions = [],
    } = req.body;

    // Verify trainer is authorized for this exact batch
    const authBatch = await db.query(
      `SELECT id FROM trainer_assignments
       WHERE trainer_id = $1 AND college_id = $2 AND academic_year_id = $3
         AND department_id = $4 AND section_id = $5 AND status = 'ACTIVE'`,
      [trainerId, Number(collegeId), Number(academicYearId), Number(departmentId), Number(sectionId)]
    );
    if (authBatch.rowCount === 0) {
      throw new AppError('You are not assigned to this college/batch.', 403);
    }

    // Trainers cannot publish directly; must go through central admin approval
    const approvalStatus = submitForApproval ? 'PENDING_APPROVAL' : 'DRAFT';

    const created = await db.withTransaction(async (client) => {
      const aRes = await client.query(
        `INSERT INTO assessments (
           title, description, instructions, college_id, academic_year_id,
           department_id, section_id, trainer_id, total_marks, duration_minutes,
           deadline, approval_status, created_by
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          title.trim(),
          description || null,
          instructions || null,
          Number(collegeId),
          Number(academicYearId),
          Number(departmentId),
          Number(sectionId),
          trainerId,
          Number(totalMarks),
          Number(durationMinutes || 30),
          deadline || null,
          approvalStatus,
          req.user.id,
        ]
      );

      for (let i = 0; i < questions.length; i += 1) {
        const q = questions[i];
        await client.query(
          `INSERT INTO assessment_questions (assessment_id, question_text, question_type, options, correct_answer, marks, order_index)
           VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)`,
          [
            aRes.rows[0].id,
            q.questionText,
            q.questionType || 'MCQ',
            JSON.stringify(q.options || []),
            q.correctAnswer || null,
            Number(q.marks || 1),
            i + 1,
          ]
        );
      }
      return aRes.rows[0];
    });

    if (approvalStatus === 'PENDING_APPROVAL') {
      await createNotification({
        targetRole: 'ADMIN',
        title: 'Assessment Pending Approval',
        message: `Trainer submitted "${created.title}" for approval.`,
      });
    }

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

async function listSubmissions(req, res, next) {
  try {
    const result = await db.query(
      `SELECT sub.id AS submission_id, sub.status, sub.submitted_at,
              a.id AS assessment_id, a.title AS assessment_title, a.total_marks,
              s.id AS student_id, s.student_code, s.full_name AS student_name,
              r.marks_obtained, r.percentage, r.status AS result_status
       FROM assessment_submissions sub
       JOIN assessments a ON a.id = sub.assessment_id
       JOIN students s ON s.id = sub.student_id
       LEFT JOIN results r ON r.submission_id = sub.id
       WHERE a.trainer_id = $1
       ORDER BY sub.submitted_at DESC`,
      [req.user.trainerId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function evaluateSubmission(req, res, next) {
  try {
    const submissionId = Number(req.params.submissionId);
    const { marksObtained, remarkText, publishResult = true } = req.body;

    const subRes = await db.query(
      `SELECT sub.id, sub.assessment_id, sub.student_id, a.total_marks, a.trainer_id
       FROM assessment_submissions sub
       JOIN assessments a ON a.id = sub.assessment_id
       WHERE sub.id = $1`,
      [submissionId]
    );
    if (subRes.rowCount === 0) throw new AppError('Submission not found.', 404);

    const sub = subRes.rows[0];
    if (sub.trainer_id !== req.user.trainerId) {
      throw new AppError('You are not authorized to evaluate this submission.', 403);
    }

    const total = Number(sub.total_marks);
    const obtained = Number(marksObtained);
    if (obtained < 0 || obtained > total) {
      throw new AppError(`Marks obtained must be between 0 and ${total}.`, 400);
    }

    const percentage = Number(((obtained / total) * 100).toFixed(2));
    const status = publishResult ? 'PUBLISHED' : 'PENDING';

    const saved = await db.withTransaction(async (client) => {
      const rRes = await client.query(
        `INSERT INTO results (assessment_id, student_id, submission_id, total_marks, marks_obtained, percentage, status, evaluated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (assessment_id, student_id)
         DO UPDATE SET marks_obtained = EXCLUDED.marks_obtained,
                       percentage = EXCLUDED.percentage,
                       status = EXCLUDED.status,
                       evaluated_by = EXCLUDED.evaluated_by,
                       updated_at = NOW()
         RETURNING *`,
        [sub.assessment_id, sub.student_id, sub.id, total, obtained, percentage, status, req.user.id]
      );

      await client.query("UPDATE assessment_submissions SET status = 'EVALUATED' WHERE id = $1", [sub.id]);

      if (remarkText && remarkText.trim()) {
        await client.query(
          `INSERT INTO remarks (student_id, trainer_id, assessment_id, remark_text)
           VALUES ($1, $2, $3, $4)`,
          [sub.student_id, req.user.trainerId, sub.assessment_id, remarkText.trim()]
        );
      }
      return rRes.rows[0];
    });

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'EVALUATE_SUBMISSION',
      entityType: 'result',
      entityId: saved.id,
      details: { percentage, status },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: saved });
  } catch (err) {
    next(err);
  }
}

async function addRemark(req, res, next) {
  try {
    const { studentId, assessmentId, remarkText } = req.body;
    // Verify student belongs to trainer's active assignments
    const check = await db.query(
      `SELECT s.id
       FROM students s
       JOIN trainer_assignments ta
         ON ta.college_id = s.college_id
        AND ta.academic_year_id = s.academic_year_id
        AND ta.department_id = s.department_id
        AND ta.section_id = s.section_id
       WHERE s.id = $1 AND ta.trainer_id = $2 AND ta.status = 'ACTIVE'`,
      [Number(studentId), req.user.trainerId]
    );
    if (check.rowCount === 0) {
      throw new AppError('Student is not in your assigned batches.', 403);
    }

    const inserted = await db.query(
      `INSERT INTO remarks (student_id, trainer_id, assessment_id, remark_text)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [Number(studentId), req.user.trainerId, assessmentId ? Number(assessmentId) : null, remarkText.trim()]
    );
    res.status(201).json({ success: true, data: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  getMyAssignments,
  getMyStudents,
  listEvents,
  createOrSubmitEvent,
  uploadEventPoster,
  listAssessments,
  createAssessment,
  listSubmissions,
  evaluateSubmission,
  addRemark,
};
