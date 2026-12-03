SELECT
  u.first_name || ' ' || u.last_name AS atleta,
  u.email,
  p.title,
  p.status,
  p.duration_weeks,
  p.start_date,
  v.status AS versao_status,
  v.source
FROM users u
JOIN training_plans p ON p.athlete_user_id=u.id
LEFT JOIN training_plan_versions v ON v.id=p.current_version_id
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br')
ORDER BY p.created_at DESC;

SELECT
  json_extract(session.value,'$.dayOfWeek') AS dia_semana,
  json_extract(session.value,'$.modality') AS modalidade,
  json_extract(session.value,'$.sessionType') AS tipo,
  json_extract(session.value,'$.title') AS titulo,
  json_extract(session.value,'$.details') AS detalhe
FROM training_plan_versions v,
     json_each(json_extract(v.content_json,'$.weeks[5].sessions')) AS session
WHERE v.id='8582f7dd-09b8-590a-9133-15b08118f938'
ORDER BY CAST(json_extract(session.value,'$.dayOfWeek') AS INTEGER);

SELECT event_date,event_type,title,description
FROM timeline_events
WHERE entity_id='0d60ccaa-ff1f-5092-9e33-a1fe04da1aa1'
ORDER BY event_date;
