const bcrypt = require('bcryptjs');
const { withTransaction } = require('../config/db');

async function seed() {
  await withTransaction(async (client) => {
    // 1. Default College: Dhaanish Chennai College of Engineering
    const collegeRes = await client.query(
      `INSERT INTO colleges (name, code, address, city, state, contact_email, contact_phone, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE')
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [
        'Dhaanish Chennai College of Engineering',
        'DCCE',
        'Dhaanish Nagar, Vanchuvancherry, Padappai',
        'Chennai',
        'Tamil Nadu',
        'info@dhaanishchennai.edu',
        '+91 44 2715 6000',
      ]
    );
    const dcceId = collegeRes.rows[0].id;

    // 2. Academic Years
    const years = [
      ['1st Year', 1],
      ['2nd Year', 2],
      ['3rd Year', 3],
      ['4th Year', 4],
    ];
    const yearIds = {};
    for (const [label, num] of years) {
      const r = await client.query(
        `INSERT INTO academic_years (label, year_number)
         VALUES ($1, $2)
         ON CONFLICT (year_number) DO UPDATE SET label = EXCLUDED.label
         RETURNING id`,
        [label, num]
      );
      yearIds[num] = r.rows[0].id;
    }

    // 3. Departments for DCCE
    const depts = [
      ['Computer Science and Engineering', 'CSE'],
      ['Information Technology', 'IT'],
      ['Electronics and Communication Engineering', 'ECE'],
      ['Artificial Intelligence and Data Science', 'AIDS'],
      ['Mechanical Engineering', 'MECH'],
    ];
    const deptIds = {};
    for (const [name, code] of depts) {
      const r = await client.query(
        `INSERT INTO departments (college_id, name, code)
         VALUES ($1, $2, $3)
         ON CONFLICT (college_id, code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [dcceId, name, code]
      );
      deptIds[code] = r.rows[0].id;
    }

    // 4. Sections
    const sectionLabels = ['A', 'B', 'C'];
    const sectionIds = {};
    for (const label of sectionLabels) {
      const r = await client.query(
        `INSERT INTO sections (label)
         VALUES ($1)
         ON CONFLICT (label) DO UPDATE SET label = EXCLUDED.label
         RETURNING id`,
        [label]
      );
      sectionIds[label] = r.rows[0].id;
    }

    // 5. Default Super Admin
    const adminHash = await bcrypt.hash('Admin@123!', 10);
    const adminUser = await client.query(
      `INSERT INTO users (email, password_hash, role, account_status)
       VALUES ($1, $2, 'ADMIN', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
       RETURNING id`,
      ['contact@tieglobal.in', adminHash]
    );
    const adminUserId = adminUser.rows[0].id;

    await client.query(
      `INSERT INTO admins (user_id, full_name, designation, phone)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO NOTHING`,
      [adminUserId, 'TIE Club Super Admin', 'Super Admin', '+91 98400 00001']
    );

    // 6. Sample Trainers
    const trainerHash = await bcrypt.hash('Trainer@123!', 10);
    const trainersData = [
      {
        email: 'arun.trainer@tieclub.edu',
        name: 'Arun Kumar',
        designation: 'Senior Communication Trainer',
        expertise: 'English Communication & Public Speaking',
        exp: 9,
      },
      {
        email: 'priya.trainer@tieclub.edu',
        name: 'Priya Sharma',
        designation: 'Lead Soft Skills Mentor',
        expertise: 'Soft Skills & Workplace Etiquette',
        exp: 8,
      },
      {
        email: 'rahul.trainer@tieclub.edu',
        name: 'Rahul Mehta',
        designation: 'Verbal & Grammar Specialist',
        expertise: 'Grammar, Fluency & Aptitude Readiness',
        exp: 7,
      },
    ];

    const trainerIds = [];
    for (const t of trainersData) {
      const u = await client.query(
        `INSERT INTO users (email, password_hash, role, account_status)
         VALUES ($1, $2, 'TRAINER', 'ACTIVE')
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
         RETURNING id`,
        [t.email, trainerHash]
      );
      const tr = await client.query(
        `INSERT INTO trainers (user_id, full_name, designation, expertise, experience_years)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [u.rows[0].id, t.name, t.designation, t.expertise, t.exp]
      );
      trainerIds.push(tr.rows[0].id);
    }

    // 7. Trainer Assignments (College -> Academic Year -> Department -> Section -> Trainer)
    const assignmentPairs = [
      [dcceId, yearIds[2], deptIds.CSE, sectionIds.A, trainerIds[0]],
      [dcceId, yearIds[2], deptIds.CSE, sectionIds.B, trainerIds[1]],
      [dcceId, yearIds[3], deptIds.IT, sectionIds.A, trainerIds[2]],
    ];
    for (const [cid, yid, did, sid, tid] of assignmentPairs) {
      await client.query(
        `INSERT INTO trainer_assignments (college_id, academic_year_id, department_id, section_id, trainer_id, assigned_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (college_id, academic_year_id, department_id, section_id)
         DO UPDATE SET trainer_id = EXCLUDED.trainer_id`,
        [cid, yid, did, sid, tid, adminUserId]
      );
    }

    // 8. Sample Students (12 students so 10-per-page pagination is testable)
    const studentHash = await bcrypt.hash('Student@123!', 10);
    const sampleStudents = [
      ['TIE001', 'Arun Kumar S', 'arun.student@tieclub.edu', 2, 'CSE', 'A'],
      ['TIE002', 'Divya Lakshmi R', 'divya.student@tieclub.edu', 2, 'CSE', 'A'],
      ['TIE003', 'Karthik Raja M', 'karthik.student@tieclub.edu', 2, 'CSE', 'A'],
      ['TIE004', 'Sneha Krishnan', 'sneha.student@tieclub.edu', 2, 'CSE', 'A'],
      ['TIE005', 'Vikram Aditya P', 'vikram.student@tieclub.edu', 2, 'CSE', 'B'],
      ['TIE006', 'Nandhini Devi K', 'nandhini.student@tieclub.edu', 2, 'CSE', 'B'],
      ['TIE007', 'Harishankar V', 'hari.student@tieclub.edu', 3, 'IT', 'A'],
      ['TIE008', 'Keerthana S', 'keerthana.student@tieclub.edu', 3, 'IT', 'A'],
      ['TIE009', 'Mohammed Farhan', 'farhan.student@tieclub.edu', 2, 'CSE', 'A'],
      ['TIE010', 'Aishwarya N', 'aishwarya.student@tieclub.edu', 2, 'CSE', 'A'],
      ['TIE011', 'Praveen Kumar T', 'praveen.student@tieclub.edu', 2, 'CSE', 'B'],
      ['TIE012', 'Swathi Menon', 'swathi.student@tieclub.edu', 3, 'IT', 'A'],
    ];

    let firstStudentId = null;
    for (const [code, name, email, yr, dept, sec] of sampleStudents) {
      const su = await client.query(
        `INSERT INTO users (email, password_hash, role, account_status)
         VALUES ($1, $2, 'STUDENT', 'ACTIVE')
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
         RETURNING id`,
        [email, studentHash]
      );
      const st = await client.query(
        `INSERT INTO students (user_id, student_code, full_name, college_id, academic_year_id, department_id, section_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (student_code) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [su.rows[0].id, code, name, dcceId, yearIds[yr], deptIds[dept], sectionIds[sec]]
      );
      if (!firstStudentId) firstStudentId = st.rows[0].id;
    }

    // 9. Published Events & Posters (Idempotent check by title)
    const existingEvents = await client.query('SELECT COUNT(*)::int AS cnt FROM events');
    if (existingEvents.rows[0].cnt === 0) {
      const ev1 = await client.query(
        `INSERT INTO events (college_id, title, category, event_date, venue, description, registration_info, status, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'PUBLISHED', $8)
         RETURNING id`,
        [
          dcceId,
          'TIE Speak Up – Public Speaking Challenge',
          'Communication Event',
          '24 Apr 2025 – 25 Apr 2025',
          'Main Auditorium, Dhaanish Chennai College of Engineering',
          'Flagship inter-department public speaking and communication challenge designed to build stage confidence and persuasive articulation.',
          'Open for all registered batches via Student Portal',
          adminUserId,
        ]
      );

      await client.query(
        `INSERT INTO event_posters (event_id, title, subtitle, image_url, uploaded_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          ev1.rows[0].id,
          'TIE SPEAK UP!',
          'Public Speaking • Stage Confidence • Debate',
          '/posters/tie-speak-up.svg',
          adminUserId,
        ]
      );

      await client.query(
        `INSERT INTO events (college_id, title, category, event_date, venue, description, registration_info, status, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'PUBLISHED', $8)`,
        [
          dcceId,
          'Campus Soft Skills & Interview Readiness Bootcamp',
          'Training Workshop',
          '10 May 2025',
          'Seminar Hall 1, Dhaanish Chennai College of Engineering',
          'Intensive full-day workshop on corporate etiquette, group discussion dynamics, and structured interview communication.',
          'Batch-wise registration coordinated by assigned trainers',
          adminUserId,
        ]
      );
    }

    // 10. Sample Approved & Published Assessment + Result + Remark
    const existingAssessments = await client.query('SELECT COUNT(*)::int AS cnt FROM assessments');
    if (existingAssessments.rows[0].cnt === 0) {
      const a1 = await client.query(
        `INSERT INTO assessments (
           title, description, instructions,
           college_id, academic_year_id, department_id, section_id, trainer_id,
           total_marks, duration_minutes, approval_status, approved_by, approved_at, results_released, created_by
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8, 100, 30, 'PUBLISHED', $9, NOW(), TRUE, $9)
         RETURNING id`,
        [
          'Communication Skills Test',
          'Baseline evaluation covering grammar, professional vocabulary, and workplace communication.',
          'Answer all questions carefully before submitting. Results will be published after evaluation.',
          dcceId,
          yearIds[2],
          deptIds.CSE,
          sectionIds.A,
          trainerIds[0],
          adminUserId,
        ]
      );

      await client.query(
        `INSERT INTO assessment_questions (assessment_id, question_text, question_type, options, correct_answer, marks, order_index)
         VALUES
           ($1, 'Which phrase is most appropriate for opening a formal business email?', 'MCQ', '["Hey there!", "Dear Hiring Manager,", "Yo!", "What is up?"]'::jsonb, 'Dear Hiring Manager,', 30, 1),
           ($1, 'Active listening during a team meeting primarily requires:', 'MCQ', '["Interrupting to clarify immediately", "Maintaining focus and paraphrasing key points", "Checking messages silently", "Speaking louder than peers"]'::jsonb, 'Maintaining focus and paraphrasing key points', 35, 2),
           ($1, 'Which sentence demonstrates parallel structure?', 'MCQ', '["She likes reading, writing, and to speak.", "She likes reading, writing, and speaking.", "She likes to read, writing, and speaking.", "She like reading, write, and speaking."]'::jsonb, 'She likes reading, writing, and speaking.', 35, 3)`,
        [a1.rows[0].id]
      );

      // Seed an evaluated result for TIE001 (82%)
      if (firstStudentId) {
        await client.query(
          `INSERT INTO results (assessment_id, student_id, total_marks, marks_obtained, percentage, status, evaluated_by)
           VALUES ($1, $2, 100, 82, 82.00, 'PUBLISHED', $3)`,
          [a1.rows[0].id, firstStudentId, adminUserId]
        );

        await client.query(
          `INSERT INTO remarks (student_id, trainer_id, assessment_id, remark_text)
           VALUES ($1, $2, $3, $4)`,
          [
            firstStudentId,
            trainerIds[0],
            a1.rows[0].id,
            'Excellent performance in communication. Keep practising regularly!',
          ]
        );
      }

      // Upcoming published assessment for student to take
      const a2 = await client.query(
        `INSERT INTO assessments (
           title, description, instructions,
           college_id, academic_year_id, department_id, section_id, trainer_id,
           total_marks, duration_minutes, approval_status, approved_by, approved_at, results_released, created_by
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8, 20, 20, 'PUBLISHED', $9, NOW(), FALSE, $9)
         RETURNING id`,
        [
          'Soft Skills & Etiquette Quiz',
          'Short assessment on workplace collaboration, body language, and presentation etiquette.',
          'Select the best option for each question and submit once.',
          dcceId,
          yearIds[2],
          deptIds.CSE,
          sectionIds.A,
          trainerIds[0],
          adminUserId,
        ]
      );

      await client.query(
        `INSERT INTO assessment_questions (assessment_id, question_text, question_type, options, correct_answer, marks, order_index)
         VALUES
           ($1, 'What conveys confidence during a formal presentation?', 'MCQ', '["Avoiding eye contact", "Steady posture and clear pacing", "Reading slides word-for-word", "Speaking as fast as possible"]'::jsonb, 'Steady posture and clear pacing', 10, 1),
           ($1, 'In a group discussion, the most constructive approach is to:', 'MCQ', '["Dominate the floor", "Build on others ideas respectfully", "Stay completely silent", "Dismiss opposing views"]'::jsonb, 'Build on others ideas respectfully', 10, 2)`,
        [a2.rows[0].id]
      );
    }

    // 11. Initial Notification & Audit Log
    const existingAudit = await client.query('SELECT COUNT(*)::int AS cnt FROM audit_logs');
    if (existingAudit.rows[0].cnt === 0) {
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, details)
         VALUES ($1, 'ADMIN', 'SEED_DATABASE', 'college', $2, $3::jsonb)`,
        [
          adminUserId,
          String(dcceId),
          JSON.stringify({
            defaultCollege: 'Dhaanish Chennai College of Engineering',
            message: 'Initial platform seed completed',
          }),
        ]
      );

      await client.query(
        `INSERT INTO notifications (target_role, title, message)
         VALUES ('ALL', 'Welcome to TIE CLUB Platform', 'Dhaanish Chennai College of Engineering is active with scheduled events and assessments.')`
      );
    }
  });

  console.log('Database seeded successfully (Default college: Dhaanish Chennai College of Engineering).');
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seed };
