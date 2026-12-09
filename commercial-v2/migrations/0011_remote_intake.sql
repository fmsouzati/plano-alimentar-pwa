CREATE TABLE intake_requests (
 id TEXT PRIMARY KEY, relationship_id TEXT NOT NULL REFERENCES athlete_trainer_relationships(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('ASSESSMENT','ROUTINE')),
 status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','SUBMITTED','CANCELLED')),
 response_json TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, submitted_at TEXT
);
CREATE UNIQUE INDEX intake_one_pending ON intake_requests(relationship_id,kind) WHERE status='PENDING';
CREATE TRIGGER intake_assessment_submitted AFTER INSERT ON assessments
WHEN EXISTS (SELECT 1 FROM intake_requests q WHERE q.id=NEW.id AND q.kind='ASSESSMENT' AND q.status='PENDING')
BEGIN
 UPDATE intake_requests SET status='SUBMITTED',submitted_at=CURRENT_TIMESTAMP WHERE id=NEW.id;
END;
CREATE TRIGGER intake_assessment_guard BEFORE INSERT ON assessments
WHEN EXISTS (SELECT 1 FROM intake_requests q WHERE q.id=NEW.id)
 AND NOT EXISTS (SELECT 1 FROM intake_requests q JOIN athlete_trainer_relationships r ON r.id=q.relationship_id WHERE q.id=NEW.id AND q.kind='ASSESSMENT' AND q.status='PENDING' AND r.status='ACTIVE' AND r.athlete_user_id=NEW.athlete_user_id AND r.athlete_user_id=NEW.created_by_user_id)
BEGIN SELECT RAISE(ABORT,'Invalid intake request'); END;
CREATE TRIGGER intake_assessment_deleted AFTER DELETE ON assessments
WHEN EXISTS (SELECT 1 FROM intake_requests WHERE id=OLD.id AND kind='ASSESSMENT')
BEGIN UPDATE intake_requests SET status='CANCELLED' WHERE id=OLD.id; END;
