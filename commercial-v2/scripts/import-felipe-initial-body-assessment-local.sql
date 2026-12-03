PRAGMA foreign_keys = ON;

-- IMPORTAÇÃO LOCAL DA AVALIAÇÃO CORPORAL INICIAL DO FELIPE.
-- Alvo: felipematos@id.uff.br
-- Não colocar este arquivo em migrations/ e não executar no D1 remoto.

-- Na primeira execução, arquiva apenas a massa de avaliação que já existia
-- neste usuário de teste. Reexecuções não arquivam futuras reavaliações.
UPDATE assessments
SET record_status='ARCHIVED'
WHERE athlete_user_id=(
  SELECT id FROM users
  WHERE LOWER(email)=LOWER('felipematos@id.uff.br') AND status='ACTIVE'
  LIMIT 1
)
AND record_status='ACTIVE'
AND NOT EXISTS (
  SELECT 1 FROM assessments WHERE id='d8878ada-2dff-54bf-a718-21f3ad131a8c'
);

-- Remove da linha do tempo somente eventos ligados aos registros arquivados
-- da massa de teste, mantendo os dados no banco para auditoria local.
DELETE FROM timeline_events
WHERE athlete_user_id=(
  SELECT id FROM users
  WHERE LOWER(email)=LOWER('felipematos@id.uff.br') AND status='ACTIVE'
  LIMIT 1
)
AND entity_type='Assessment'
AND entity_id IN (
  SELECT id FROM assessments
  WHERE athlete_user_id=(
    SELECT id FROM users
    WHERE LOWER(email)=LOWER('felipematos@id.uff.br') AND status='ACTIVE'
    LIMIT 1
  )
  AND record_status='ARCHIVED'
);

INSERT OR IGNORE INTO assessments
(
  id,athlete_user_id,created_by_user_id,assessment_type,previous_assessment_id,
  assessment_date,reference_sex,answers_json,goals_json,
  weight_kg,height_cm,neck_cm,abdomen_cm,waist_cm,hip_cm,
  body_fat_pct,estimated_body_fat_kg,estimated_fat_free_mass_kg,
  body_fat_goal_pct,notes,assessment_scope,source,record_status,created_at
)
SELECT
  'd8878ada-2dff-54bf-a718-21f3ad131a8c',u.id,u.id,'INITIAL',NULL,
  '2026-10-05','male','{"assessmentScope":"BODY_COMPOSITION_ONLY","method":"US_NAVY","source":"legacy-nutrition-pwa","bodyFatGoalRange":"10–12%","dateBasis":"nutrition_plan_start","dateBasisDescription":"Data de referência usada: início do plano alimentar onde os dados corporais estavam registrados.","rawCircumferencesAvailable":false,"anamneseCompleted":false}','[]',
  72.0,175.0,NULL,NULL,NULL,NULL,
  14.8,10.656,61.344,
  NULL,'Avaliação corporal inicial importada da PWA pessoal. Não houve preenchimento de anamnese nesta avaliação. Os valores brutos de pescoço e abdômen/cintura não estavam disponíveis na fonte preservada. A data 05/10/2026 é a data de referência do início do plano alimentar onde peso, altura e percentual de gordura estavam registrados.','BODY_COMPOSITION_ONLY','LEGACY_IMPORT','ACTIVE','2026-10-05 12:00:00'
FROM users u
JOIN user_roles ur ON ur.user_id=u.id AND ur.role='ALUNO'
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br') AND u.status='ACTIVE'
LIMIT 1;

UPDATE assessments
SET
  assessment_type='INITIAL',
  previous_assessment_id=NULL,
  assessment_date='2026-10-05',
  reference_sex='male',
  answers_json='{"assessmentScope":"BODY_COMPOSITION_ONLY","method":"US_NAVY","source":"legacy-nutrition-pwa","bodyFatGoalRange":"10–12%","dateBasis":"nutrition_plan_start","dateBasisDescription":"Data de referência usada: início do plano alimentar onde os dados corporais estavam registrados.","rawCircumferencesAvailable":false,"anamneseCompleted":false}',
  goals_json='[]',
  weight_kg=72.0,
  height_cm=175.0,
  neck_cm=NULL,
  abdomen_cm=NULL,
  waist_cm=NULL,
  hip_cm=NULL,
  body_fat_pct=14.8,
  estimated_body_fat_kg=10.656,
  estimated_fat_free_mass_kg=61.344,
  body_fat_goal_pct=NULL,
  notes='Avaliação corporal inicial importada da PWA pessoal. Não houve preenchimento de anamnese nesta avaliação. Os valores brutos de pescoço e abdômen/cintura não estavam disponíveis na fonte preservada. A data 05/10/2026 é a data de referência do início do plano alimentar onde peso, altura e percentual de gordura estavam registrados.',
  assessment_scope='BODY_COMPOSITION_ONLY',
  source='LEGACY_IMPORT',
  record_status='ACTIVE'
WHERE id='d8878ada-2dff-54bf-a718-21f3ad131a8c';

INSERT OR IGNORE INTO timeline_events
(
  id,athlete_user_id,event_type,title,description,event_date,
  entity_type,entity_id,metadata_json,created_at
)
SELECT
  '837c5052-f80e-563d-9954-f9c1b4d56ee6',u.id,'ASSESSMENT_INITIAL',
  'Avaliação corporal inicial',
  '72 kg • 14,8% de gordura corporal • método US Navy. Não houve anamnese nessa avaliação.',
  '2026-10-05','Assessment','d8878ada-2dff-54bf-a718-21f3ad131a8c',
  '{"source":"legacy-nutrition-pwa","assessmentScope":"BODY_COMPOSITION_ONLY","method":"US_NAVY","dateBasis":"nutrition_plan_start"}',
  '2026-10-05 12:00:00'
FROM users u
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br') AND u.status='ACTIVE'
LIMIT 1;
