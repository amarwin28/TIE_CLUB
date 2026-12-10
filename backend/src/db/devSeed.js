const bcrypt = require('bcryptjs');
const env = require('../config/env');
const db = require('../config/db');

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

function assertLocalDevelopmentEnvironment() {
  if (env.nodeEnv === 'production') {
    throw new Error('Refusing to run devSeed when NODE_ENV=production.');
  }

  let parsed;
  try {
    parsed = new URL(env.databaseUrl);
  } catch {
    throw new Error('Refusing to run devSeed: invalid DATABASE_URL.');
  }

  const host = (parsed.hostname || '').toLowerCase();
  if (!LOCAL_HOSTS.has(host) || host.includes('neon')) {
    throw new Error(
      `Refusing to run devSeed against non-local database host "${host}". Only localhost / 127.0.0.1 is permitted.`
    );
  }
}

/**
 * Development-only idempotent seed script.
 * - Refuses to run when NODE_ENV === 'production' or DATABASE_URL is non-local.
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

async function ensureCollege(client, { name, code, address, city, state, contactEmail, contactPhone }) {
  const existing = await client.query(
    'SELECT id, name, code FROM colleges WHERE code = $1 OR name = $2 LIMIT 1',
    [code, name]
  );
  if (existing.rowCount > 0) return existing.rows[0];

  const inserted = await client.query(
    `INSERT INTO colleges (name, code, address, city, state, contact_email, contact_phone, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE')
     RETURNING id, name, code`,
    [name, code, address, city, state, contactEmail, contactPhone]
  );
  return inserted.rows[0];
}

async function ensureDepartment(client, { collegeId, name, code }) {
  const existing = await client.query(
    'SELECT id, name, code FROM departments WHERE college_id = $1 AND (code = $2 OR name = $3) LIMIT 1',
    [collegeId, code, name]
  );
  if (existing.rowCount > 0) return existing.rows[0];

  const inserted = await client.query(
    `INSERT INTO departments (college_id, name, code, status)
     VALUES ($1, $2, $3, 'ACTIVE')
     RETURNING id, name, code`,
    [collegeId, name, code]
  );
  return inserted.rows[0];
}

async function ensureBatch(client, { batchName, batchCode, collegeId, departmentId, academicYearId, sectionId, createdBy }) {
  const existing = await client.query(
    'SELECT id, batch_name, batch_code FROM training_batches WHERE batch_code = $1 LIMIT 1',
    [batchCode]
  );
  if (existing.rowCount > 0) return existing.rows[0];

  const inserted = await client.query(
    `INSERT INTO training_batches (batch_name, batch_code, college_id, department_id, academic_year_id, section_id, status, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE', $7)
     RETURNING id, batch_name, batch_code`,
    [batchName, batchCode, collegeId, departmentId, academicYearId, sectionId, createdBy]
  );
  return inserted.rows[0];
}

async function devSeed() {
  assertLocalDevelopmentEnvironment();

  const summary = {
    colleges: [],
    academicYear: null,
    departments: [],
    sections: [],
    admin: null,
    trainers: [],
    batches: [],
    assignments: [],
    students: [],
    notificationsCreated: 0,
    thinkathonRegistrations: [],
  };

  await db.withTransaction(async (client) => {
    // 1. Colleges
    const dcce = await ensureCollege(client, {
      name: 'Dhaanish Chennai College of Engineering',
      code: 'DCCE001',
      address: 'Dhaanish Nagar, Vanchuvancherry, Padappai',
      city: 'Chennai',
      state: 'Tamil Nadu',
      contactEmail: 'info@dhaanishchennai.example',
      contactPhone: '+91 44 2715 6000',
    });
    const ait = await ensureCollege(client, {
      name: 'Apex Institute of Technology',
      code: 'AIT002',
      address: 'Avinashi Road, Peelamedu',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      contactEmail: 'info@apexinst.example',
      contactPhone: '+91 422 257 1000',
    });
    summary.colleges.push(dcce, ait);

    // 2. Academic Year: 2026–2027
    let yearRes = await client.query(
      'SELECT id, label, year_number FROM academic_years WHERE label = $1 LIMIT 1',
      ['2026–2027']
    );
    if (yearRes.rowCount === 0) {
      const usedYears = await client.query('SELECT year_number FROM academic_years');
      const usedSet = new Set(usedYears.rows.map((r) => r.year_number));
      const availableNum = [1, 2, 3, 4, 5, 6].find((n) => !usedSet.has(n));
      if (!availableNum) {
        throw new Error('No available year_number slot (1-6) in academic_years.');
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

    // 3. Departments
    const dcceCse = await ensureDepartment(client, {
      collegeId: dcce.id,
      name: 'Computer Science and Engineering',
      code: 'CSE',
    });
    const dcceIt = await ensureDepartment(client, {
      collegeId: dcce.id,
      name: 'Information Technology',
      code: 'IT',
    });
    const aitCse = await ensureDepartment(client, {
      collegeId: ait.id,
      name: 'Computer Science and Engineering',
      code: 'CSE',
    });
    summary.departments.push(dcceCse, dcceIt, aitCse);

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

    // 5. Admin Account
    const { user: adminUser } = await ensureUser(client, {
      email: 'admin@tieclub.test',
      password: 'Admin@123',
      role: 'ADMIN',
    });
    const existingAdmin = await client.query(
      'SELECT id FROM admins WHERE user_id = $1',
      [adminUser.id]
    );
    if (existingAdmin.rowCount === 0) {
      await client.query(
        `INSERT INTO admins (user_id, full_name, designation) VALUES ($1, $2, $3)`,
        [adminUser.id, 'TIE Club Administrator', 'Super Admin']
      );
    }
    summary.admin = { email: adminUser.email, role: 'ADMIN' };

    // 6. Trainer Accounts
    const trainerSpecs = [
      {
        email: 'arun@tieclub.test',
        password: 'Trainer@123',
        fullName: 'Arun Kumar',
        designation: 'Senior Communication Trainer',
        expertise: 'English Communication & Public Speaking',
        experienceYears: 8,
      },
      {
        email: 'priya@tieclub.test',
        password: 'Trainer@123',
        fullName: 'Priya Sharma',
        designation: 'Lead Soft Skills Trainer',
        expertise: 'Soft Skills & Personality Development',
        experienceYears: 7,
      },
    ];

    const trainersByEmail = {};
    for (const spec of trainerSpecs) {
      const { user: tUser } = await ensureUser(client, {
        email: spec.email,
        password: spec.password,
        role: 'TRAINER',
      });
      let trRes = await client.query(
        'SELECT id, user_id, full_name FROM trainers WHERE user_id = $1',
        [tUser.id]
      );
      if (trRes.rowCount === 0) {
        trRes = await client.query(
          `INSERT INTO trainers (user_id, full_name, designation, expertise, experience_years, status)
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
           RETURNING id, user_id, full_name`,
          [tUser.id, spec.fullName, spec.designation, spec.expertise, spec.experienceYears]
        );
      }
      trainersByEmail[spec.email] = trRes.rows[0];
      summary.trainers.push({ id: trRes.rows[0].id, email: tUser.email, fullName: trRes.rows[0].full_name });
    }

    // 7. Training Batches (3 batches, demonstrating multiple batches per trainer across colleges)
    const batch1 = await ensureBatch(client, {
      batchName: 'DCCE CSE-A Communication 2026',
      batchCode: 'DCCE-CSE-A-26',
      collegeId: dcce.id,
      departmentId: dcceCse.id,
      academicYearId: academicYear.id,
      sectionId: sectionMap.A.id,
      createdBy: adminUser.id,
    });
    const batch2 = await ensureBatch(client, {
      batchName: 'DCCE CSE-B Soft Skills 2026',
      batchCode: 'DCCE-CSE-B-26',
      collegeId: dcce.id,
      departmentId: dcceCse.id,
      academicYearId: academicYear.id,
      sectionId: sectionMap.B.id,
      createdBy: adminUser.id,
    });
    const batch3 = await ensureBatch(client, {
      batchName: 'AIT CSE-A Communication 2026',
      batchCode: 'AIT-CSE-A-26',
      collegeId: ait.id,
      departmentId: aitCse.id,
      academicYearId: academicYear.id,
      sectionId: sectionMap.A.id,
      createdBy: adminUser.id,
    });
    summary.batches.push(batch1, batch2, batch3);

    // 8. Trainer-Batch Assignments + Append-Only History + Notifications + Legacy Section Mapping
    const arun = trainersByEmail['arun@tieclub.test'];
    const priya = trainersByEmail['priya@tieclub.test'];

    const batchAssignSpecs = [
      { batch: batch1, trainer: arun, college: dcce, dept: dcceCse, section: sectionMap.A },
      { batch: batch2, trainer: priya, college: dcce, dept: dcceCse, section: sectionMap.B },
      { batch: batch3, trainer: arun, college: ait, dept: aitCse, section: sectionMap.A },
    ];

    for (const spec of batchAssignSpecs) {
      // Keep legacy trainer_assignments compatible for student login
      await client.query(
        `INSERT INTO trainer_assignments (college_id, academic_year_id, department_id, section_id, trainer_id, assigned_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (college_id, academic_year_id, department_id, section_id) DO NOTHING`,
        [spec.college.id, academicYear.id, spec.dept.id, spec.section.id, spec.trainer.id, adminUser.id]
      );

      const existingTba = await client.query(
        `SELECT id FROM trainer_batch_assignments WHERE batch_id = $1 AND trainer_id = $2 AND status = 'ACTIVE'`,
        [spec.batch.id, spec.trainer.id]
      );

      if (existingTba.rowCount === 0) {
        const insTba = await client.query(
          `INSERT INTO trainer_batch_assignments (batch_id, trainer_id, status, admin_message, assigned_by)
           VALUES ($1, $2, 'ACTIVE', $3, $4)
           RETURNING id, assigned_at`,
          [spec.batch.id, spec.trainer.id, 'Local development batch assignment', adminUser.id]
        );
        await client.query(
          `INSERT INTO trainer_assignment_history (assignment_id, batch_id, trainer_id, action, admin_message, acted_by)
           VALUES ($1, $2, $3, 'ASSIGNED', $4, $5)`,
          [insTba.rows[0].id, spec.batch.id, spec.trainer.id, 'Local development batch assignment', adminUser.id]
        );

        const existingNotif = await client.query(
          `SELECT id FROM notifications WHERE user_id = $1 AND type = 'BATCH_ASSIGNED' AND reference_id = $2 LIMIT 1`,
          [spec.trainer.user_id, spec.batch.id]
        );
        if (existingNotif.rowCount === 0) {
          await client.query(
            `INSERT INTO notifications (user_id, target_role, title, message, type, reference_type, reference_id, metadata)
             VALUES ($1, 'TRAINER', $2, $3, 'BATCH_ASSIGNED', 'training_batch', $4, $5::jsonb)`,
            [
              spec.trainer.user_id,
              `New Batch Assigned: ${spec.batch.batch_name}`,
              `Assigned to ${spec.batch.batch_name} (${spec.college.name} • ${spec.dept.code} • Sec ${spec.section.label}).`,
              spec.batch.id,
              JSON.stringify({
                batchId: spec.batch.id,
                batchName: spec.batch.batch_name,
                collegeName: spec.college.name,
                department: spec.dept.name,
                academicYear: academicYear.label,
                section: spec.section.label,
                assignmentDate: insTba.rows[0].assigned_at,
              }),
            ]
          );
          summary.notificationsCreated += 1;
        }
      }
      summary.assignments.push({ batch: spec.batch.batch_code, trainer: spec.trainer.full_name });
    }

    // 9. Students & Batch Memberships
    const studentSpecs = [
      { code: 'TIE001', name: 'Student 01', email: 'student01@tieclub.test', college: dcce, dept: dcceCse, section: sectionMap.A, batch: batch1 },
      { code: 'TIE002', name: 'Student 02', email: 'student02@tieclub.test', college: dcce, dept: dcceCse, section: sectionMap.A, batch: batch1 },
      { code: 'TIE003', name: 'Student 03', email: 'student03@tieclub.test', college: dcce, dept: dcceCse, section: sectionMap.A, batch: batch1 },
      { code: 'TIE004', name: 'Student 04', email: 'student04@tieclub.test', college: dcce, dept: dcceCse, section: sectionMap.B, batch: batch2 },
      { code: 'TIE005', name: 'Student 05', email: 'student05@tieclub.test', college: dcce, dept: dcceCse, section: sectionMap.B, batch: batch2 },
      { code: 'TIE006', name: 'Student 06', email: 'student06@tieclub.test', college: ait, dept: aitCse, section: sectionMap.A, batch: batch3 },
    ];

    for (const st of studentSpecs) {
      const { user: sUser } = await ensureUser(client, {
        email: st.email,
        password: 'Student@123',
        role: 'STUDENT',
      });
      let stRes = await client.query(
        'SELECT id, student_code, full_name FROM students WHERE user_id = $1 OR student_code = $2 LIMIT 1',
        [sUser.id, st.code]
      );
      if (stRes.rowCount === 0) {
        stRes = await client.query(
          `INSERT INTO students (
             user_id, student_code, full_name, college_id, academic_year_id,
             department_id, section_id, registration_status, account_status
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'APPROVED', 'ACTIVE')
           RETURNING id, student_code, full_name`,
          [sUser.id, st.code, st.name, st.college.id, academicYear.id, st.dept.id, st.section.id]
        );
      }
      const studentRow = stRes.rows[0];
      await client.query(
        `INSERT INTO student_batch_memberships (student_id, batch_id, status)
         VALUES ($1, $2, 'ACTIVE')
         ON CONFLICT (student_id, batch_id) DO NOTHING`,
        [studentRow.id, st.batch.id]
      );
      summary.students.push({
        code: studentRow.student_code,
        email: sUser.email,
        batch: st.batch.batch_code,
      });
    }

    // 10. National Event & Sample Fictional Thinkathon Registrations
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

    const sampleRegs = [
      ['Dev Participant One', 'Dhaanish Chennai College of Engineering', 'Chennai', 'dev.one@tieclub.test', '9000000001', 'Student', 'THK-2027-DEV001'],
      ['Dev Participant Two', 'Apex Institute of Technology', 'Coimbatore', 'dev.two@tieclub.test', '9000000002', 'Faculty', 'THK-2027-DEV002'],
    ];
    for (const [name, inst, city, email, phone, type, ref] of sampleRegs) {
      const ex = await client.query(
        'SELECT id FROM thinkathon_registrations WHERE LOWER(email) = $1 LIMIT 1',
        [email]
      );
      if (ex.rowCount === 0) {
        await client.query(
          `INSERT INTO thinkathon_registrations (full_name, institution, city, email, phone, participant_type, registration_reference, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'CONFIRMED')`,
          [name, inst, city, email, phone, type, ref]
        );
      }
      summary.thinkathonRegistrations.push(ref);
    }
  });

  return summary;
}

if (require.main === module) {
  devSeed()
    .then((summary) => {
      console.log('Local development seed completed safely:', JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('Development seed blocked/failed:', err.message);
      process.exit(1);
    });
}

module.exports = { devSeed, assertLocalDevelopmentEnvironment };
