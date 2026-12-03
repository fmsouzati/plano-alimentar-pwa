ALTER TABLE training_plans ADD COLUMN start_date TEXT;

UPDATE training_plans
SET start_date = substr(created_at, 1, 10)
WHERE start_date IS NULL;
