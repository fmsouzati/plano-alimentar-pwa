PRAGMA foreign_keys = ON;

ALTER TABLE assessments ADD COLUMN assessment_scope TEXT NOT NULL DEFAULT 'FULL';
ALTER TABLE assessments ADD COLUMN source TEXT NOT NULL DEFAULT 'PLATFORM';
ALTER TABLE assessments ADD COLUMN record_status TEXT NOT NULL DEFAULT 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_assessments_active_history
ON assessments(athlete_user_id, record_status, assessment_date);
