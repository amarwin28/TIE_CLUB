const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const env = require('../config/env');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function login(req, res, next) {
  try {
    const {
      email,
      password,
      collegeId,
      academicYearId,
      departmentId,
      sectionId,
    } = req.body;

    const userRes = await db.query(
      'SELECT id, email, password_hash, role, account_status FROM users WHERE LOWER(email) = LOWER($1)',
      [email.trim()]
    );

    if (userRes.rowCount === 0) {
      throw new AppError('Invalid email or password.', 401);
    }

    const user = userRes.rows[0];
    if (user.account_status !== 'ACTIVE') {
      throw new AppError(
        `Your account is currently ${user.account_status.toLowerCase()}. Contact the administrator.`,
        403
      );
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      throw new AppError('Invalid email or password.', 401);
    }

    let profile = null;

    if (user.role === 'ADMIN') {
      const ad = await db.query(
        'SELECT id, full_name, designation, phone FROM admins WHERE user_id = $1',
        [user.id]
      );
      profile = ad.rows[0] || { full_name: 'Administrator', designation: 'Admin' };
    } else if (user.role === 'TRAINER') {
      const tr = await db.query(
        'SELECT id, full_name, designation, expertise, experience_years, status FROM trainers WHERE user_id = $1',
        [user.id]
      );
      if (tr.rowCount === 0 || tr.rows[0].status !== 'ACTIVE') {
        throw new AppError('Trainer profile is inactive.', 403);
      }
      profile = tr.rows[0];
    } else if (user.role === 'STUDENT') {
      if (!collegeId || !academicYearId || !departmentId || !sectionId) {
        throw new AppError(
          'Students must select their College, Academic Year, Department, and Section to sign in.',
          400
        );
      }

      const stRes = await db.query(
        `SELECT s.id, s.student_code, s.full_name, s.college_id, s.academic_year_id,
                s.department_id, s.section_id, s.registration_status, s.account_status,
                c.name AS college_name, ay.label AS academic_year_label,
                d.name AS department_name, sec.label AS section_label
         FROM students s
         JOIN colleges c ON c.id = s.college_id
         JOIN academic_years ay ON ay.id = s.academic_year_id
         JOIN departments d ON d.id = s.department_id
         JOIN sections sec ON sec.id = s.section_id
         WHERE s.user_id = $1`,
        [user.id]
      );

      if (stRes.rowCount === 0) {
        throw new AppError('Student profile not found.', 403);
      }

      const student = stRes.rows[0];
      if (student.account_status !== 'ACTIVE' || student.registration_status !== 'APPROVED') {
        throw new AppError('Your student registration is not active or approved.', 403);
      }

      // Validate selected academic details against registered profile
      const batchMatches =
        Number(collegeId) === student.college_id &&
        Number(academicYearId) === student.academic_year_id &&
        Number(departmentId) === student.department_id &&
        Number(sectionId) === student.section_id;

      if (!batchMatches) {
        throw new AppError(
          'Selected College, Academic Year, Department, or Section does not match your registered academic profile.',
          403
        );
      }

      // Automatically resolve assigned trainer via trainer_assignments
      const assignRes = await db.query(
        `SELECT t.id AS trainer_id, t.full_name AS trainer_name, t.designation, t.expertise
         FROM trainer_assignments ta
         JOIN trainers t ON t.id = ta.trainer_id
         WHERE ta.college_id = $1
           AND ta.academic_year_id = $2
           AND ta.department_id = $3
           AND ta.section_id = $4
           AND ta.status = 'ACTIVE'
         LIMIT 1`,
        [
          student.college_id,
          student.academic_year_id,
          student.department_id,
          student.section_id,
        ]
      );

      profile = {
        ...student,
        assignedTrainer: assignRes.rows[0] || null,
      };
    }

    await db.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);

    await logAudit({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'LOGIN',
      entityType: 'user',
      entityId: user.id,
      details: { email: user.email },
      ipAddress: req.ip,
    });

    const token = signToken(user);
    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          profile,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const { id, email, role } = req.user;
    let profile = null;

    if (role === 'ADMIN') {
      const ad = await db.query(
        'SELECT id, full_name, designation, phone FROM admins WHERE user_id = $1',
        [id]
      );
      profile = ad.rows[0] || null;
    } else if (role === 'TRAINER') {
      const tr = await db.query(
        'SELECT id, full_name, designation, expertise, experience_years, phone, bio FROM trainers WHERE user_id = $1',
        [id]
      );
      profile = tr.rows[0] || null;
    } else if (role === 'STUDENT') {
      const st = await db.query(
        `SELECT s.id, s.student_code, s.full_name, s.phone, s.college_id, s.academic_year_id,
                s.department_id, s.section_id, s.registration_status, s.account_status,
                c.name AS college_name, ay.label AS academic_year_label,
                d.name AS department_name, sec.label AS section_label
         FROM students s
         JOIN colleges c ON c.id = s.college_id
         JOIN academic_years ay ON ay.id = s.academic_year_id
         JOIN departments d ON d.id = s.department_id
         JOIN sections sec ON sec.id = s.section_id
         WHERE s.user_id = $1`,
        [id]
      );
      if (st.rowCount > 0) {
        const student = st.rows[0];
        const assignRes = await db.query(
          `SELECT t.id AS trainer_id, t.full_name AS trainer_name, t.designation, t.expertise
           FROM trainer_assignments ta
           JOIN trainers t ON t.id = ta.trainer_id
           WHERE ta.college_id = $1 AND ta.academic_year_id = $2
             AND ta.department_id = $3 AND ta.section_id = $4 AND ta.status = 'ACTIVE'
           LIMIT 1`,
          [student.college_id, student.academic_year_id, student.department_id, student.section_id]
        );
        profile = {
          ...student,
          assignedTrainer: assignRes.rows[0] || null,
        };
      }
    }

    res.json({
      success: true,
      data: {
        id,
        email,
        role,
        profile,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'LOGOUT',
      entityType: 'user',
      entityId: req.user.id,
      ipAddress: req.ip,
    });
    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

async function requestPasswordReset(req, res, next) {
  try {
    const { email } = req.body;
    const userRes = await db.query(
      'SELECT id, email FROM users WHERE LOWER(email) = LOWER($1)',
      [email.trim()]
    );

    // Always return generic success message to prevent email enumeration
    if (userRes.rowCount === 0) {
      return res.json({
        success: true,
        message: 'If an account exists for that email, a reset token has been generated.',
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await db.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
      [userRes.rows[0].id, tokenHash]
    );

    await logAudit({
      actorUserId: userRes.rows[0].id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'user',
      entityId: userRes.rows[0].id,
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      message: 'If an account exists for that email, a reset token has been generated.',
      ...(env.nodeEnv !== 'production' ? { devResetToken: rawToken } : {}),
    });
  } catch (err) {
    next(err);
  }
}

async function confirmPasswordReset(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');

    const tokenRes = await db.query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
       ORDER BY id DESC
       LIMIT 1`,
      [tokenHash]
    );

    if (tokenRes.rowCount === 0) {
      throw new AppError('Invalid or expired password reset token.', 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
      passwordHash,
      tokenRes.rows[0].user_id,
    ]);
    await db.query('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1', [
      tokenRes.rows[0].id,
    ]);

    await logAudit({
      actorUserId: tokenRes.rows[0].user_id,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'user',
      entityId: tokenRes.rows[0].user_id,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  getMe,
  logout,
  requestPasswordReset,
  confirmPasswordReset,
};
