-- Iteração 42: conversa entre aluno e Personal dentro do app.
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  relationship_id TEXT NOT NULL REFERENCES athlete_trainer_relationships(id) ON DELETE CASCADE,
  sender_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_messages_relationship_created ON messages(relationship_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_recipient_unread ON messages(recipient_user_id, read_at);
