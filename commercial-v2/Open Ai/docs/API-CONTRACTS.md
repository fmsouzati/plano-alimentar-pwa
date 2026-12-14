# Contratos de API — MVP

Todas as rotas usam mesma origem e sessão por cookie HttpOnly.

## Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/admin/bootstrap`

## Dashboard e perfis
- `GET /api/dashboard`
- `GET /api/profile`
- `PUT /api/profile/athlete`
- `PUT /api/profile/trainer`
- `POST /api/credentials`

## Diretório e vínculo
- `GET /api/trainers?q=&city=&modality=`
- `POST /api/relationships`
- `GET /api/relationships/my`
- `POST /api/relationships/:id/accept`
- `POST /api/relationships/:id/reject`

## Avaliações
- `POST /api/assessments`
- `GET /api/assessments?athleteUserId=`
- `GET /api/evolution?athleteUserId=`

## Rotina
- `POST /api/routines`
- `GET /api/routines/latest?athleteUserId=`
- `POST /api/ai/interpret-routine`
- `POST /api/ai/transcribe` multipart/form-data

## Plano
- `POST /api/plans/generate`
- `GET /api/plans/latest?athleteUserId=`
- `POST /api/plans/:id/approve`

## Histórico
- `GET /api/timeline?athleteUserId=`

## Conta
- `POST /api/account/delete`

## Regra
`athleteUserId` nunca concede acesso por si só. O backend valida:
- próprio atleta;
- Admin;
- Personal relacionado.
