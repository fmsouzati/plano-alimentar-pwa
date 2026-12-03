PRAGMA foreign_keys = ON;

-- Todo Personal também pode usar a plataforma para a própria rotina/treino.
INSERT OR IGNORE INTO user_roles (user_id, role)
SELECT user_id, 'ALUNO'
FROM trainer_profiles;

INSERT OR IGNORE INTO athlete_profiles (user_id, display_name, city, state, photo_url, bio)
SELECT tp.user_id, tp.display_name, tp.city, tp.state, tp.photo_url, NULL
FROM trainer_profiles tp;

-- Ajustes de treino feitos pelo atleta em uma sessão publicada.
CREATE TABLE IF NOT EXISTS training_session_overrides (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES training_plans(id) ON DELETE CASCADE,
  plan_version_id TEXT NOT NULL REFERENCES training_plan_versions(id) ON DELETE CASCADE,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL,
  day_of_week INTEGER NOT NULL,
  session_order INTEGER NOT NULL DEFAULT 1,
  session_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(plan_version_id, athlete_user_id, week_number, day_of_week, session_order)
);

CREATE INDEX IF NOT EXISTS idx_training_session_override_lookup
ON training_session_overrides(plan_version_id, athlete_user_id, week_number, day_of_week);

-- Registros criados à noite no Brasil podiam virar o dia seguinte por uso de UTC.
UPDATE assessments
SET assessment_date = date(datetime(created_at, '-3 hours'))
WHERE assessment_date = date(created_at)
  AND date(created_at) <> date(datetime(created_at, '-3 hours'));

UPDATE timeline_events
SET event_date = date(datetime(created_at, '-3 hours'))
WHERE event_date = date(created_at)
  AND date(created_at) <> date(datetime(created_at, '-3 hours'));
