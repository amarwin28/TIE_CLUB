const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');

async function getDashboard(req, res, next) {
  try {
    const [
      collegesCount,
      trainersCount,
      studentsCount,
      eventsCount,
      assessmentsCount,
      pendingApprovalsCount,
      recentLogs,
    ] = await Promise.all([
      db.query("SELECT COUNT(*)::int AS count FROM colleges WHERE status = 'ACTIVE'"),
      db.query("SELECT COUNT(*)::int AS count FROM trainers WHERE status = 'ACTIVE'"),
      db.query("SELECT COUNT(*)::int AS count FROM students WHERE account_status = 'ACTIVE'"),
      db.query("SELECT COUNT(*)::int AS count FROM events WHERE status = 'PUBLISHED'"),
      db.query('SELECT COUNT(*)::int AS count FROM assessments'),
      db.query("SELECT COUNT(*)::int AS count FROM assessments WHERE approval_status = 'PENDING_APPROVAL'"),
      db.query(
        `SELECT id, actor_role, action, entity_type, entity_id, details, created_at
         FROM audit_logs
         ORDER BY created_at DESC
         LIMIT 8`
      ),
    ]);

    res.json({
      success: true,
      data: {
        stats: {
          totalColleges: collegesCount.rows[0].count,
          totalTrainers: trainersCount.rows[0].count,
          totalStudents: studentsCount.rows[0].count,
          upcomingEvents: eventsCount.rows[0].count,
          totalAssessments: assessmentsCount.rows[0].count,
          pendingApprovals: pendingApprovalsCount.rows[0].count,
        },
        recentActivities: recentLogs.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

/* ---------- Colleges ---------- */
async function listColleges(req, res, next) {
  try {
    const { search = '' } = req.query;
    const term = `%${search.trim()}%`;
    const result = await db.query(
      `SELECT c.*,
              (SELECT COUNT(*)::int FROM students s WHERE s.college_id = c.id) AS student_count,
              (SELECT COUNT(DISTINCT ta.trainer_id)::int FROM trainer_assignments ta WHERE ta.college_id = c.id AND ta.status = 'ACTIVE') AS trainer_count
       FROM colleges c
       WHERE c.name ILIKE $1 OR c.code ILIKE $1 OR c.city ILIKE $1
       ORDER BY c.id ASC`,
      [term]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createCollege(req, res, next) {
  try {
    const { name, code, address, city, state, contactEmail, contactPhone } = req.body;
    const created = await db.withTransaction(async (client) => {
      const col = await client.query(
        `INSERT INTO colleges (name, code, address, city, state, contact_email, contact_phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [name.trim(), code.trim().toUpperCase(), address.trim(), city.trim(), state.trim(), contactEmail || null, contactPhone || null]
      );
      // Seed standard departments for newly added college so batch assignments work immediately
      const defaultDepts = [
        ['Computer Science and Engineering', 'CSE'],
        ['Information Technology', 'IT'],
        ['Electronics and Communication Engineering', 'ECE'],
      ];
      for (const [dName, dCode] of defaultDepts) {
        await client.query(
          `INSERT INTO departments (college_id, name, code) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [col.rows[0].id, dName, dCode]
        );
      }
      return col.rows[0];
    });

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CREATE_COLLEGE',
      entityType: 'college',
      entityId: created.id,
      details: { name: created.name, code: created.code },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

async function updateCollege(req, res, next) {
  try {
    const { id } = req.params;
    const { name, code, address, city, state, contactEmail, contactPhone, status } = req.body;
    const updated = await db.query(
      `UPDATE colleges
       SET name = COALESCE($1, name),
           code = COALESCE($2, code),
           address = COALESCE($3, address),
           city = COALESCE($4, city),
           state = COALESCE($5, state),
           contact_email = COALESCE($6, contact_email),
           contact_phone = COALESCE($7, contact_phone),
           status = COALESCE($8, status),
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [name, code ? code.toUpperCase() : null, address, city, state, contactEmail, contactPhone, status, Number(id)]
    );
    if (updated.rowCount === 0) throw new AppError('College not found.', 404);

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'UPDATE_COLLEGE',
      entityType: 'college',
      entityId: id,
      details: { name: updated.rows[0].name },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteCollege(req, res, next) {
  try {
    const collegeId = Number(req.params.id);
    const deps = await db.query(
      'SELECT COUNT(*)::int AS cnt FROM students WHERE college_id = $1',
      [collegeId]
    );

    let result;
    if (deps.rows[0].cnt > 0) {
      // Safe deactivation when historical/student records exist
      result = await db.query(
        `UPDATE colleges SET status = 'INACTIVE', updated_at = NOW() WHERE id = $1 RETURNING *`,
        [collegeId]
      );
    } else {
      result = await db.query('DELETE FROM colleges WHERE id = $1 RETURNING *', [collegeId]);
    }

    if (result.rowCount === 0) throw new AppError('College not found.', 404);

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: deps.rows[0].cnt > 0 ? 'DEACTIVATE_COLLEGE' : 'DELETE_COLLEGE',
      entityType: 'college',
      entityId: collegeId,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      message: deps.rows[0].cnt > 0
        ? 'College has linked student records and was safely deactivated.'
        : 'College deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}

/* ---------- Trainers ---------- */
async function listTrainers(req, res, next) {
  try {
    const { search = '' } = req.query;
    const term = `%${search.trim()}%`;
    const result = await db.query(
      `SELECT t.*, u.email, u.account_status,
              (SELECT COUNT(*)::int FROM trainer_assignments ta WHERE ta.trainer_id = t.id AND ta.status = 'ACTIVE') AS assignment_count
       FROM trainers t
       JOIN users u ON u.id = t.user_id
       WHERE t.full_name ILIKE $1 OR t.expertise ILIKE $1 OR u.email ILIKE $1
       ORDER BY t.id ASC`,
      [term]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createTrainer(req, res, next) {
  try {
    const { email, password, fullName, designation, expertise, experienceYears, phone } = req.body;
    const passwordHash = await bcrypt.hash(password, 10);

    const created = await db.withTransaction(async (client) => {
      const userRes = await client.query(
        `INSERT INTO users (email, password_hash, role, account_status)
         VALUES ($1, $2, 'TRAINER', 'ACTIVE')
         RETURNING id, email`,
        [email.trim().toLowerCase(), passwordHash]
      );
      const trRes = await client.query(
        `INSERT INTO trainers (user_id, full_name, designation, expertise, experience_years, phone)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          userRes.rows[0].id,
          fullName.trim(),
          designation.trim(),
          expertise.trim(),
          Number(experienceYears || 0),
          phone || null,
        ]
      );
      return { ...trRes.rows[0], email: userRes.rows[0].email };
    });

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CREATE_TRAINER',
      entityType: 'trainer',
      entityId: created.id,
      details: { fullName: created.full_name },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

async function updateTrainer(req, res, next) {
  try {
    const trainerId = Number(req.params.id);
    const { fullName, designation, expertise, experienceYears, phone, status } = req.body;

    const updated = await db.query(
      `UPDATE trainers
       SET full_name = COALESCE($1, full_name),
           designation = COALESCE($2, designation),
           expertise = COALESCE($3, expertise),
           experience_years = COALESCE($4, experience_years),
           phone = COALESCE($5, phone),
           status = COALESCE($6, status),
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [fullName, designation, expertise, experienceYears, phone, status, trainerId]
    );
    if (updated.rowCount === 0) throw new AppError('Trainer not found.', 404);

    if (status) {
      await db.query('UPDATE users SET account_status = $1 WHERE id = $2', [
        status,
        updated.rows[0].user_id,
      ]);
    }

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'UPDATE_TRAINER',
      entityType: 'trainer',
      entityId: trainerId,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteTrainer(req, res, next) {
  try {
    const trainerId = Number(req.params.id);
    const tr = await db.query('SELECT id, user_id FROM trainers WHERE id = $1', [trainerId]);
    if (tr.rowCount === 0) throw new AppError('Trainer not found.', 404);

    // Safe deactivation preserves historical remarks & assessments
    await db.withTransaction(async (client) => {
      await client.query("UPDATE trainers SET status = 'INACTIVE', updated_at = NOW() WHERE id = $1", [trainerId]);
      await client.query("UPDATE users SET account_status = 'INACTIVE', updated_at = NOW() WHERE id = $1", [tr.rows[0].user_id]);
    });

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'DEACTIVATE_TRAINER',
      entityType: 'trainer',
      entityId: trainerId,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Trainer deactivated safely.' });
  } catch (err) {
    next(err);
  }
}

/* ---------- Trainer Assignments ---------- */
async function listAssignments(req, res, next) {
  try {
    const result = await db.query(
      `SELECT ta.id, ta.status, ta.created_at,
              c.id AS college_id, c.name AS college_name,
              ay.id AS academic_year_id, ay.label AS academic_year_label,
              d.id AS department_id, d.name AS department_name, d.code AS department_code,
              sec.id AS section_id, sec.label AS section_label,
              t.id AS trainer_id, t.full_name AS trainer_name
       FROM trainer_assignments ta
       JOIN colleges c ON c.id = ta.college_id
       JOIN academic_years ay ON ay.id = ta.academic_year_id
       JOIN departments d ON d.id = ta.department_id
       JOIN sections sec ON sec.id = ta.section_id
       JOIN trainers t ON t.id = ta.trainer_id
       ORDER BY c.name ASC, ay.year_number ASC, d.name ASC, sec.label ASC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createAssignment(req, res, next) {
  try {
    const { collegeId, academicYearId, departmentId, sectionId, trainerId } = req.body;

    const existing = await db.query(
      `SELECT id, trainer_id FROM trainer_assignments
       WHERE college_id = $1 AND academic_year_id = $2 AND department_id = $3 AND section_id = $4`,
      [Number(collegeId), Number(academicYearId), Number(departmentId), Number(sectionId)]
    );

    if (existing.rowCount > 0) {
      throw new AppError(
        'A trainer is already assigned to this exact College, Academic Year, Department, and Section.',
        409
      );
    }

    const inserted = await db.query(
      `INSERT INTO trainer_assignments (college_id, academic_year_id, department_id, section_id, trainer_id, assigned_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [Number(collegeId), Number(academicYearId), Number(departmentId), Number(sectionId), Number(trainerId), req.user.id]
    );

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CREATE_TRAINER_ASSIGNMENT',
      entityType: 'trainer_assignment',
      entityId: inserted.rows[0].id,
      details: { collegeId, academicYearId, departmentId, sectionId, trainerId },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteAssignment(req, res, next) {
  try {
    const id = Number(req.params.id);
    const del = await db.query('DELETE FROM trainer_assignments WHERE id = $1 RETURNING id', [id]);
    if (del.rowCount === 0) throw new AppError('Assignment not found.', 404);

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'DELETE_TRAINER_ASSIGNMENT',
      entityType: 'trainer_assignment',
      entityId: id,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Trainer assignment removed.' });
  } catch (err) {
    next(err);
  }
}

/* ---------- Students (Strict Server-Side Pagination: 10 per page) ---------- */
async function listStudents(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = 10; // Mandatory 10 records per page
    const offset = (page - 1) * limit;

    const {
      search = '',
      collegeId,
      academicYearId,
      departmentId,
      sectionId,
      trainerId,
      batchId,
    } = req.query;

    const conditions = [];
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
        `(ta.trainer_id = $${params.length} OR EXISTS (
           SELECT 1 FROM student_batch_memberships sbm
           JOIN trainer_batch_assignments tba ON tba.batch_id = sbm.batch_id AND tba.status = 'ACTIVE'
           WHERE sbm.student_id = s.id AND sbm.status = 'ACTIVE' AND tba.trainer_id = $${params.length}
         ))`
      );
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM students s
      JOIN users u ON u.id = s.user_id
      LEFT JOIN trainer_assignments ta
        ON ta.college_id = s.college_id
       AND ta.academic_year_id = s.academic_year_id
       AND ta.department_id = s.department_id
       AND ta.section_id = s.section_id
       AND ta.status = 'ACTIVE'
      ${whereClause}
    `;

    const dataParams = [...params, limit, offset];
    const dataQuery = `
      SELECT s.id, s.student_code, s.full_name, s.phone, s.registration_status, s.account_status,
             u.email,
             c.id AS college_id, c.name AS college_name,
             ay.id AS academic_year_id, ay.label AS academic_year_label,
             d.id AS department_id, d.name AS department_name, d.code AS department_code,
             sec.id AS section_id, sec.label AS section_label,
             t.id AS trainer_id,
             COALESCE(
               (SELECT string_agg(DISTINCT t2.full_name, ', ')
                FROM student_batch_memberships sbm2
                JOIN trainer_batch_assignments tba2 ON tba2.batch_id = sbm2.batch_id AND tba2.status = 'ACTIVE'
                JOIN trainers t2 ON t2.id = tba2.trainer_id
                WHERE sbm2.student_id = s.id AND sbm2.status = 'ACTIVE'),
               t.full_name
             ) AS trainer_name,
             COALESCE(
               (SELECT string_agg(tb.batch_name, ', ')
                FROM student_batch_memberships sbm3
                JOIN training_batches tb ON tb.id = sbm3.batch_id
                WHERE sbm3.student_id = s.id AND sbm3.status = 'ACTIVE'),
               '-'
             ) AS batch_name
      FROM students s
      JOIN users u ON u.id = s.user_id
      JOIN colleges c ON c.id = s.college_id
      JOIN academic_years ay ON ay.id = s.academic_year_id
      JOIN departments d ON d.id = s.department_id
      JOIN sections sec ON sec.id = s.section_id
      LEFT JOIN trainer_assignments ta
        ON ta.college_id = s.college_id
       AND ta.academic_year_id = s.academic_year_id
       AND ta.department_id = s.department_id
       AND ta.section_id = s.section_id
       AND ta.status = 'ACTIVE'
      LEFT JOIN trainers t ON t.id = ta.trainer_id
      ${whereClause}
      ORDER BY s.id ASC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const [countRes, rowsRes] = await Promise.all([
      db.query(countQuery, params),
      db.query(dataQuery, dataParams),
    ]);

    const total = countRes.rows[0].total;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.json({
      success: true,
      data: {
        items: rowsRes.rows,
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createStudent(req, res, next) {
  try {
    const {
      studentCode,
      fullName,
      email,
      password,
      collegeId,
      academicYearId,
      departmentId,
      sectionId,
      phone,
    } = req.body;

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await db.withTransaction(async (client) => {
      const userRes = await client.query(
        `INSERT INTO users (email, password_hash, role, account_status)
         VALUES ($1, $2, 'STUDENT', 'ACTIVE')
         RETURNING id, email`,
        [email.trim().toLowerCase(), passwordHash]
      );
      const stRes = await client.query(
        `INSERT INTO students (user_id, student_code, full_name, college_id, academic_year_id, department_id, section_id, phone)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          userRes.rows[0].id,
          studentCode.trim().toUpperCase(),
          fullName.trim(),
          Number(collegeId),
          Number(academicYearId),
          Number(departmentId),
          Number(sectionId),
          phone || null,
        ]
      );
      return { ...stRes.rows[0], email: userRes.rows[0].email };
    });

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CREATE_STUDENT',
      entityType: 'student',
      entityId: created.id,
      details: { studentCode: created.student_code },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

async function updateStudent(req, res, next) {
  try {
    const studentId = Number(req.params.id);
    const {
      fullName,
      collegeId,
      academicYearId,
      departmentId,
      sectionId,
      phone,
      accountStatus,
      registrationStatus,
    } = req.body;

    const updated = await db.query(
      `UPDATE students
       SET full_name = COALESCE($1, full_name),
           college_id = COALESCE($2, college_id),
           academic_year_id = COALESCE($3, academic_year_id),
           department_id = COALESCE($4, department_id),
           section_id = COALESCE($5, section_id),
           phone = COALESCE($6, phone),
           account_status = COALESCE($7, account_status),
           registration_status = COALESCE($8, registration_status),
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        fullName,
        collegeId ? Number(collegeId) : null,
        academicYearId ? Number(academicYearId) : null,
        departmentId ? Number(departmentId) : null,
        sectionId ? Number(sectionId) : null,
        phone,
        accountStatus,
        registrationStatus,
        studentId,
      ]
    );
    if (updated.rowCount === 0) throw new AppError('Student not found.', 404);

    if (accountStatus) {
      await db.query('UPDATE users SET account_status = $1 WHERE id = $2', [
        accountStatus,
        updated.rows[0].user_id,
      ]);
    }

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'UPDATE_STUDENT',
      entityType: 'student',
      entityId: studentId,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteStudent(req, res, next) {
  try {
    const studentId = Number(req.params.id);
    const st = await db.query('SELECT id, user_id FROM students WHERE id = $1', [studentId]);
    if (st.rowCount === 0) throw new AppError('Student not found.', 404);

    const hasResults = await db.query(
      'SELECT COUNT(*)::int AS cnt FROM results WHERE student_id = $1',
      [studentId]
    );

    if (hasResults.rows[0].cnt > 0) {
      await db.withTransaction(async (client) => {
        await client.query("UPDATE students SET account_status = 'INACTIVE', updated_at = NOW() WHERE id = $1", [studentId]);
        await client.query("UPDATE users SET account_status = 'INACTIVE', updated_at = NOW() WHERE id = $1", [st.rows[0].user_id]);
      });
    } else {
      await db.query('DELETE FROM users WHERE id = $1', [st.rows[0].user_id]);
    }

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: hasResults.rows[0].cnt > 0 ? 'DEACTIVATE_STUDENT' : 'DELETE_STUDENT',
      entityType: 'student',
      entityId: studentId,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      message: hasResults.rows[0].cnt > 0
        ? 'Student has historical assessment results and was safely deactivated.'
        : 'Student account deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
}

/* ---------- Events & Posters ---------- */
async function listEvents(req, res, next) {
  try {
    const result = await db.query(
      `SELECT e.*, c.name AS college_name,
              (SELECT image_url FROM event_posters ep WHERE ep.event_id = e.id AND ep.status = 'ACTIVE' ORDER BY ep.id DESC LIMIT 1) AS poster_url
       FROM events e
       LEFT JOIN colleges c ON c.id = e.college_id
       ORDER BY e.created_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createEvent(req, res, next) {
  try {
    const { collegeId, title, category, eventDate, venue, description, registrationInfo, status = 'PUBLISHED' } = req.body;
    const inserted = await db.query(
      `INSERT INTO events (college_id, title, category, event_date, venue, description, registration_info, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [collegeId ? Number(collegeId) : null, title.trim(), category || 'Communication Event', eventDate, venue, description, registrationInfo || null, status, req.user.id]
    );

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CREATE_EVENT',
      entityType: 'event',
      entityId: inserted.rows[0].id,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateEventStatus(req, res, next) {
  try {
    const { status } = req.body;
    const updated = await db.query(
      'UPDATE events SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status, Number(req.params.id)]
    );
    if (updated.rowCount === 0) throw new AppError('Event not found.', 404);
    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteEvent(req, res, next) {
  try {
    const del = await db.query('DELETE FROM events WHERE id = $1 RETURNING id', [Number(req.params.id)]);
    if (del.rowCount === 0) throw new AppError('Event not found.', 404);
    res.json({ success: true, message: 'Event deleted.' });
  } catch (err) {
    next(err);
  }
}

async function listPosters(req, res, next) {
  try {
    const result = await db.query(
      `SELECT ep.*, e.title AS event_title
       FROM event_posters ep
       LEFT JOIN events e ON e.id = ep.event_id
       ORDER BY ep.created_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createPoster(req, res, next) {
  try {
    const { eventId, title, subtitle } = req.body;
    const imageUrl = req.file ? `/uploads/posters/${req.file.filename}` : req.body.imageUrl;
    if (!imageUrl) throw new AppError('Poster image file or URL is required.', 400);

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

async function deletePoster(req, res, next) {
  try {
    const del = await db.query('DELETE FROM event_posters WHERE id = $1 RETURNING id', [Number(req.params.id)]);
    if (del.rowCount === 0) throw new AppError('Poster not found.', 404);
    res.json({ success: true, message: 'Poster deleted.' });
  } catch (err) {
    next(err);
  }
}

/* ---------- Assessments & Mandatory Approval ---------- */
async function listAssessments(req, res, next) {
  try {
    const result = await db.query(
      `SELECT a.*, c.name AS college_name, ay.label AS academic_year_label,
              d.name AS department_name, sec.label AS section_label,
              t.full_name AS trainer_name
       FROM assessments a
       JOIN colleges c ON c.id = a.college_id
       JOIN academic_years ay ON ay.id = a.academic_year_id
       JOIN departments d ON d.id = a.department_id
       JOIN sections sec ON sec.id = a.section_id
       LEFT JOIN trainers t ON t.id = a.trainer_id
       ORDER BY a.created_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function reviewAssessment(req, res, next) {
  try {
    const assessmentId = Number(req.params.id);
    const { decision, rejectionReason } = req.body; // 'APPROVE' | 'REJECT' | 'PUBLISH'

    let nextStatus;
    if (decision === 'APPROVE') nextStatus = 'APPROVED';
    else if (decision === 'PUBLISH') nextStatus = 'PUBLISHED';
    else if (decision === 'REJECT') nextStatus = 'REJECTED';
    else throw new AppError('Invalid review decision.', 400);

    const updated = await db.query(
      `UPDATE assessments
       SET approval_status = $1,
           approved_by = $2,
           approved_at = NOW(),
           rejection_reason = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [nextStatus, req.user.id, decision === 'REJECT' ? (rejectionReason || 'Needs revision') : null, assessmentId]
    );
    if (updated.rowCount === 0) throw new AppError('Assessment not found.', 404);

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: `ASSESSMENT_${decision}`,
      entityType: 'assessment',
      entityId: assessmentId,
      ipAddress: req.ip,
    });

    await createNotification({
      targetRole: 'TRAINER',
      title: `Assessment ${nextStatus}`,
      message: `Assessment "${updated.rows[0].title}" has been marked ${nextStatus}.`,
    });

    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

/* ---------- Results, Reports, Audit Logs & Notifications ---------- */
async function listResults(req, res, next) {
  try {
    const { collegeId, trainerId } = req.query;
    const conditions = [];
    const params = [];

    if (collegeId) {
      params.push(Number(collegeId));
      conditions.push(`s.college_id = $${params.length}`);
    }
    if (trainerId) {
      params.push(Number(trainerId));
      conditions.push(`a.trainer_id = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await db.query(
      `SELECT r.*, a.title AS assessment_title, s.student_code, s.full_name AS student_name,
              c.name AS college_name, d.code AS department_code, sec.label AS section_label,
              t.full_name AS trainer_name
       FROM results r
       JOIN assessments a ON a.id = r.assessment_id
       JOIN students s ON s.id = r.student_id
       JOIN colleges c ON c.id = s.college_id
       JOIN departments d ON d.id = s.department_id
       JOIN sections sec ON sec.id = s.section_id
       LEFT JOIN trainers t ON t.id = a.trainer_id
       ${where}
       ORDER BY r.created_at DESC`,
      params
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const result = await db.query(
      `SELECT al.*, u.email AS actor_email
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       ORDER BY al.created_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

async function listNotifications(req, res, next) {
  try {
    const result = await db.query(
      `SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  listColleges,
  createCollege,
  updateCollege,
  deleteCollege,
  listTrainers,
  createTrainer,
  updateTrainer,
  deleteTrainer,
  listAssignments,
  createAssignment,
  deleteAssignment,
  listStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  listEvents,
  createEvent,
  updateEventStatus,
  deleteEvent,
  listPosters,
  createPoster,
  deletePoster,
  listAssessments,
  reviewAssessment,
  listResults,
  listAuditLogs,
  listNotifications,
};
