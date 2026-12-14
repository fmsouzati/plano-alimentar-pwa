PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS password_reset_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK(status IN ('PENDING','APPROVED','USED','CANCELLED','EXPIRED')),
  token_hash TEXT UNIQUE,
  expires_at TEXT,
  requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  approved_at TEXT,
  approved_by_user_id TEXT REFERENCES users(id),
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_password_reset_user
ON password_reset_requests(user_id,status,requested_at);

CREATE INDEX IF NOT EXISTS idx_password_reset_token
ON password_reset_requests(token_hash);
