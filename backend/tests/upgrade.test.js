import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import ExcelJS from 'exceljs';

const db = require('../src/config/db');
const env = require('../src/config/env');
const app = require('../src/app');
const { buildStudentPdf, buildStudentsWorkbook, buildTrainersWorkbook, buildEventRegistrationsWorkbook } = require('../src/services/exportService');

function makeToken(sub, role, email) {
  return jwt.sign({ sub, role, email }, env.jwtSecret, { expiresIn: '1h' });
}

describe('TIE CLUB Upgrade — Batches, Approvals, Notifications, Exports & RBAC (Isolated)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('prevents trainers from approving student submissions or accessing unassigned batches (403)', async () => {
    const trainerToken = makeToken(2, 'TRAINER', 'arun@tieclub.test');

    vi.spyOn(db, 'query').mockImplementation(async (sql) => {
      if (sql.includes('FROM users WHERE id')) {
        return { rowCount: 1, rows: [{ id: 2, email: 'arun@tieclub.test', role: 'TRAINER', account_status: 'ACTIVE' }] };
      }
      if (sql.includes('SELECT id, status FROM trainers WHERE user_id')) {
        return { rowCount: 1, rows: [{ id: 10, status: 'ACTIVE' }] };
      }
      // Trainer does NOT own batch 999
      if (sql.includes('FROM trainer_batch_assignments tba') && sql.includes('tba.batch_id = $2')) {
        return { rowCount: 0, rows: [] };
      }
      return { rowCount: 0, rows: [] };
    });

    const approveAttempt = await request(app)
      .post('/api/admin/pending-students/1/approve')
      .set('Authorization', `Bearer ${trainerToken}`);
    expect(approveAttempt.status).toBe(403);

    const unassignedBatch = await request(app)
      .get('/api/trainer/batches/999')
      .set('Authorization', `Bearer ${trainerToken}`);
    expect(unassignedBatch.status).toBe(403);

    const unassignedExport = await request(app)
      .get('/api/trainer/batches/999/export/xlsx')
      .set('Authorization', `Bearer ${trainerToken}`);
    expect(unassignedExport.status).toBe(403);
  });

  it('assigns trainer to batch, appends history, and creates trainer notification', async () => {
    const adminToken = makeToken(1, 'ADMIN', 'admin@tieclub.test');
    const historyInserts = [];
    const notifInserts = [];

    vi.spyOn(db, 'query').mockImplementation(async (sql, params = []) => {
      if (sql.includes('FROM users WHERE id')) {
        return { rowCount: 1, rows: [{ id: 1, email: 'admin@tieclub.test', role: 'ADMIN', account_status: 'ACTIVE' }] };
      }
      if (sql.includes('FROM admins WHERE user_id')) {
        return { rowCount: 1, rows: [{ id: 1 }] };
      }
      if (sql.includes('SELECT id FROM notifications')) {
        return { rowCount: 0, rows: [] };
      }
      if (sql.startsWith('INSERT INTO notifications')) {
        notifInserts.push(params);
        return { rowCount: 1, rows: [{ id: 1 }] };
      }
      return { rowCount: 0, rows: [] };
    });

    vi.spyOn(db, 'withTransaction').mockImplementation(async (cb) => {
      const client = {
        query: vi.fn(async (sql, params = []) => {
          if (sql.includes('FROM trainers WHERE id')) {
            return { rowCount: 1, rows: [{ id: 10, user_id: 2, full_name: 'Arun Kumar', status: 'ACTIVE' }] };
          }
          if (sql.includes('FROM training_batches tb')) {
            return {
              rowCount: 1,
              rows: [{
                id: 5,
                batch_name: 'CSE-A Comm 2026',
                college_name: 'Dhaanish Chennai College of Engineering',
                department_name: 'CSE',
                academic_year_label: '2026-2027',
                section_label: 'A',
              }],
            };
          }
          if (sql.includes('FROM trainer_batch_assignments WHERE batch_id')) {
            return { rowCount: 0, rows: [] };
          }
          if (sql.startsWith('INSERT INTO trainer_batch_assignments')) {
            return { rowCount: 1, rows: [{ id: 44, batch_id: 5, trainer_id: 10, assigned_at: new Date().toISOString() }] };
          }
          if (sql.startsWith('INSERT INTO trainer_assignment_history')) {
            historyInserts.push(params);
            return { rowCount: 1, rows: [{ id: 1 }] };
          }
          return { rowCount: 0, rows: [] };
        }),
      };
      return cb(client);
    });

    const res = await request(app)
      .post('/api/admin/batch-assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ trainerId: 10, batchId: 5, adminMessage: 'Please start Monday.' });

    expect(res.status).toBe(201);
    expect(historyInserts).toHaveLength(1);
    expect(notifInserts).toHaveLength(1);
    expect(notifInserts[0][0]).toBe(2); // trainer user_id
    expect(notifInserts[0][4]).toBe('BATCH_ASSIGNED');
  });

  it('validates pending student submission -> admin approval transaction without duplicates', async () => {
    const adminToken = makeToken(1, 'ADMIN', 'admin@tieclub.test');
    let createdStudent = false;

    vi.spyOn(db, 'query').mockImplementation(async (sql) => {
      if (sql.includes('FROM users WHERE id')) {
        return { rowCount: 1, rows: [{ id: 1, email: 'admin@tieclub.test', role: 'ADMIN', account_status: 'ACTIVE' }] };
      }
      if (sql.includes('FROM admins WHERE user_id')) {
        return { rowCount: 1, rows: [{ id: 1 }] };
      }
      return { rowCount: 0, rows: [] };
    });

    vi.spyOn(db, 'withTransaction').mockImplementation(async (cb) => {
      const client = {
        query: vi.fn(async (sql) => {
          if (sql.includes('FROM pending_student_submissions pss') && sql.includes('FOR UPDATE')) {
            return {
              rowCount: 1,
              rows: [{
                id: 77,
                submitted_by_trainer_id: 10,
                trainer_user_id: 2,
                batch_id: 5,
                batch_name: 'CSE-A Comm 2026',
                college_id: 1,
                college_name: 'Dhaanish Chennai College of Engineering',
                department_id: 1,
                academic_year_id: 1,
                section_id: 1,
                full_name: 'Approved Candidate',
                register_number: 'REG901',
                email: 'candidate@college.edu',
                phone: '9876543210',
                status: 'PENDING_APPROVAL',
              }],
            };
          }
          if (sql.includes('FROM students s') || sql.includes('FROM users u')) {
            return { rowCount: 0, rows: [] };
          }
          if (sql.startsWith('INSERT INTO users')) {
            return { rowCount: 1, rows: [{ id: 201 }] };
          }
          if (sql.startsWith('INSERT INTO students')) {
            createdStudent = true;
            return { rowCount: 1, rows: [{ id: 301 }] };
          }
          if (sql.startsWith('UPDATE pending_student_submissions')) {
            return { rowCount: 1, rows: [{ id: 77, status: 'APPROVED', approved_student_id: 301 }] };
          }
          return { rowCount: 0, rows: [] };
        }),
      };
      return cb(client);
    });

    const res = await request(app)
      .post('/api/admin/pending-students/77/approve')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(createdStudent).toBe(true);
    expect(res.body.data.status).toBe('APPROVED');
  });

  it('generates valid PDF and multi-sheet .xlsx exports without exposing sensitive fields', async () => {
    const sampleStudent = {
      id: 1,
      student_code: 'TIE001',
      full_name: 'Test Student',
      email: 'student@college.edu',
      phone: '9876543210',
      college_name: 'Dhaanish Chennai College of Engineering',
      department_name: 'CSE',
      academic_year_label: '2026-2027',
      section_label: 'A',
      batch_name: 'CSE-A Comm 2026',
      trainer_name: 'Arun Kumar',
      account_status: 'ACTIVE',
      password_hash: 'SHOULD_NEVER_APPEAR_HASH',
    };

    const pdfBuf = await buildStudentPdf(sampleStudent, [
      { assessment_title: 'Communication Test', marks_obtained: 85, total_marks: 100, percentage: 85 },
    ]);
    expect(pdfBuf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(pdfBuf.toString('utf8')).not.toContain('SHOULD_NEVER_APPEAR_HASH');

    const xlsxStudents = await buildStudentsWorkbook([sampleStudent]);
    const wb1 = new ExcelJS.Workbook();
    await wb1.xlsx.load(xlsxStudents);
    expect(wb1.worksheets).toHaveLength(1);
    expect(wb1.worksheets[0].rowCount).toBe(2);

    const xlsxTrainers = await buildTrainersWorkbook({
      trainers: [{ id: 1, full_name: 'Arun Kumar', email: 'arun@tieclub.test', designation: 'Trainer', expertise: 'Comm', experience_years: 8, batch_count: 2, student_count: 40, status: 'ACTIVE' }],
      assignments: [{ id: 1, trainer_name: 'Arun Kumar', trainer_email: 'arun@tieclub.test', batch_name: 'Batch 1', batch_code: 'B1', college_name: 'DCCE', department_name: 'CSE', academic_year_label: '2026-2027', section_label: 'A', student_count: 20, status: 'ACTIVE' }],
    });
    const wb2 = new ExcelJS.Workbook();
    await wb2.xlsx.load(xlsxTrainers);
    expect(wb2.worksheets.map((w) => w.name)).toEqual(['Trainers', 'Batch Assignments']);

    const xlsxEvents = await buildEventRegistrationsWorkbook([
      { registration_reference: 'THK-2027-001', full_name: 'Participant 1', email: 'p1@edu.in', phone: '9999999999', institution: 'MIT', city: 'Chennai', participant_type: 'Student', event_name: 'THE INDIAN THINKATHON', created_at: new Date(), status: 'CONFIRMED' },
    ]);
    const wb3 = new ExcelJS.Workbook();
    await wb3.xlsx.load(xlsxEvents);
    expect(wb3.worksheets[0].rowCount).toBe(2);
  });
});
