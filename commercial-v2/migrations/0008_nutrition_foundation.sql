PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS nutrition_plans (
  id TEXT PRIMARY KEY,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','ARCHIVED')),
  original_start_date TEXT,
  original_end_date TEXT,
  duration_weeks INTEGER,
  content_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_nutrition_plans_athlete
ON nutrition_plans(athlete_user_id,status,created_at);

CREATE TABLE IF NOT EXISTS nutrition_notification_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  meal_enabled INTEGER NOT NULL DEFAULT 1 CHECK(meal_enabled IN (0,1)),
  hydration_enabled INTEGER NOT NULL DEFAULT 1 CHECK(hydration_enabled IN (0,1)),
  lead_minutes INTEGER NOT NULL DEFAULT 5,
  meal_duration_minutes INTEGER NOT NULL DEFAULT 30,
  hydration_duration_minutes INTEGER NOT NULL DEFAULT 15,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
