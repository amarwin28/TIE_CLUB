import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';

const db = require('../src/config/db');
const app = require('../src/app');

const TEST_EMAIL = 'thinkathon.qa.test@example.edu';
const TEST_PHONE = '9876543219';

describe('THE INDIAN THINKATHON — Live PostgreSQL & API Integration Tests', () => {
  let createdId = null;
  let adminToken = null;

  afterAll(async () => {
    if (createdId) {
      await db.query('DELETE FROM thinkathon_registrations WHERE id = $1', [createdId]);
    } else {
      await db.query('DELETE FROM thinkathon_registrations WHERE LOWER(email) = $1', [TEST_EMAIL]);
    }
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
    expect(res.body.data.categories).toEqual([
      'Open Mic – Stories That Move',
      'The Great Indian Debate',
      'The Leadership Arena',
      'Think Tank – The Real Pitch (Team of Two)',
      'The Team Presentation (Team of Two)',
    ]);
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

  it('registers participant in PostgreSQL, generates reference, and prevents duplicate submission', async () => {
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

    const dbRow = await db.query(
      'SELECT id FROM thinkathon_registrations WHERE LOWER(email) = $1',
      [TEST_EMAIL]
    );
    expect(dbRow.rowCount).toBe(1);
    createdId = dbRow.rows[0].id;

    // Duplicate email/phone must return 409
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

  it('allows authenticated ADMIN to view, search, filter, approve, and export Thinkathon registrations', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'admin@tieclub.test',
      password: 'Admin@123',
    });
    expect(loginRes.status).toBe(200);
    adminToken = loginRes.body.data.token;

    const overviewRes = await request(app)
      .get('/api/admin/thinkathon/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.totalRegistrations).toBeGreaterThanOrEqual(1);

    const listRes = await request(app)
      .get(`/api/admin/thinkathon/registrations?search=${encodeURIComponent(TEST_EMAIL)}&city=Chennai&participantType=Student`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items.length).toBe(1);

    const approveRes = await request(app)
      .patch(`/api/admin/thinkathon/registrations/${createdId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('APPROVED');

    const csvRes = await request(app)
      .get(`/api/admin/thinkathon/registrations/export?search=${encodeURIComponent(TEST_EMAIL)}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain(TEST_EMAIL);
  });
});
