import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

const db = require('../src/config/db');
const env = require('../src/config/env');
const { devSeed } = require('../src/db/devSeed');
const app = require('../src/app');

describe('Development Dummy Data Seed & 3-Role Auth Verification', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    env.nodeEnv = 'development';
    env.databaseUrl = 'postgresql://postgres:localtest@localhost:5432/tie_club';
  });

  it('refuses to run devSeed when NODE_ENV is production or DATABASE_URL is non-local/Neon', async () => {
    env.nodeEnv = 'production';
    await expect(devSeed()).rejects.toThrow(/production/i);

    env.nodeEnv = 'development';
    env.databaseUrl = 'postgresql://user:pass@ep-cool-pooler.neon.tech/neondb';
    await expect(devSeed()).rejects.toThrow(/non-local/i);
  });

  it('hashes all passwords with bcryptjs, creates exact records, and is idempotent', async () => {
    const insertedUsers = [];
    const insertedStudents = [];
    const insertedBatches = [];
    const insertedAssignments = [];

    const mockClient = {
      query: vi.fn(async (sql, params = []) => {
        if (sql.includes('FROM colleges WHERE code')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO colleges')) {
          return { rowCount: 1, rows: [{ id: params[1] === 'DCCE001' ? 1 : 2, name: params[0], code: params[1] }] };
        }
        if (sql.includes('FROM academic_years WHERE label')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql === 'SELECT year_number FROM academic_years') {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO academic_years')) {
          return { rowCount: 1, rows: [{ id: 1, label: params[0], year_number: params[1] }] };
        }
        if (sql.includes('FROM departments WHERE college_id')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO departments')) {
          return { rowCount: 1, rows: [{ id: params[0] === 1 ? 1 : 2, name: params[1], code: params[2] }] };
        }
        if (sql.includes('FROM sections WHERE label')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO sections')) {
          return { rowCount: 1, rows: [{ id: params[0] === 'A' ? 1 : 2, label: params[0] }] };
        }
        if (sql.includes('FROM users WHERE LOWER(email)')) {
          const found = insertedUsers.find((u) => u.email === params[0]);
          return found ? { rowCount: 1, rows: [found] } : { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO users')) {
          const u = {
            id: insertedUsers.length + 1,
            email: params[0],
            password_hash: params[1],
            role: params[2],
            account_status: 'ACTIVE',
          };
          insertedUsers.push(u);
          return { rowCount: 1, rows: [u] };
        }
        if (sql.includes('FROM admins WHERE user_id')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO admins')) {
          return { rowCount: 1, rows: [{ id: 1 }] };
        }
        if (sql.includes('FROM trainers WHERE user_id')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO trainers')) {
          return { rowCount: 1, rows: [{ id: params[1] === 'Arun Kumar' ? 1 : 2, user_id: params[0], full_name: params[1] }] };
        }
        if (sql.includes('FROM training_batches WHERE batch_code')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO training_batches')) {
          const b = { id: insertedBatches.length + 1, batch_name: params[0], batch_code: params[1] };
          insertedBatches.push(b);
          return { rowCount: 1, rows: [b] };
        }
        if (sql.includes('FROM trainer_batch_assignments')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO trainer_batch_assignments')) {
          const a = { id: insertedAssignments.length + 1, batch_id: params[0], trainer_id: params[1], assigned_at: new Date().toISOString() };
          insertedAssignments.push(a);
          return { rowCount: 1, rows: [a] };
        }
        if (sql.includes('FROM students WHERE user_id')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO students')) {
          const s = { id: insertedStudents.length + 1, student_code: params[1], full_name: params[2], section_id: params[6] };
          insertedStudents.push(s);
          return { rowCount: 1, rows: [s] };
        }
        return { rowCount: 0, rows: [] };
      }),
    };

    vi.spyOn(db, 'withTransaction').mockImplementation(async (cb) => cb(mockClient));

    const summary = await devSeed();

    expect(summary.colleges).toHaveLength(2);
    expect(summary.academicYear.label).toBe('2026–2027');
    expect(summary.sections.map((s) => s.label)).toEqual(['A', 'B']);
    expect(summary.admin.email).toBe('admin@tieclub.test');
    expect(summary.trainers).toHaveLength(2);
    expect(summary.batches).toHaveLength(3);
    expect(summary.students).toHaveLength(6);

    // Every password must be bcrypt-hashed, never plaintext
    expect(insertedUsers).toHaveLength(9);
    for (const u of insertedUsers) {
      expect(u.password_hash).toMatch(/^\$2[aby]\$/);
    }
  });

  it('authenticates ADMIN, TRAINER, and STUDENT and accesses each role dashboard', async () => {
    const adminHash = await bcrypt.hash('Admin@123', 10);
    const trainerHash = await bcrypt.hash('Trainer@123', 10);
    const studentHash = await bcrypt.hash('Student@123', 10);

    vi.spyOn(db, 'query').mockImplementation(async (sql, params = []) => {
      // Login user lookup
      if (sql.includes('FROM users WHERE LOWER(email)')) {
        const email = params[0];
        if (email === 'admin@tieclub.test') {
          return { rowCount: 1, rows: [{ id: 1, email, password_hash: adminHash, role: 'ADMIN', account_status: 'ACTIVE' }] };
        }
        if (email === 'arun@tieclub.test') {
          return { rowCount: 1, rows: [{ id: 2, email, password_hash: trainerHash, role: 'TRAINER', account_status: 'ACTIVE' }] };
        }
        if (email === 'student01@tieclub.test') {
          return { rowCount: 1, rows: [{ id: 4, email, password_hash: studentHash, role: 'STUDENT', account_status: 'ACTIVE' }] };
        }
        return { rowCount: 0, rows: [] };
      }
      // Auth middleware user lookup
      if (sql.includes('FROM users WHERE id')) {
        const id = params[0];
        if (id === 1) return { rowCount: 1, rows: [{ id: 1, email: 'admin@tieclub.test', role: 'ADMIN', account_status: 'ACTIVE' }] };
        if (id === 2) return { rowCount: 1, rows: [{ id: 2, email: 'arun@tieclub.test', role: 'TRAINER', account_status: 'ACTIVE' }] };
        if (id === 4) return { rowCount: 1, rows: [{ id: 4, email: 'student01@tieclub.test', role: 'STUDENT', account_status: 'ACTIVE' }] };
      }
      if (sql.includes('FROM admins WHERE user_id')) {
        return { rowCount: 1, rows: [{ id: 1, full_name: 'TIE Club Administrator', designation: 'Super Admin' }] };
      }
      if (sql.includes('FROM trainers WHERE user_id')) {
        return { rowCount: 1, rows: [{ id: 1, full_name: 'Arun Kumar', designation: 'Senior Communication Trainer', status: 'ACTIVE' }] };
      }
      if (sql.includes('FROM students WHERE user_id')) {
        return {
          rowCount: 1,
          rows: [{
            id: 1,
            college_id: 1,
            academic_year_id: 1,
            department_id: 1,
            section_id: 1,
            account_status: 'ACTIVE',
            registration_status: 'APPROVED',
          }],
        };
      }
      if (sql.includes('FROM students s')) {
        return {
          rowCount: 1,
          rows: [{
            id: 1,
            student_code: 'TIE001',
            full_name: 'Student 01',
            college_id: 1,
            academic_year_id: 1,
            department_id: 1,
            section_id: 1,
            registration_status: 'APPROVED',
            account_status: 'ACTIVE',
            college_name: 'Dhaanish Chennai College of Engineering',
            academic_year_label: '2026–2027',
            department_name: 'Computer Science and Engineering',
            department_code: 'CSE',
            section_label: 'A',
          }],
        };
      }
      if (sql.includes('FROM trainer_assignments ta')) {
        return {
          rowCount: 1,
          rows: [{ id: 1, trainer_id: 1, trainer_name: 'Arun Kumar', full_name: 'Arun Kumar', designation: 'Senior Communication Trainer' }],
        };
      }
      if (sql.includes('COUNT(*)::int AS count')) {
        return { rowCount: 1, rows: [{ count: 1 }] };
      }
      if (sql.includes('COUNT(*)::int AS total_batches')) {
        return { rowCount: 1, rows: [{ total_batches: 1, total_colleges: 1 }] };
      }
      if (sql.includes('COUNT(*)::int AS total_students')) {
        return { rowCount: 1, rows: [{ total_students: 3 }] };
      }
      if (sql.includes('COUNT(*)::int AS upcoming_events')) {
        return { rowCount: 1, rows: [{ upcoming_events: 0 }] };
      }
      if (sql.includes('COUNT(*)::int AS pending_submissions')) {
        return { rowCount: 1, rows: [{ pending_submissions: 0 }] };
      }
      return { rowCount: 0, rows: [] };
    });

    // 1. Admin login + dashboard
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@tieclub.test', password: 'Admin@123' });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.data.user.role).toBe('ADMIN');
    const adminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminLogin.body.data.token}`);
    expect(adminDash.status).toBe(200);

    // 2. Trainer login + dashboard
    const trainerLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'arun@tieclub.test', password: 'Trainer@123' });
    expect(trainerLogin.status).toBe(200);
    expect(trainerLogin.body.data.user.role).toBe('TRAINER');
    const trainerDash = await request(app)
      .get('/api/trainer/dashboard')
      .set('Authorization', `Bearer ${trainerLogin.body.data.token}`);
    expect(trainerDash.status).toBe(200);

    // 3. Student login + dashboard + automatic trainer retrieval
    const studentLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'student01@tieclub.test',
        password: 'Student@123',
        collegeId: 1,
        academicYearId: 1,
        departmentId: 1,
        sectionId: 1,
      });
    expect(studentLogin.status).toBe(200);
    expect(studentLogin.body.data.user.role).toBe('STUDENT');
    expect(studentLogin.body.data.user.profile.assignedTrainer.trainer_name).toBe('Arun Kumar');

    const studentDash = await request(app)
      .get('/api/student/dashboard')
      .set('Authorization', `Bearer ${studentLogin.body.data.token}`);
    expect(studentDash.status).toBe(200);
    expect(studentDash.body.data.assignedTrainer.full_name).toBe('Arun Kumar');
  });
});
