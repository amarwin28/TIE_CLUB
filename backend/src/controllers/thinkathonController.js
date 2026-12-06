const crypto = require('crypto');
const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');

function normalizePhone(phone) {
  return String(phone || '').replace(/[\s\-().]/g, '').trim();
}

function generateReference() {
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `THK-2027-${token}`;
}

async function getEventInfo(_req, res) {
  res.json({
    success: true,
    data: {
      presenter: 'TIE CLUB PRESENTS',
      title: 'THE INDIAN THINKATHON',
      tagline: 'The Power to Think. The Courage to Do.',
      description:
        "Bringing India's brightest minds together to challenge limits, push their potential and take on opportunities that go beyond the classroom.",
      eventDate: '15–20 February 2027',
      format: 'In-person & Virtual',
      venue: 'Chennai',
      prizePool: '₹175,000',
      categories: [
        'Open Mic – Stories That Move',
        'The Great Indian Debate',
        'The Leadership Arena',
        'Think Tank – The Real Pitch (Team of Two)',
        'The Team Presentation (Team of Two)',
      ],
    },
  });
}

async function registerParticipant(req, res, next) {
  try {
    const { fullName, institution, city, email, phone, participantType } = req.body;
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = normalizePhone(phone);

    const created = await db.withTransaction(async (client) => {
      const dupCheck = await client.query(
        `SELECT id, registration_reference
         FROM thinkathon_registrations
         WHERE LOWER(email) = $1 OR phone = $2
         LIMIT 1`,
        [normalizedEmail, normalizedPhone]
      );

      if (dupCheck.rowCount > 0) {
        throw new AppError(
          'A registration with this email address or phone number already exists.',
          409
        );
      }

      let reference = generateReference();
      // Ensure reference uniqueness
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const refCheck = await client.query(
          'SELECT 1 FROM thinkathon_registrations WHERE registration_reference = $1',
          [reference]
        );
        if (refCheck.rowCount === 0) break;
        reference = generateReference();
      }

      const inserted = await client.query(
        `INSERT INTO thinkathon_registrations (
           full_name, institution, city, email, phone, participant_type, registration_reference, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'CONFIRMED')
         RETURNING id, full_name, institution, city, email, phone, participant_type, registration_reference, status, created_at`,
        [
          fullName.trim(),
          institution.trim(),
          city.trim(),
          normalizedEmail,
          normalizedPhone,
          participantType,
          reference,
        ]
      );

      return inserted.rows[0];
    });

    res.status(201).json({
      success: true,
      message: 'Registration confirmed for THE INDIAN THINKATHON.',
      data: {
        eventName: 'THE INDIAN THINKATHON',
        participantName: created.full_name,
        institution: created.institution,
        city: created.city,
        participantType: created.participant_type,
        registrationReference: created.registration_reference,
        status: created.status,
        registeredAt: created.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
}

/* ---------- Admin Endpoints (Protected) ---------- */

async function getAdminOverview(_req, res, next) {
  try {
    const [totalsRes, byTypeRes, byStatusRes, topCitiesRes] = await Promise.all([
      db.query('SELECT COUNT(*)::int AS total FROM thinkathon_registrations'),
      db.query(
        `SELECT participant_type, COUNT(*)::int AS count
         FROM thinkathon_registrations
         GROUP BY participant_type
         ORDER BY count DESC`
      ),
      db.query(
        `SELECT status, COUNT(*)::int AS count
         FROM thinkathon_registrations
         GROUP BY status
         ORDER BY status ASC`
      ),
      db.query(
        `SELECT city, COUNT(*)::int AS count
         FROM thinkathon_registrations
         GROUP BY city
         ORDER BY count DESC, city ASC
         LIMIT 8`
      ),
    ]);

    res.json({
      success: true,
      data: {
        totalRegistrations: totalsRes.rows[0].total,
        byParticipantType: byTypeRes.rows,
        byStatus: byStatusRes.rows,
        topCities: topCitiesRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

function buildAdminFilterQuery({ search = '', city = '', participantType = '', status = '' }) {
  const conditions = [];
  const params = [];

  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    const idx = params.length;
    conditions.push(
      `(full_name ILIKE $${idx} OR email ILIKE $${idx} OR institution ILIKE $${idx} OR registration_reference ILIKE $${idx})`
    );
  }
  if (city.trim()) {
    params.push(city.trim());
    conditions.push(`LOWER(city) = LOWER($${params.length})`);
  }
  if (participantType.trim()) {
    params.push(participantType.trim());
    conditions.push(`participant_type = $${params.length}`);
  }
  if (status.trim()) {
    params.push(status.trim());
    conditions.push(`status = $${params.length}`);
  }

  return {
    whereClause: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

async function listAdminRegistrations(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = 10;
    const offset = (page - 1) * limit;

    const { whereClause, params } = buildAdminFilterQuery(req.query);

    const [countRes, rowsRes, citiesRes] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS total FROM thinkathon_registrations ${whereClause}`, params),
      db.query(
        `SELECT id, full_name, institution, city, email, phone, participant_type,
                registration_reference, status, created_at, updated_at
         FROM thinkathon_registrations
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      db.query('SELECT DISTINCT city FROM thinkathon_registrations ORDER BY city ASC'),
    ]);

    const total = countRes.rows[0].total;
    res.json({
      success: true,
      data: {
        items: rowsRes.rows,
        cities: citiesRes.rows.map((r) => r.city),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateRegistrationStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    if (!['CONFIRMED', 'APPROVED', 'REJECTED'].includes(status)) {
      throw new AppError('Invalid registration status.', 400);
    }

    const updated = await db.query(
      `UPDATE thinkathon_registrations
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );
    if (updated.rowCount === 0) {
      throw new AppError('Registration not found.', 404);
    }

    await logAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: `THINKATHON_REGISTRATION_${status}`,
      entityType: 'thinkathon_registration',
      entityId: id,
      details: { reference: updated.rows[0].registration_reference },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function exportRegistrationsCsv(req, res, next) {
  try {
    const { whereClause, params } = buildAdminFilterQuery(req.query);
    const result = await db.query(
      `SELECT registration_reference, full_name, institution, city, email, phone, participant_type, status, created_at
       FROM thinkathon_registrations
       ${whereClause}
       ORDER BY created_at DESC`,
      params
    );

    const headers = [
      'Registration Reference',
      'Full Name',
      'Institution',
      'City',
      'Email',
      'Phone',
      'Participant Type',
      'Status',
      'Registered At',
    ];

    const lines = [
      headers.join(','),
      ...result.rows.map((r) =>
        [
          r.registration_reference,
          r.full_name,
          r.institution,
          r.city,
          r.email,
          r.phone,
          r.participant_type,
          r.status,
          new Date(r.created_at).toISOString(),
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="thinkathon-registrations.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getEventInfo,
  registerParticipant,
  getAdminOverview,
  listAdminRegistrations,
  updateRegistrationStatus,
  exportRegistrationsCsv,
};
