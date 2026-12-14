PRAGMA foreign_keys = ON;

-- Corrige vínculos antigos que permaneceram operacionais depois que
-- uma das contas foi encerrada antes da regra administrativa existir.
UPDATE athlete_trainer_relationships
SET
  status = 'ENDED',
  ended_at = COALESCE(ended_at, CURRENT_TIMESTAMP),
  end_reason = COALESCE(
    end_reason,
    CASE
      WHEN EXISTS (
        SELECT 1
        FROM users trainer
        WHERE trainer.id = athlete_trainer_relationships.trainer_user_id
          AND trainer.status = 'DELETED'
      ) THEN 'TRAINER_ACCOUNT_CLOSED'
      ELSE 'ATHLETE_ACCOUNT_CLOSED'
    END
  ),
  updated_at = CURRENT_TIMESTAMP
WHERE status IN ('PENDING','ACTIVE','TRANSITION')
  AND (
    EXISTS (
      SELECT 1
      FROM users trainer
      WHERE trainer.id = athlete_trainer_relationships.trainer_user_id
        AND trainer.status = 'DELETED'
    )
    OR EXISTS (
      SELECT 1
      FROM users athlete
      WHERE athlete.id = athlete_trainer_relationships.athlete_user_id
        AND athlete.status = 'DELETED'
    )
  );
