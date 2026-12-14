PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  birth_date TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','SUSPENDED','DELETED')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TEXT
);

CREATE TABLE user_roles (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('ALUNO','PERSONAL_TRAINER','ADMIN_MASTER')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id,role)
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE athlete_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT, city TEXT, state TEXT, photo_url TEXT, bio TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE trainer_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  public_code TEXT NOT NULL UNIQUE,
  display_name TEXT, city TEXT, state TEXT, photo_url TEXT, bio TEXT,
  years_experience INTEGER, service_mode TEXT, service_region TEXT,
  education_level TEXT, degree_course TEXT, degree_institution TEXT,
  degree_status TEXT, postgraduate TEXT,
  profile_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(profile_status IN ('ACTIVE','TRANSITION','INACTIVE')),
  effective_end_date TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE professional_credentials (
  id TEXT PRIMARY KEY,
  trainer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  credential_type TEXT NOT NULL,
  credential_number TEXT, issuer TEXT, state_or_region TEXT,
  issue_date TEXT, expiration_date TEXT,
  verification_status TEXT NOT NULL DEFAULT 'PROVIDED'
    CHECK(verification_status IN ('NOT_PROVIDED','PROVIDED','PENDING_VERIFICATION','VERIFIED','REJECTED','EXPIRED')),
  verified_at TEXT, verification_source TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE trainer_modalities (
  trainer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  modality_key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(trainer_user_id,modality_key)
);

CREATE TABLE athlete_trainer_relationships (
  id TEXT PRIMARY KEY,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trainer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACTIVE','TRANSITION','ENDED','REJECTED')),
  requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at TEXT, effective_end_date TEXT, ended_at TEXT, end_reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE assessments (
  id TEXT PRIMARY KEY,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by_user_id TEXT NOT NULL REFERENCES users(id),
  assessment_type TEXT NOT NULL CHECK(assessment_type IN ('INITIAL','REASSESSMENT')),
  previous_assessment_id TEXT REFERENCES assessments(id),
  assessment_date TEXT NOT NULL,
  reference_sex TEXT CHECK(reference_sex IN ('male','female') OR reference_sex IS NULL),
  answers_json TEXT NOT NULL DEFAULT '{}',
  goals_json TEXT NOT NULL DEFAULT '[]',
  weight_kg REAL, height_cm REAL, neck_cm REAL, abdomen_cm REAL, waist_cm REAL, hip_cm REAL,
  body_fat_pct REAL, estimated_body_fat_kg REAL, estimated_fat_free_mass_kg REAL,
  body_fat_goal_pct REAL, notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sport_routines (
  id TEXT PRIMARY KEY,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by_user_id TEXT NOT NULL REFERENCES users(id),
  source TEXT NOT NULL CHECK(source IN ('MANUAL','AI_TEXT','AI_AUDIO')),
  description TEXT, version_number INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sport_routine_sessions (
  id TEXT PRIMARY KEY,
  routine_id TEXT NOT NULL REFERENCES sport_routines(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 1 AND 7),
  order_in_day INTEGER NOT NULL DEFAULT 1,
  modality TEXT NOT NULL, session_type TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE plan_generation_runs (
  id TEXT PRIMARY KEY,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_by_user_id TEXT NOT NULL REFERENCES users(id),
  provider TEXT NOT NULL, model TEXT,
  input_snapshot_json TEXT NOT NULL, output_snapshot_json TEXT,
  status TEXT NOT NULL CHECK(status IN ('STARTED','COMPLETED','FAILED')),
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TEXT
);

CREATE TABLE training_plans (
  id TEXT PRIMARY KEY,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trainer_user_id TEXT REFERENCES users(id),
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','ACTIVE','COMPLETED','CANCELLED','ARCHIVED')),
  duration_weeks INTEGER NOT NULL,
  current_version_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE training_plan_versions (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES training_plans(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('MANUAL','AI','ATHLETE_AI','TRAINER_AI')),
  status TEXT NOT NULL DEFAULT 'DRAFT'
    CHECK(status IN ('DRAFT','DRAFT_AI','DRAFT_ATHLETE_AI','UNDER_REVIEW','APPROVED','PUBLISHED','ARCHIVED')),
  generated_by_user_id TEXT REFERENCES users(id),
  generation_run_id TEXT REFERENCES plan_generation_runs(id),
  content_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(plan_id,version_number)
);

CREATE TABLE plan_approvals (
  id TEXT PRIMARY KEY,
  plan_version_id TEXT NOT NULL REFERENCES training_plan_versions(id) ON DELETE CASCADE,
  approved_by_user_id TEXT NOT NULL REFERENCES users(id),
  professional_credential_id TEXT REFERENCES professional_credentials(id),
  status TEXT NOT NULL CHECK(status IN ('APPROVED','REJECTED')),
  notes TEXT,
  approved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
  action_url TEXT, scheduled_for TEXT, read_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE timeline_events (
  id TEXT PRIMARY KEY,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL, title TEXT NOT NULL, description TEXT,
  event_date TEXT NOT NULL, entity_type TEXT, entity_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_relationship_athlete ON athlete_trainer_relationships(athlete_user_id,status);
CREATE INDEX idx_relationship_trainer ON athlete_trainer_relationships(trainer_user_id,status);
CREATE INDEX idx_assessments_athlete ON assessments(athlete_user_id,assessment_date);
CREATE INDEX idx_routines_athlete ON sport_routines(athlete_user_id,version_number);
CREATE INDEX idx_plans_athlete ON training_plans(athlete_user_id,created_at);
CREATE INDEX idx_timeline_athlete ON timeline_events(athlete_user_id,event_date);
