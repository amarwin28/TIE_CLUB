const bcrypt = require('bcryptjs');
const env = require('../config/env');
const db = require('../config/db');

/**
 * Development-only idempotent seed script.
 * - Refuses to run when NODE_ENV === 'production'.
 * - Uses bcryptjs (same hashing method as authController.js).
 * - Never deletes or overwrites existing user/college records.
 */
async function ensureUser(client, { email, password, role }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await client.query(
    'SELECT id, email, role, account_status FROM users WHERE LOWER(email) = $1',
    [normalizedEmail]
  );
  if (existing.rowCount > 0) {
    return { user: existing.rows[0], created: false };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const inserted = await client.query(
    `INSERT INTO users (email, password_hash, role, account_status)
     VALUES ($1, $2, $3, 'ACTIVE')
     RETURNING id, email, role, account_status`,
    [normalizedEmail, passwordHash, role]
  );
  return { user: inserted.rows[0], created: true };
}

async function devSeed() {
  if (env.nodeEnv === 'production') {
    throw new Error('Refusing to run devSeed in production environment.');
  }

  const summary = {
    college: null,
    academicYear: null,
    department: null,
    sections: [],
    admin: null,
    trainers: [],
    assignments: [],
    students: [],
  };

  await db.withTransaction(async (client) => {
    // 1. College: Dhaanish Chennai College of Engineering (DCCE001)
    // Look up by code or name first so existing college data is never overwritten.
    let collegeRes = await client.query(
      'SELECT id, name, code FROM colleges WHERE code = $1 OR name = $2 LIMIT 1',
      ['DCCE001', 'Dhaanish Chennai College of Engineering']
    );
    if (collegeRes.rowCount === 0) {
      collegeRes = await client.query(
        `INSERT INTO colleges (name, code, address, city, state, contact_email, contact_phone, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE')
         RETURNING id, name, code`,
        [
          'Dhaanish Chennai College of Engineering',
          'DCCE001',
          'Dhaanish Nagar, Vanchuvancherry, Padappai',
          'Chennai',
          'Tamil Nadu',
          'info@dhaanishchennai.edu',
          '+91 44 2715 6000',
        ]
      );
    }
    const college = collegeRes.rows[0];
    summary.college = college;

    // 2. Academic Year: 2026–2027 (schema requires unique year_number BETWEEN 1 AND 6)
    let yearRes = await client.query(
      'SELECT id, label, year_number FROM academic_years WHERE label = $1 LIMIT 1',
      ['2026–2027']
    );
    if (yearRes.rowCount === 0) {
      const usedYears = await client.query('SELECT year_number FROM academic_years');
      const usedSet = new Set(usedYears.rows.map((r) => r.year_number));
      const availableNum = [1, 2, 3, 4, 5, 6].find((n) => !usedSet.has(n));
      if (!availableNum) {
        throw new Error('No available year_number slot (1-6) in academic_years for 2026–2027.');
      }
      yearRes = await client.query(
        `INSERT INTO academic_years (label, year_number, status)
         VALUES ($1, $2, 'ACTIVE')
         RETURNING id, label, year_number`,
        ['2026–2027', availableNum]
      );
    }
    const academicYear = yearRes.rows[0];
    summary.academicYear = academicYear;

    // 3. Department: Computer Science and Engineering (CSE)
    let deptRes = await client.query(
      'SELECT id, name, code FROM departments WHERE college_id = $1 AND (code = $2 OR name = $3) LIMIT 1',
      [college.id, 'CSE', 'Computer Science and Engineering']
    );
    if (deptRes.rowCount === 0) {
      deptRes = await client.query(
        `INSERT INTO departments (college_id, name, code, status)
         VALUES ($1, $2, $3, 'ACTIVE')
         RETURNING id, name, code`,
        [college.id, 'Computer Science and Engineering', 'CSE']
      );
    }
    const department = deptRes.rows[0];
    summary.department = department;

    // 4. Sections: A and B
    const sectionMap = {};
    for (const label of ['A', 'B']) {
      let secRes = await client.query(
        'SELECT id, label FROM sections WHERE label = $1 LIMIT 1',
        [label]
      );
      if (secRes.rowCount === 0) {
        secRes = await client.query(
          `INSERT INTO sections (label, status) VALUES ($1, 'ACTIVE') RETURNING id, label`,
          [label]
        );
      }
      sectionMap[label] = secRes.rows[0];
      summary.sections.push(secRes.rows[0]);
    }

    // 5. Admin: TIE Club Administrator (admin@tieclub.test)
    const { user: adminUser } = await ensureUser(client, {
      email: 'admin@tieclub.test',
      password: 'Admin@123',
      role: 'ADMIN',
    });
    const existingAdmin = await client.query(
      'SELECT id, full_name FROM admins WHERE user_id = $1',
      [adminUser.id]
    );
    if (existingAdmin.rowCount === 0) {
      await client.query(
        `INSERT INTO admins (user_id, full_name, designation)
         VALUES ($1, $2, $3)`,
        [adminUser.id, 'TIE Club Administrator', 'Super Admin']
      );
    }
    summary.admin = { email: adminUser.email, role: 'ADMIN', fullName: 'TIE Club Administrator' };

    // 6. Trainers: Arun Kumar (arun@tieclub.test) & Priya Sharma (priya@tieclub.test)
    const trainerSpecs = [
      {
        email: 'arun@tieclub.test',
        password: 'Trainer@123',
        fullName: 'Arun Kumar',
        designation: 'Senior Communication Trainer',
        expertise: 'English Communication & Public Speaking',
        experienceYears: 8,
        sectionLabel: 'A',
      },
      {
        email: 'priya@tieclub.test',
        password: 'Trainer@123',
        fullName: 'Priya Sharma',
        designation: 'Lead Soft Skills Trainer',
        expertise: 'Soft Skills & Personality Development',
        experienceYears: 7,
        sectionLabel: 'B',
      },
    ];

    const trainerBySection = {};
    for (const spec of trainerSpecs) {
      const { user: tUser } = await ensureUser(client, {
        email: spec.email,
        password: spec.password,
        role: 'TRAINER',
      });
      let trRes = await client.query(
        'SELECT id, full_name FROM trainers WHERE user_id = $1',
        [tUser.id]
      );
      if (trRes.rowCount === 0) {
        trRes = await client.query(
          `INSERT INTO trainers (user_id, full_name, designation, expertise, experience_years, status)
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
           RETURNING id, full_name`,
          [tUser.id, spec.fullName, spec.designation, spec.expertise, spec.experienceYears]
        );
      }
      const trainer = trRes.rows[0];
      trainerBySection[spec.sectionLabel] = trainer;
      summary.trainers.push({ id: trainer.id, email: tUser.email, fullName: trainer.full_name, section: spec.sectionLabel });

      // 7. Trainer Assignment: College -> Academic Year -> Department -> Section -> Trainer
      const sec = sectionMap[spec.sectionLabel];
      const existingAssign = await client.query(
        `SELECT id, trainer_id FROM trainer_assignments
         WHERE college_id = $1 AND academic_year_id = $2 AND department_id = $3 AND section_id = $4`,
        [college.id, academicYear.id, department.id, sec.id]
      );
      if (existingAssign.rowCount === 0) {
        const aRes = await client.query(
          `INSERT INTO trainer_assignments (college_id, academic_year_id, department_id, section_id, trainer_id, status, assigned_by)
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE', $6)
           RETURNING id`,
          [college.id, academicYear.id, department.id, sec.id, trainer.id, adminUser.id]
        );
        summary.assignments.push({ id: aRes.rows[0].id, section: spec.sectionLabel, trainer: trainer.full_name });
      } else {
        summary.assignments.push({ id: existingAssign.rows[0].id, section: spec.sectionLabel, trainerId: existingAssign.rows[0].trainer_id, existing: true });
      }
    }

    // 8. Five Students (TIE001 - TIE005)
    const studentSpecs = [
      { code: 'TIE001', name: 'Student 01', email: 'student01@tieclub.test', section: 'A' },
      { code: 'TIE002', name: 'Student 02', email: 'student02@tieclub.test', section: 'A' },
      { code: 'TIE003', name: 'Student 03', email: 'student03@tieclub.test', section: 'A' },
      { code: 'TIE004', name: 'Student 04', email: 'student04@tieclub.test', section: 'B' },
      { code: 'TIE005', name: 'Student 05', email: 'student05@tieclub.test', section: 'B' },
    ];

    for (const st of studentSpecs) {
      const { user: sUser } = await ensureUser(client, {
        email: st.email,
        password: 'Student@123',
        role: 'STUDENT',
      });
      const existingStudent = await client.query(
        'SELECT id, student_code, full_name FROM students WHERE user_id = $1 OR student_code = $2 LIMIT 1',
        [sUser.id, st.code]
      );
      if (existingStudent.rowCount === 0) {
        const sec = sectionMap[st.section];
        const insertedSt = await client.query(
          `INSERT INTO students (
             user_id, student_code, full_name, college_id, academic_year_id,
             department_id, section_id, registration_status, account_status
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'APPROVED', 'ACTIVE')
           RETURNING id, student_code, full_name`,
          [sUser.id, st.code, st.name, college.id, academicYear.id, department.id, sec.id]
        );
        summary.students.push({
          ...insertedSt.rows[0],
          email: sUser.email,
          section: st.section,
          expectedTrainer: trainerBySection[st.section].full_name,
        });
      } else {
        summary.students.push({
          ...existingStudent.rows[0],
          email: sUser.email,
          section: st.section,
          expectedTrainer: trainerBySection[st.section].full_name,
          existing: true,
        });
      }
    }

    // 9. National Event: THE INDIAN THINKATHON (college_id = NULL => visible to all colleges)
    const existingThinkathon = await client.query(
      "SELECT id FROM events WHERE title = 'THE INDIAN THINKATHON' LIMIT 1"
    );
    if (existingThinkathon.rowCount === 0) {
      await client.query(
        `INSERT INTO events (college_id, title, category, event_date, venue, description, registration_info, status, created_by)
         VALUES (NULL, $1, $2, $3, $4, $5, $6, 'PUBLISHED', $7)`,
        [
          'THE INDIAN THINKATHON',
          'National Competition',
          '15–20 February 2027',
          'Chennai',
          "The Power to Think. The Courage to Do. Bringing India's brightest minds together to challenge limits, push their potential and take on opportunities that go beyond the classroom.",
          'Format: In-person & Virtual • Prize Pool: ₹175,000',
          adminUser.id,
        ]
      );
    }
  });

  return summary;
}

if (require.main === module) {
  devSeed()
    .then((summary) => {
      console.log('Development seed completed safely:', JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('Development seed failed:', err.message);
      process.exit(1);
    });
}

module.exports = { devSeed };
