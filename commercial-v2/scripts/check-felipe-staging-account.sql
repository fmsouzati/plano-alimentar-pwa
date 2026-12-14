SELECT
  u.id,
  u.email,
  u.first_name,
  u.last_name,
  u.status,
  GROUP_CONCAT(ur.role, ', ') AS roles
FROM users u
LEFT JOIN user_roles ur ON ur.user_id=u.id
WHERE LOWER(u.email)=LOWER('felipematos@id.uff.br')
GROUP BY u.id,u.email,u.first_name,u.last_name,u.status;
