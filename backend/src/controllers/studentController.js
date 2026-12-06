const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

async function getAssignedTrainerForBatch(batch) {
  const res = await db.query(
    `SELECT t.id, t.full_name, t.designation, t.expertise, t.experience_years
     FROM trainer_assignments ta
     JOIN trainers t ON t.id = ta.trainer_id
     WHERE ta.college_id = $1
       AND ta.academic_year_id = $2
       AND ta.department_id = $3
       AND ta.section_id = $4
       AND ta.status = 'ACTIVE'
     LIMIT 1`,
    [batch.collegeId, batch.academicYearId, batch.departmentId, batch.sectionId]
  );
  return res.rows[0] || null;
}

async function getDashboard(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const batch = req.user.studentBatch;

    const [studentRes, trainer, resultsRes, assessmentsRes, eventsRes, remarksRes] =
      await Promise.all([
        db.query(
          `SELECT s.id, s.student_code, s.full_name, c.name AS college_name,
                  ay.label AS academic_year_label, d.name AS department_name,
                  d.code AS department_code, sec.label AS section_label
           FROM students s
           JOIN colleges c ON c.id = s.college_id
           JOIN academic_years ay ON ay.id = s.academic_year_id
           JOIN departments d ON d.id = s.department_id
           JOIN sections sec ON sec.id = s.section_id
           WHERE s.id = $1`,
          [studentId]
        ),
        getAssignedTrainerForBatch(batch),
        db.query(
          `SELECT r.*, a.title AS assessment_title
           FROM results r
           JOIN assessments a ON a.id = r.assessment_id
           WHERE r.student_id = $1 AND r.status = 'PUBLISHED'
           ORDER BY r.created_at DESC`,
          [studentId]
        ),
        db.query(
          `SELECT a.id, a.title, a.description, a.total_marks, a.duration_minutes, a.deadline,
                  sub.status AS submission_status
           FROM assessments a
           LEFT JOIN assessment_submissions sub
             ON sub.assessment_id = a.id AND sub.student_id = $1
           WHERE a.college_id = $2 AND a.academic_year_id = $3
             AND a.department_id = $4 AND a.section_id = $5
             AND a.approval_status = 'PUBLISHED'
           ORDER BY a.created_at DESC`,
          [studentId, batch.collegeId, batch.academicYearId, batch.departmentId, batch.sectionId]
        ),
        db.query(
          `SELECT e.id, e.college_id, e.title, e.category, e.event_date, e.venue, e.description, e.registration_info,
                  ep.image_url AS poster_url, ep.title AS poster_title
           FROM events e
           LEFT JOIN LATERAL (
             SELECT image_url, title FROM event_posters WHERE event_id = e.id AND status = 'ACTIVE' ORDER BY id DESC LIMIT 1
           ) ep ON TRUE
           WHERE e.status = 'PUBLISHED' AND (e.college_id IS NULL OR e.college_id = $1)
           ORDER BY (CASE WHEN e.college_id IS NULL THEN 0 ELSE 1 END), e.created_at DESC
           LIMIT 4`,
          [batch.collegeId]
        ),
        db.query(
          `SELECT rm.id, rm.remark_text, rm.created_at, t.full_name AS trainer_name, a.title AS assessment_title
           FROM remarks rm
           JOIN trainers t ON t.id = rm.trainer_id
           LEFT JOIN assessments a ON a.id = rm.assessment_id
           WHERE rm.student_id = $1
           ORDER BY rm.created_at DESC
           LIMIT 5`,
          [studentId]
        ),
      ]);

    const publishedResults = resultsRes.rows;
    const totalObtained = publishedResults.reduce((acc, r) => acc + Number(r.marks_obtained), 0);
    const totalMax = publishedResults.reduce((acc, r) => acc + Number(r.total_marks), 0);
    const overallPercentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;

    res.json({
      success: true,
      data: {
        student: studentRes.rows[0],
        assignedTrainer: trainer,
        overallPercentage,
        upcomingAssessments: assessmentsRes.rows,
        latestEvents: eventsRes.rows,
        latestResults: publishedResults,
        trainerRemarks: remarksRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listAssessments(req, res, next) {
  try {
    const batch = req.user.studentBatch;
    const result = await db.query(
      `SELECT a.id, a.title, a.description, a.instructions, a.total_marks, a.duration_minutes, a.deadline,
              sub.id AS submission_id, sub.status AS submission_status, sub.submitted_at,
              r.marks_obtained, r.percentage, r.status AS result_status
       FROM assessments a
       LEFT JOIN assessment_submissions sub
         ON sub.assessment_id = a.id AND sub.student_id = $1
       LEFT JOIN results r
         ON r.assessment_id = a.id AND r.student_id = $1 AND r.status = 'PUBLISHED'
       WHERE a.college_id = $2 AND a.academic_year_id = $3
         AND a.department_id = $4 AND a.section_id = $5
         AND a.approval_status = 'PUBLISHED'
       ORDER BY a.created_at DESC`,
      [req.user.studentId, batch.collegeId, batch.academicYearId, batch.departmentId, batch.sectionId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function getAssessmentDetails(req, res, next) {
  try {
    const assessmentId = Number(req.params.id);
    const batch = req.user.studentBatch;

    const aRes = await db.query(
      `SELECT id, title, description, instructions, total_marks, duration_minutes, deadline, results_released
       FROM assessments
       WHERE id = $1 AND college_id = $2 AND academic_year_id = $3
         AND department_id = $4 AND section_id = $5 AND approval_status = 'PUBLISHED'`,
      [assessmentId, batch.collegeId, batch.academicYearId, batch.departmentId, batch.sectionId]
    );
    if (aRes.rowCount === 0) throw new AppError('Assessment not found for your batch.', 404);

    // Do NOT expose correct_answer before results are released
    const qRes = await db.query(
      `SELECT id, question_text, question_type, options, marks, order_index
       FROM assessment_questions
       WHERE assessment_id = $1
       ORDER BY order_index ASC`,
      [assessmentId]
    );

    res.json({
      success: true,
      data: {
        assessment: aRes.rows[0],
        questions: qRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function submitAssessment(req, res, next) {
  try {
    const assessmentId = Number(req.params.id);
    const studentId = req.user.studentId;
    const batch = req.user.studentBatch;
    const { answers = [] } = req.body; // [{ questionId, answerText }]

    const aRes = await db.query(
      `SELECT id, total_marks
       FROM assessments
       WHERE id = $1 AND college_id = $2 AND academic_year_id = $3
         AND department_id = $4 AND section_id = $5 AND approval_status = 'PUBLISHED'`,
      [assessmentId, batch.collegeId, batch.academicYearId, batch.departmentId, batch.sectionId]
    );
    if (aRes.rowCount === 0) throw new AppError('Assessment not available for your batch.', 404);

    const existingSub = await db.query(
      'SELECT id FROM assessment_submissions WHERE assessment_id = $1 AND student_id = $2',
      [assessmentId, studentId]
    );
    if (existingSub.rowCount > 0) {
      throw new AppError('You have already submitted this assessment.', 409);
    }

    const qRes = await db.query(
      'SELECT id, question_type, correct_answer, marks FROM assessment_questions WHERE assessment_id = $1',
      [assessmentId]
    );
    const questionMap = new Map(qRes.rows.map((q) => [q.id, q]));

    const result = await db.withTransaction(async (client) => {
      const subRes = await client.query(
        `INSERT INTO assessment_submissions (assessment_id, student_id, status)
         VALUES ($1, $2, 'SUBMITTED')
         RETURNING *`,
        [assessmentId, studentId]
      );
      const submissionId = subRes.rows[0].id;

      let autoScore = 0;
      let allMcq = qRes.rows.length > 0;

      for (const ans of answers) {
        const q = questionMap.get(Number(ans.questionId));
        if (!q) continue;
        let isCorrect = null;
        let marksAwarded = 0;
        if (q.question_type === 'MCQ' && q.correct_answer) {
          isCorrect = String(ans.answerText || '').trim() === String(q.correct_answer).trim();
          marksAwarded = isCorrect ? Number(q.marks) : 0;
          autoScore += marksAwarded;
        } else {
          allMcq = false;
        }

        await client.query(
          `INSERT INTO student_answers (submission_id, question_id, answer_text, is_correct, marks_awarded)
           VALUES ($1, $2, $3, $4, $5)`,
          [submissionId, q.id, ans.answerText || '', isCorrect, marksAwarded]
        );
      }

      if (allMcq) {
        const total = Number(aRes.rows[0].total_marks);
        const pct = total > 0 ? Number(((autoScore / total) * 100).toFixed(2)) : 0;
        await client.query(
          `INSERT INTO results (assessment_id, student_id, submission_id, total_marks, marks_obtained, percentage, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'PUBLISHED')`,
          [assessmentId, studentId, submissionId, total, autoScore, pct]
        );
        await client.query("UPDATE assessment_submissions SET status = 'EVALUATED' WHERE id = $1", [
          submissionId,
        ]);
      }

      return subRes.rows[0];
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function getMyResults(req, res, next) {
  try {
    const studentId = req.user.studentId;
    const [resultsRes, remarksRes] = await Promise.all([
      db.query(
        `SELECT r.*, a.title AS assessment_title
         FROM results r
         JOIN assessments a ON a.id = r.assessment_id
         WHERE r.student_id = $1 AND r.status = 'PUBLISHED'
         ORDER BY r.created_at DESC`,
        [studentId]
      ),
      db.query(
        `SELECT rm.id, rm.assessment_id, rm.remark_text, rm.created_at, t.full_name AS trainer_name
         FROM remarks rm
         JOIN trainers t ON t.id = rm.trainer_id
         WHERE rm.student_id = $1
         ORDER BY rm.created_at DESC`,
        [studentId]
      ),
    ]);

    const items = resultsRes.rows;
    const totalObtained = items.reduce((s, r) => s + Number(r.marks_obtained), 0);
    const totalMax = items.reduce((s, r) => s + Number(r.total_marks), 0);
    const overallPercentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;

    res.json({
      success: true,
      data: {
        overallPercentage,
        results: items,
        remarks: remarksRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getEvents(req, res, next) {
  try {
    const batch = req.user.studentBatch;
    const result = await db.query(
      `SELECT e.*, c.name AS college_name,
              ep.image_url AS poster_url, ep.title AS poster_title
       FROM events e
       LEFT JOIN colleges c ON c.id = e.college_id
       LEFT JOIN LATERAL (
         SELECT image_url, title FROM event_posters WHERE event_id = e.id AND status = 'ACTIVE' ORDER BY id DESC LIMIT 1
       ) ep ON TRUE
       WHERE e.status = 'PUBLISHED' AND (e.college_id IS NULL OR e.college_id = $1)
       ORDER BY (CASE WHEN e.college_id IS NULL THEN 0 ELSE 1 END), e.created_at DESC`,
      [batch.collegeId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function getMyTrainer(req, res, next) {
  try {
    const trainer = await getAssignedTrainerForBatch(req.user.studentBatch);
    res.json({ success: true, data: trainer });
  } catch (err) {
    next(err);
  }
}

async function getMyProfile(req, res, next) {
  try {
    const resProfile = await db.query(
      `SELECT s.student_code, s.full_name, s.phone, s.registration_status, s.account_status,
              u.email, c.name AS college_name, ay.label AS academic_year_label,
              d.name AS department_name, sec.label AS section_label
       FROM students s
       JOIN users u ON u.id = s.user_id
       JOIN colleges c ON c.id = s.college_id
       JOIN academic_years ay ON ay.id = s.academic_year_id
       JOIN departments d ON d.id = s.department_id
       JOIN sections sec ON sec.id = s.section_id
       WHERE s.id = $1`,
      [req.user.studentId]
    );
    const trainer = await getAssignedTrainerForBatch(req.user.studentBatch);
    res.json({
      success: true,
      data: {
        ...resProfile.rows[0],
        assignedTrainer: trainer,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  listAssessments,
  getAssessmentDetails,
  submitAssessment,
  getMyResults,
  getEvents,
  getMyTrainer,
  getMyProfile,
};
