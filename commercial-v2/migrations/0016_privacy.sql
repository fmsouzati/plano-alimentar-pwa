-- Iteração 46: privacidade (LGPD).
-- Registro de cada aceite: Termos de Uso, Política de Privacidade e uso de dados de saúde.
-- Guarda a versão do texto aceito e quando foi aceito ou retirado.
CREATE TABLE IF NOT EXISTS user_consents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL CHECK(consent_type IN ('TERMS','PRIVACY','HEALTH_DATA')),
  document_version TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'APP',
  accepted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_user_consents_user ON user_consents(user_id, consent_type, revoked_at);
