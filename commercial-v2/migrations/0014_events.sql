-- Iteração 43: eventos do Personal com confirmação de presença dos alunos.
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  trainer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  canceled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_events_trainer_start ON events(trainer_user_id, starts_at);

CREATE TABLE IF NOT EXISTS event_invites (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  athlete_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','GOING','NOT_GOING')),
  responded_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (event_id, athlete_user_id)
);
CREATE INDEX IF NOT EXISTS idx_event_invites_athlete ON event_invites(athlete_user_id, status);
