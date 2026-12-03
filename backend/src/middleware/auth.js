const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');
const { AppError } = require('./errorHandler');

/**
 * Verifies Bearer JWT and independently checks user existence and account_status in PostgreSQL.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Missing Bearer token.', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication required. Empty token.', 401);
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new AppError('Invalid or expired authentication token.', 401);
    }

    const userRes = await db.query(
      'SELECT id, email, role, account_status FROM users WHERE id = $1',
      [payload.sub]
    );

    if (userRes.rowCount === 0) {
      throw new AppError('Authenticated user account not found.', 401);
    }

    const user = userRes.rows[0];
    if (user.account_status !== 'ACTIVE') {
      throw new AppError(
        `Account is ${user.account_status.toLowerCase()}. Access denied.`,
        403
      );
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    if (user.role === 'TRAINER') {
      const tr = await db.query(
        'SELECT id, status FROM trainers WHERE user_id = $1',
        [user.id]
      );
      if (tr.rowCount === 0 || tr.rows[0].status !== 'ACTIVE') {
        throw new AppError('Trainer profile is inactive or missing.', 403);
      }
      req.user.trainerId = tr.rows[0].id;
    } else if (user.role === 'STUDENT') {
      const st = await db.query(
        `SELECT id, college_id, academic_year_id, department_id, section_id, account_status, registration_status
         FROM students WHERE user_id = $1`,
        [user.id]
      );
      if (st.rowCount === 0) {
        throw new AppError('Student profile not found.', 403);
      }
      const student = st.rows[0];
      if (student.account_status !== 'ACTIVE' || student.registration_status !== 'APPROVED') {
        throw new AppError('Student account is not approved or active.', 403);
      }
      req.user.studentId = student.id;
      req.user.studentBatch = {
        collegeId: student.college_id,
        academicYearId: student.academic_year_id,
        departmentId: student.department_id,
        sectionId: student.section_id,
      };
    } else if (user.role === 'ADMIN') {
      const ad = await db.query('SELECT id FROM admins WHERE user_id = $1', [user.id]);
      req.user.adminId = ad.rowCount > 0 ? ad.rows[0].id : null;
    }

    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticate };
