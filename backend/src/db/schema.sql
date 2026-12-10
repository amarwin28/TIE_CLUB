-- ============================================================================
-- TIE CLUB PLATFORM — PostgreSQL Relational Schema
-- ============================================================================

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'TRAINER', 'STUDENT')),
  account_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE', 'INACTIVE', 'PENDING', 'SUSPENDED')),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. admins
CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  designation VARCHAR(120) NOT NULL DEFAULT 'Super Admin',
  phone VARCHAR(30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. colleges
CREATE TABLE IF NOT EXISTS colleges (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  code VARCHAR(40) NOT NULL UNIQUE,
  address TEXT NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  contact_email VARCHAR(255),
  contact_phone VARCHAR(40),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. departments
CREATE TABLE IF NOT EXISTS departments (
  id SERIAL PRIMARY KEY,
  college_id INTEGER REFERENCES colleges(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  code VARCHAR(30) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (college_id, code)
);

-- 5. academic_years
CREATE TABLE IF NOT EXISTS academic_years (
  id SERIAL PRIMARY KEY,
  label VARCHAR(60) NOT NULL UNIQUE,
  year_number INTEGER NOT NULL UNIQUE CHECK (year_number BETWEEN 1 AND 6),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. sections
CREATE TABLE IF NOT EXISTS sections (
  id SERIAL PRIMARY KEY,
  label VARCHAR(20) NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. trainers
CREATE TABLE IF NOT EXISTS trainers (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  designation VARCHAR(150) NOT NULL,
  expertise VARCHAR(255) NOT NULL,
  experience_years INTEGER NOT NULL DEFAULT 0,
  phone VARCHAR(30),
  bio TEXT,
  photo_url TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. students
CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  student_code VARCHAR(50) NOT NULL UNIQUE,
  full_name VARCHAR(150) NOT NULL,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE RESTRICT,
  academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
  phone VARCHAR(30),
  registration_status VARCHAR(20) NOT NULL DEFAULT 'APPROVED' CHECK (registration_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  account_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. trainer_assignments (College -> Academic Year -> Department -> Section -> Trainer)
CREATE TABLE IF NOT EXISTS trainer_assignments (
  id SERIAL PRIMARY KEY,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  trainer_id INTEGER NOT NULL REFERENCES trainers(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_active_batch_assignment UNIQUE (college_id, academic_year_id, department_id, section_id)
);

-- 10. events
CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  college_id INTEGER REFERENCES colleges(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL DEFAULT 'Communication Event',
  event_date VARCHAR(120) NOT NULL,
  start_at TIMESTAMPTZ,
  venue VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  registration_info VARCHAR(255),
  status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'UNPUBLISHED')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. event_posters
CREATE TABLE IF NOT EXISTS event_posters (
  id SERIAL PRIMARY KEY,
  event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  subtitle VARCHAR(255),
  image_url TEXT NOT NULL,
  uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. assessments
CREATE TABLE IF NOT EXISTS assessments (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  instructions TEXT,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
  academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  trainer_id INTEGER REFERENCES trainers(id) ON DELETE SET NULL,
  total_marks NUMERIC(6, 2) NOT NULL DEFAULT 100,
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  deadline TIMESTAMPTZ,
  approval_status VARCHAR(25) NOT NULL DEFAULT 'DRAFT' CHECK (approval_status IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'PUBLISHED')),
  approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  results_released BOOLEAN NOT NULL DEFAULT FALSE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. assessment_questions
CREATE TABLE IF NOT EXISTS assessment_questions (
  id SERIAL PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  question_type VARCHAR(20) NOT NULL DEFAULT 'MCQ' CHECK (question_type IN ('MCQ', 'SHORT_ANSWER')),
  options JSONB,
  correct_answer TEXT,
  marks NUMERIC(6, 2) NOT NULL DEFAULT 1,
  order_index INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. assessment_submissions
CREATE TABLE IF NOT EXISTS assessment_submissions (
  id SERIAL PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('IN_PROGRESS', 'SUBMITTED', 'EVALUATED')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, student_id)
);

-- 15. student_answers
CREATE TABLE IF NOT EXISTS student_answers (
  id SERIAL PRIMARY KEY,
  submission_id INTEGER NOT NULL REFERENCES assessment_submissions(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES assessment_questions(id) ON DELETE CASCADE,
  answer_text TEXT,
  is_correct BOOLEAN,
  marks_awarded NUMERIC(6, 2) DEFAULT 0,
  UNIQUE (submission_id, question_id)
);

-- 16. results
CREATE TABLE IF NOT EXISTS results (
  id SERIAL PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  submission_id INTEGER UNIQUE REFERENCES assessment_submissions(id) ON DELETE SET NULL,
  total_marks NUMERIC(6, 2) NOT NULL,
  marks_obtained NUMERIC(6, 2) NOT NULL,
  percentage NUMERIC(5, 2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PUBLISHED')),
  evaluated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, student_id)
);

-- 17. remarks
CREATE TABLE IF NOT EXISTS remarks (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  trainer_id INTEGER NOT NULL REFERENCES trainers(id) ON DELETE CASCADE,
  assessment_id INTEGER REFERENCES assessments(id) ON DELETE SET NULL,
  remark_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. notifications
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  target_role VARCHAR(20) CHECK (target_role IN ('ADMIN', 'TRAINER', 'STUDENT', 'ALL')),
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(20),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(80),
  details JSONB,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Supporting table: password_reset_tokens
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Supporting table: contact_inquiries
CREATE TABLE IF NOT EXISTS contact_inquiries (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'NEW',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Performance & Search Indexes
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_colleges_name ON colleges(name);
CREATE INDEX IF NOT EXISTS idx_students_full_name ON students(full_name);
CREATE INDEX IF NOT EXISTS idx_students_student_code ON students(student_code);
CREATE INDEX IF NOT EXISTS idx_students_batch ON students(college_id, academic_year_id, department_id, section_id);
CREATE INDEX IF NOT EXISTS idx_trainer_assignments_trainer ON trainer_assignments(trainer_id);
CREATE INDEX IF NOT EXISTS idx_trainer_assignments_batch ON trainer_assignments(college_id, academic_year_id, department_id, section_id);
CREATE INDEX IF NOT EXISTS idx_assessments_batch ON assessments(college_id, academic_year_id, department_id, section_id);
CREATE INDEX IF NOT EXISTS idx_assessments_status ON assessments(approval_status);
CREATE INDEX IF NOT EXISTS idx_results_student ON results(student_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- ============================================================================
-- 20. thinkathon_registrations (THE INDIAN THINKATHON)
-- ============================================================================
CREATE TABLE IF NOT EXISTS thinkathon_registrations (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  institution VARCHAR(255) NOT NULL,
  city VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  participant_type VARCHAR(30) NOT NULL CHECK (participant_type IN ('Student', 'Faculty', 'Other')),
  registration_reference VARCHAR(40) NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'APPROVED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_thinkathon_email_lower ON thinkathon_registrations (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS uq_thinkathon_phone ON thinkathon_registrations (phone);
CREATE INDEX IF NOT EXISTS idx_thinkathon_city ON thinkathon_registrations (city);
CREATE INDEX IF NOT EXISTS idx_thinkathon_type ON thinkathon_registrations (participant_type);
CREATE INDEX IF NOT EXISTS idx_thinkathon_status ON thinkathon_registrations (status);
CREATE INDEX IF NOT EXISTS idx_thinkathon_created_at ON thinkathon_registrations (created_at DESC);

-- ============================================================================
-- TIE CLUB UPGRADE MIGRATION (Idempotent, Non-Destructive, Schema-Only)
-- ============================================================================

-- 21. Idempotent, table-specific composite unique constraint on departments(college_id, id)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'uq_departments_college_id_id'
      AND conrelid = 'departments'::regclass
  ) THEN
    ALTER TABLE departments
      ADD CONSTRAINT uq_departments_college_id_id UNIQUE (college_id, id);
  END IF;
END $$;

-- 22. training_batches
CREATE TABLE IF NOT EXISTS training_batches (
  id SERIAL PRIMARY KEY,
  batch_name VARCHAR(150) NOT NULL,
  batch_code VARCHAR(60) NOT NULL UNIQUE,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE RESTRICT,
  department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_tb_college_dept
    FOREIGN KEY (college_id, department_id)
    REFERENCES departments(college_id, id) ON DELETE RESTRICT,
  CONSTRAINT uq_tb_scope_identity
    UNIQUE (id, college_id, department_id, academic_year_id, section_id)
);

CREATE INDEX IF NOT EXISTS idx_tb_scope
  ON training_batches(college_id, academic_year_id, department_id, section_id);
CREATE INDEX IF NOT EXISTS idx_tb_status
  ON training_batches(status);

-- 23. trainer_batch_assignments (Preserves legacy trainer_assignments)
CREATE TABLE IF NOT EXISTS trainer_batch_assignments (
  id SERIAL PRIMARY KEY,
  batch_id INTEGER NOT NULL REFERENCES training_batches(id) ON DELETE RESTRICT,
  trainer_id INTEGER NOT NULL REFERENCES trainers(id) ON DELETE RESTRICT,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  admin_message TEXT,
  assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_trainer_batch
  ON trainer_batch_assignments(batch_id, trainer_id)
  WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_tba_trainer_status
  ON trainer_batch_assignments(trainer_id, status);
CREATE INDEX IF NOT EXISTS idx_tba_batch_status
  ON trainer_batch_assignments(batch_id, status);

-- 24. trainer_assignment_history (Append-Only Audit Trail; No Cascade Deletes)
CREATE TABLE IF NOT EXISTS trainer_assignment_history (
  id SERIAL PRIMARY KEY,
  assignment_id INTEGER REFERENCES trainer_batch_assignments(id) ON DELETE SET NULL,
  batch_id INTEGER NOT NULL REFERENCES training_batches(id) ON DELETE RESTRICT,
  trainer_id INTEGER NOT NULL REFERENCES trainers(id) ON DELETE RESTRICT,
  action VARCHAR(20) NOT NULL CHECK (action IN ('ASSIGNED', 'REASSIGNED', 'UPDATED', 'REMOVED')),
  admin_message TEXT,
  acted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tah_trainer
  ON trainer_assignment_history(trainer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tah_batch
  ON trainer_assignment_history(batch_id, created_at DESC);

-- 25. student_batch_memberships
CREATE TABLE IF NOT EXISTS student_batch_memberships (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  batch_id INTEGER NOT NULL REFERENCES training_batches(id) ON DELETE RESTRICT,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_batch UNIQUE (student_id, batch_id)
);

CREATE INDEX IF NOT EXISTS idx_sbm_batch_status
  ON student_batch_memberships(batch_id, status);
CREATE INDEX IF NOT EXISTS idx_sbm_student_status
  ON student_batch_memberships(student_id, status);

-- 26. pending_student_submissions (Preserved on Trainer/Batch Deactivation)
CREATE TABLE IF NOT EXISTS pending_student_submissions (
  id SERIAL PRIMARY KEY,
  submitted_by_trainer_id INTEGER NOT NULL REFERENCES trainers(id) ON DELETE RESTRICT,
  batch_id INTEGER NOT NULL REFERENCES training_batches(id) ON DELETE RESTRICT,
  college_id INTEGER NOT NULL REFERENCES colleges(id) ON DELETE RESTRICT,
  department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
  academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE RESTRICT,
  full_name VARCHAR(150) NOT NULL,
  register_number VARCHAR(50) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(30),
  status VARCHAR(25) NOT NULL DEFAULT 'PENDING_APPROVAL'
    CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED')),
  rejection_reason TEXT,
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  approved_student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_pss_batch_scope
    FOREIGN KEY (batch_id, college_id, department_id, academic_year_id, section_id)
    REFERENCES training_batches(id, college_id, department_id, academic_year_id, section_id)
    ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_pss_pending_email
  ON pending_student_submissions (LOWER(email))
  WHERE status = 'PENDING_APPROVAL';
CREATE UNIQUE INDEX IF NOT EXISTS uq_pss_pending_regno
  ON pending_student_submissions (UPPER(register_number))
  WHERE status = 'PENDING_APPROVAL';

CREATE INDEX IF NOT EXISTS idx_pss_status
  ON pending_student_submissions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pss_trainer
  ON pending_student_submissions(submitted_by_trainer_id, status);
CREATE INDEX IF NOT EXISTS idx_pss_batch
  ON pending_student_submissions(batch_id, status);

-- 27. Extend existing notifications table
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS type VARCHAR(50),
  ADD COLUMN IF NOT EXISTS reference_type VARCHAR(50),
  ADD COLUMN IF NOT EXISTS reference_id INTEGER,
  ADD COLUMN IF NOT EXISTS metadata JSONB;

CREATE INDEX IF NOT EXISTS idx_notifications_user_read
  ON notifications(user_id, is_read, created_at DESC);
