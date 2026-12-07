import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const db = require('../src/config/db');
const env = require('../src/config/env');
const app = require('../src/app');

const TEST_EMAIL = 'thinkathon.isolated@example.edu';
const TEST_PHONE = '9876543219';

function makeAdminToken() {
  return jwt.sign({ sub: 1, role: 'ADMIN', email: 'admin@tieclub.test' }, env.jwtSecret, {
    expiresIn: '1h',
  });
}

describe('THE INDIAN THINKATHON — Isolated API & Security Tests (No Neon Mutation)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /api/thinkathon/event returns official event details and 5 categories', async () => {
    const res = await request(app).get('/api/thinkathon/event');
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('THE INDIAN THINKATHON');
    expect(res.body.data.tagline).toBe('The Power to Think. The Courage to Do.');
    expect(res.body.data.eventDate).toBe('15–20 February 2027');
    expect(res.body.data.format).toBe('In-person & Virtual');
    expect(res.body.data.venue).toBe('Chennai');
    expect(res.body.data.prizePool).toBe('₹175,000');
    expect(res.body.data.categories).toHaveLength(5);
  });

  it('rejects invalid email, invalid phone, and missing required fields with 400', async () => {
    const badEmail = await request(app).post('/api/thinkathon/register').send({
      fullName: 'QA Participant',
      institution: 'National Institute of Tech',
      city: 'Chennai',
      email: 'bad-email',
      phone: '9876543219',
      participantType: 'Student',
    });
    expect(badEmail.status).toBe(400);

    const badPhone = await request(app).post('/api/thinkathon/register').send({
      fullName: 'QA Participant',
      institution: 'National Institute of Tech',
      city: 'Chennai',
      email: 'valid@example.edu',
      phone: '123',
      participantType: 'Student',
    });
    expect(badPhone.status).toBe(400);

    const missing = await request(app).post('/api/thinkathon/register').send({
      fullName: 'QA Participant',
    });
    expect(missing.status).toBe(400);
  });

  it('registers participant via transaction, generates reference, and rejects duplicates with 409', async () => {
    let insertedRow = null;
    const mockClient = {
      query: vi.fn(async (sql, params = []) => {
        if (sql.includes('FROM thinkathon_registrations') && sql.includes('LOWER(email)')) {
          return insertedRow ? { rowCount: 1, rows: [insertedRow] } : { rowCount: 0, rows: [] };
        }
        if (sql.includes('SELECT 1 FROM thinkathon_registrations')) {
          return { rowCount: 0, rows: [] };
        }
        if (sql.startsWith('INSERT INTO thinkathon_registrations')) {
          insertedRow = {
            id: 99,
            full_name: params[0],
            institution: params[1],
            city: params[2],
            email: params[3],
            phone: params[4],
            participant_type: params[5],
            registration_reference: params[6],
            status: 'CONFIRMED',
            created_at: new Date().toISOString(),
          };
          return { rowCount: 1, rows: [insertedRow] };
        }
        return { rowCount: 0, rows: [] };
      }),
    };

    vi.spyOn(db, 'withTransaction').mockImplementation(async (cb) => cb(mockClient));

    const ok = await request(app).post('/api/thinkathon/register').send({
      fullName: 'QA Participant',
      institution: 'Madras Institute of Technology',
      city: 'Chennai',
      email: TEST_EMAIL,
      phone: TEST_PHONE,
      participantType: 'Student',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.data.registrationReference).toMatch(/^THK-2027-[A-F0-9]{6}$/);
    expect(ok.body.data.status).toBe('CONFIRMED');

    const dup = await request(app).post('/api/thinkathon/register').send({
      fullName: 'QA Participant',
      institution: 'Madras Institute of Technology',
      city: 'Chennai',
      email: TEST_EMAIL,
      phone: TEST_PHONE,
      participantType: 'Student',
    });
    expect(dup.status).toBe(409);
  });

  it('rejects unauthenticated access to admin Thinkathon endpoints with 401', async () => {
    const res = await request(app).get('/api/admin/thinkathon/registrations');
    expect(res.status).toBe(401);
  });

  it('allows authenticated ADMIN to view, filter, approve, and export CSV', async () => {
    const token = makeAdminToken();
    vi.spyOn(db, 'query').mockImplementation(async (sql) => {
      if (sql.includes('FROM users WHERE id')) {
        return { rowCount: 1, rows: [{ id: 1, email: 'admin@tieclub.test', role: 'ADMIN', account_status: 'ACTIVE' }] };
      }
      if (sql.includes('FROM admins WHERE user_id')) {
        return { rowCount: 1, rows: [{ id: 1 }] };
      }
      if (sql.includes('SELECT COUNT(*)::int AS total FROM thinkathon_registrations')) {
        return { rowCount: 1, rows: [{ total: 1 }] };
      }
      if (sql.includes('GROUP BY participant_type')) {
        return { rowCount: 1, rows: [{ participant_type: 'Student', count: 1 }] };
      }
      if (sql.includes('GROUP BY status')) {
        return { rowCount: 1, rows: [{ status: 'CONFIRMED', count: 1 }] };
      }
      if (sql.includes('GROUP BY city')) {
        return { rowCount: 1, rows: [{ city: 'Chennai', count: 1 }] };
      }
      if (sql.includes('SELECT DISTINCT city')) {
        return { rowCount: 1, rows: [{ city: 'Chennai' }] };
      }
      if (sql.includes('UPDATE thinkathon_registrations')) {
        return {
          rowCount: 1,
          rows: [{ id: 99, registration_reference: 'THK-2027-ABCDEF', status: 'APPROVED' }],
        };
      }
      if (sql.includes('FROM thinkathon_registrations')) {
        return {
          rowCount: 1,
          rows: [{
            id: 99,
            registration_reference: 'THK-2027-ABCDEF',
            full_name: 'QA Participant',
            institution: 'MIT',
            city: 'Chennai',
            email: TEST_EMAIL,
            phone: TEST_PHONE,
            participant_type: 'Student',
            status: 'CONFIRMED',
            created_at: new Date().toISOString(),
          }],
        };
      }
      return { rowCount: 0, rows: [] };
    });

    const overviewRes = await request(app)
      .get('/api/admin/thinkathon/overview')
      .set('Authorization', `Bearer ${token}`);
    expect(overviewRes.status).toBe(200);

    const approveRes = await request(app)
      .patch('/api/admin/thinkathon/registrations/99/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'APPROVED' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('APPROVED');

    const csvRes = await request(app)
      .get('/api/admin/thinkathon/registrations/export')
      .set('Authorization', `Bearer ${token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain(TEST_EMAIL);
  });
});
