SELECT u.email,np.title,np.status,np.original_start_date,np.original_end_date,np.duration_weeks
FROM users u JOIN nutrition_plans np ON np.athlete_user_id=u.id
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br') ORDER BY np.created_at DESC;

SELECT sr.version_number,sr.description,srs.day_of_week,srs.modality,srs.session_type,srs.details_json
FROM sport_routines sr JOIN sport_routine_sessions srs ON srs.routine_id=sr.id
JOIN users u ON u.id=sr.athlete_user_id
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br')
ORDER BY sr.version_number DESC,srs.day_of_week,srs.order_in_day;

SELECT enabled,meal_enabled,hydration_enabled,lead_minutes,meal_duration_minutes,hydration_duration_minutes
FROM nutrition_notification_preferences
WHERE user_id=(SELECT id FROM users WHERE LOWER(email)=LOWER('felipematos@id.uff.br') LIMIT 1);
