
SELECT 'USER' AS bloco, u.email AS chave, u.status AS valor
FROM users u
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br');

SELECT 'PLAN' AS bloco, p.title AS chave,
       p.status || ' | ' || p.duration_weeks || ' semanas | início ' || COALESCE(p.start_date,'—') AS valor
FROM training_plans p
JOIN users u ON u.id=p.athlete_user_id
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br')
ORDER BY p.created_at DESC;

SELECT 'ROUTINE' AS bloco, 'versão ' || r.version_number AS chave,
       COALESCE(r.description,'') AS valor
FROM sport_routines r
JOIN users u ON u.id=r.athlete_user_id
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br')
ORDER BY r.version_number DESC
LIMIT 3;

SELECT 'NUTRITION' AS bloco, np.title AS chave,
       np.status || ' | ' || np.duration_weeks || ' semanas' AS valor
FROM nutrition_plans np
JOIN users u ON u.id=np.athlete_user_id
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br')
ORDER BY np.created_at DESC;

SELECT 'ASSESSMENT' AS bloco,
       a.assessment_scope || ' | ' || a.assessment_date AS chave,
       printf('%.1f kg | %.1f%% BF | %.1f kg FFM',a.weight_kg,a.body_fat_pct,a.estimated_fat_free_mass_kg) AS valor
FROM assessments a
JOIN users u ON u.id=a.athlete_user_id
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br')
  AND a.record_status='ACTIVE'
ORDER BY a.assessment_date;
