ALTER TABLE sport_routines ADD COLUMN preferences_json TEXT NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_relationship_pair_status
ON athlete_trainer_relationships(athlete_user_id, trainer_user_id, status);
