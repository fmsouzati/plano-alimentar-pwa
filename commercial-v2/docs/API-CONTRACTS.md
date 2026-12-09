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


## Iteração 28 — foto do Personal
- `PUT /api/profile/trainer/photo`: sessão autenticada com papel PERSONAL_TRAINER; corpo `{photoUrl}` com data URL JPEG base64 do editor (máximo 350000 caracteres). Atualiza `trainer_profiles`, `athlete_profiles` (quando existente) e `users` em lote. Retorna `{ok:true}`.
- `PUT /api/profile/trainer`: quando `photoUrl` não é enviado, preserva a foto atual; clientes antigos que enviam a propriedade continuam compatíveis.
- O frontend atualiza o contexto de autenticação após salvar a foto; o diretório público lê `trainer_profiles.photo_url` em nova consulta.

## Iteração 33 — rotina e triagem
- `POST /api/intake/:id/routine` e `POST /api/intake/personal/routine`: corpo `{durationWeeks, equipment, preferences, workType, notes, days[7]{dayOfWeek, availability, workHours, sessions[]}}`. `work`, `food` e `sleep` não são mais exigidos nem gravados.
- `POST/PUT /api/assessments`: `answers.screeningDetails` opcional, `{[chave da triagem]: texto}`; só é gravado para respostas `yes`.
