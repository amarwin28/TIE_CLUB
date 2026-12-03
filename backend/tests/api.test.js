import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const db = require('../src/config/db');
const app = require('../src/app');
const env = require('../src/config/env');

const mockQuery = vi.spyOn(db, 'query');
const mockWithTransaction = vi.spyOn(db, 'withTransaction');

function makeToken(sub, role, email = 'user@tieclub.edu') {
  return jwt.sign({ sub, role, email }, env.jwtSecret, { expiresIn: '1h' });
}

describe('TIE CLUB Backend API & Security Tests', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockWithTransaction.mockReset();
  });

  it('GET /api/health returns 200 OK', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('rejects unauthenticated requests to private portals with 401', async () => {
    const [a, t, s] = await Promise.all([
      request(app).get('/api/admin/dashboard'),
      request(app).get('/api/trainer/dashboard'),
      request(app).get('/api/student/dashboard'),
    ]);
    expect(a.status).toBe(401);
    expect(t.status).toBe(401);
    expect(s.status).toBe(401);
  });

  it('enforces RBAC: rejects STUDENT accessing Admin or Trainer routes with 403', async () => {
    const studentToken = makeToken(10, 'STUDENT', 'arun.student@tieclub.edu');

    // authenticate middleware queries users then students
    mockQuery.mockImplementation(async (sql) => {
      if (sql.includes('FROM users WHERE id')) {
        return {
          rowCount: 1,
          rows: [{ id: 10, email: 'arun.student@tieclub.edu', role: 'STUDENT', account_status: 'ACTIVE' }],
        };
      }
      if (sql.includes('FROM students WHERE user_id')) {
        return {
          rowCount: 1,
          rows: [{
            id: 5,
            college_id: 1,
            academic_year_id: 2,
            department_id: 1,
            section_id: 1,
            account_status: 'ACTIVE',
            registration_status: 'APPROVED',
          }],
        };
      }
      return { rowCount: 0, rows: [] };
    });

    const adminAttempt = await request(app)
      .get('/api/admin/colleges')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(adminAttempt.status).toBe(403);

    const trainerAttempt = await request(app)
      .get('/api/trainer/students')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(trainerAttempt.status).toBe(403);
  });

  it('validates student batch selection during login and rejects mismatch with 403', async () => {
    const passwordHash = await bcrypt.hash('Student@123!', 10);

    mockQuery.mockImplementation(async (sql) => {
      if (sql.includes('FROM users WHERE LOWER(email)')) {
        return {
          rowCount: 1,
          rows: [{
            id: 10,
            email: 'arun.student@tieclub.edu',
            password_hash: passwordHash,
            role: 'STUDENT',
            account_status: 'ACTIVE',
          }],
        };
      }
      if (sql.includes('FROM students s')) {
        return {
          rowCount: 1,
          rows: [{
            id: 5,
            student_code: 'TIE001',
            full_name: 'Arun Kumar S',
            college_id: 1,
            academic_year_id: 2,
            department_id: 1,
            section_id: 1,
            registration_status: 'APPROVED',
            account_status: 'ACTIVE',
            college_name: 'Dhaanish Chennai College of Engineering',
            academic_year_label: '2nd Year',
            department_name: 'Computer Science and Engineering',
            section_label: 'A',
          }],
        };
      }
      return { rowCount: 0, rows: [] };
    });

    const mismatch = await request(app).post('/api/auth/login').send({
      email: 'arun.student@tieclub.edu',
      password: 'Student@123!',
      collegeId: 1,
      academicYearId: 3, // Wrong year!
      departmentId: 1,
      sectionId: 1,
    });
    expect(mismatch.status).toBe(403);
  });

  it('returns assigned trainer automatically on valid student login', async () => {
    const passwordHash = await bcrypt.hash('Student@123!', 10);

    mockQuery.mockImplementation(async (sql) => {
      if (sql.includes('FROM users WHERE LOWER(email)')) {
        return {
          rowCount: 1,
          rows: [{
            id: 10,
            email: 'arun.student@tieclub.edu',
            password_hash: passwordHash,
            role: 'STUDENT',
            account_status: 'ACTIVE',
          }],
        };
      }
      if (sql.includes('FROM students s')) {
        return {
          rowCount: 1,
          rows: [{
            id: 5,
            student_code: 'TIE001',
            full_name: 'Arun Kumar S',
            college_id: 1,
            academic_year_id: 2,
            department_id: 1,
            section_id: 1,
            registration_status: 'APPROVED',
            account_status: 'ACTIVE',
            college_name: 'Dhaanish Chennai College of Engineering',
            academic_year_label: '2nd Year',
            department_name: 'Computer Science and Engineering',
            section_label: 'A',
          }],
        };
      }
      if (sql.includes('FROM trainer_assignments ta')) {
        return {
          rowCount: 1,
          rows: [{ trainer_id: 1, trainer_name: 'Arun Kumar', designation: 'Senior Communication Trainer' }],
        };
      }
      return { rowCount: 1, rows: [] };
    });

    const ok = await request(app).post('/api/auth/login').send({
      email: 'arun.student@tieclub.edu',
      password: 'Student@123!',
      collegeId: 1,
      academicYearId: 2,
      departmentId: 1,
      sectionId: 1,
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();
    expect(ok.body.data.user.profile.assignedTrainer.trainer_name).toBe('Arun Kumar');
  });

  it('enforces server-side 10-per-page pagination on GET /api/admin/students', async () => {
    const adminToken = makeToken(1, 'ADMIN', 'admin@tieclub.edu');

    mockQuery.mockImplementation(async (sql) => {
      if (sql.includes('FROM users WHERE id')) {
        return { rowCount: 1, rows: [{ id: 1, email: 'admin@tieclub.edu', role: 'ADMIN', account_status: 'ACTIVE' }] };
      }
      if (sql.includes('FROM admins WHERE user_id')) {
        return { rowCount: 1, rows: [{ id: 1 }] };
      }
      if (sql.includes('SELECT COUNT(*)::int AS total')) {
        return { rowCount: 1, rows: [{ total: 24 }] };
      }
      if (sql.includes('FROM students s')) {
        return { rowCount: 10, rows: Array.from({ length: 10 }, (_, i) => ({ id: i + 1, student_code: `TIE00${i + 1}` })) };
      }
      return { rowCount: 0, rows: [] };
    });

    const res = await request(app)
      .get('/api/admin/students?page=2')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 24,
      totalPages: 3,
    });
    expect(res.body.data.items).toHaveLength(10);
  });

  it('rejects invalid input via Zod validation middleware', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'not-an-email',
      password: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});
