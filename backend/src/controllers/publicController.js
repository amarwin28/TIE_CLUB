const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

async function getHomepageData(req, res, next) {
  try {
    const [eventsRes, trainersRes, collegesRes] = await Promise.all([
      db.query(
        `SELECT e.id, e.title, e.category, e.event_date, e.venue, e.description, e.registration_info,
                c.name AS college_name,
                ep.title AS poster_title, ep.subtitle AS poster_subtitle, ep.image_url AS poster_image_url
         FROM events e
         LEFT JOIN colleges c ON c.id = e.college_id
         LEFT JOIN LATERAL (
           SELECT title, subtitle, image_url
           FROM event_posters
           WHERE event_id = e.id AND status = 'ACTIVE'
           ORDER BY id DESC
           LIMIT 1
         ) ep ON TRUE
         WHERE e.status = 'PUBLISHED'
         ORDER BY e.created_at DESC
         LIMIT 6`
      ),
      db.query(
        `SELECT id, full_name, designation, expertise, experience_years, photo_url
         FROM trainers
         WHERE status = 'ACTIVE'
         ORDER BY id ASC
         LIMIT 8`
      ),
      db.query(
        `SELECT id, name, code, city, state
         FROM colleges
         WHERE status = 'ACTIVE'
         ORDER BY id ASC`
      ),
    ]);

    res.json({
      success: true,
      data: {
        events: eventsRes.rows,
        trainers: trainersRes.rows,
        colleges: collegesRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getAcademicOptions(req, res, next) {
  try {
    const { collegeId } = req.query;

    const [collegesRes, yearsRes, deptsRes, sectionsRes] = await Promise.all([
      db.query(
        `SELECT id, name, code, city, state
         FROM colleges
         WHERE status = 'ACTIVE'
         ORDER BY id ASC`
      ),
      db.query(
        `SELECT id, label, year_number
         FROM academic_years
         WHERE status = 'ACTIVE'
         ORDER BY year_number ASC`
      ),
      collegeId
        ? db.query(
            `SELECT id, college_id, name, code
             FROM departments
             WHERE status = 'ACTIVE' AND college_id = $1
             ORDER BY name ASC`,
            [Number(collegeId)]
          )
        : db.query(
            `SELECT id, college_id, name, code
             FROM departments
             WHERE status = 'ACTIVE'
             ORDER BY name ASC`
          ),
      db.query(
        `SELECT id, label
         FROM sections
         WHERE status = 'ACTIVE'
         ORDER BY label ASC`
      ),
    ]);

    res.json({
      success: true,
      data: {
        colleges: collegesRes.rows,
        academicYears: yearsRes.rows,
        departments: deptsRes.rows,
        sections: sectionsRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function submitContactInquiry(req, res, next) {
  try {
    const { fullName, email, message } = req.body;
    if (!fullName || !email || !message) {
      throw new AppError('Full name, email, and message are required.', 400);
    }

    const inserted = await db.query(
      `INSERT INTO contact_inquiries (full_name, email, message)
       VALUES ($1, $2, $3)
       RETURNING id, created_at`,
      [fullName.trim(), email.trim().toLowerCase(), message.trim()]
    );

    res.status(201).json({
      success: true,
      message: 'Your inquiry has been received. Our coordination team will respond shortly.',
      data: inserted.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getHomepageData,
  getAcademicOptions,
  submitContactInquiry,
};
