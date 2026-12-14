PRAGMA foreign_keys = ON;

ALTER TABLE users ADD COLUMN photo_url TEXT;
ALTER TABLE users ADD COLUMN password_changed_at TEXT;

CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
