SELECT
  u.first_name || ' ' || u.last_name AS atleta,
  a.assessment_type,
  a.assessment_scope,
  a.source,
  a.record_status,
  a.assessment_date,
  a.weight_kg,
  a.height_cm,
  a.neck_cm,
  a.abdomen_cm,
  a.body_fat_pct,
  ROUND(a.estimated_body_fat_kg,1) AS massa_gorda_kg,
  ROUND(a.estimated_fat_free_mass_kg,1) AS massa_sem_gordura_kg,
  json_extract(a.answers_json,'$.bodyFatGoalRange') AS meta_bf,
  json_extract(a.answers_json,'$.anamneseCompleted') AS anamnese_preenchida
FROM assessments a
JOIN users u ON u.id=a.athlete_user_id
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br')
ORDER BY a.record_status,a.assessment_date;

SELECT
  event_date,event_type,title,description
FROM timeline_events
WHERE entity_id='d8878ada-2dff-54bf-a718-21f3ad131a8c'
ORDER BY event_date;
