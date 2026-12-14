# Contratos de API — MVP

Todas as rotas usam mesma origem e sessão por cookie HttpOnly.

## Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/logout-all` (encerra a sessão em todos os aparelhos)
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

## Iteração 34 — cadastro
- `POST /api/auth/register`: aceita `phone` opcional (só dígitos ou com máscara). Se enviado, precisa ter 10 a 13 dígitos; grava em `users.phone`. Requer migration `0012_user_phone.sql`.
- `POST /api/intake/:id/routine`: cada dia aceita `trainingStatus` opcional (`TRAINS` | `REST` | `NOT_TRAINING`).

## Iteração 35
- `POST /api/plans/manual`: cada item de `sessions` aceita `exercises[]` (até 30): `{name, muscleGroup?, sets, reps, restSeconds (0–600), notes?}`.
- `GET /api/dashboard` (Personal): `activeAthletes[]` ganha `pending_intakes`, `routine_received` e `assessment_received`.
- `POST /api/plans/manual`: aceita `title` opcional (1–80 caracteres); sem ele, grava `Ciclo de treinamento`.
- `PUT /api/plans/:id/title`: corpo `{title}` (1–80 caracteres). Só o Personal com vínculo ativo de escrita no aluno. Não cria nova versão; registra auditoria `PLAN_RENAMED`. Retorna `{ok:true, title}`.
- `GET /api/evolution`: resposta ganha `athlete: {firstName, lastName, photoUrl}`.

## Iteração 38
- `PUT /api/plans/:id/content`: corpo `{content}` (mesmo formato do plano, até 60 semanas). Só o profissional com escrita no aluno. Se a versão atual não está `PUBLISHED`, atualiza `content_json` no lugar e retorna `{ok, versionId, versionNumber, status}`; se está `PUBLISHED`, cria versão `UNDER_REVIEW` e aponta `current_version_id` para ela (201).

## Iteração 41
- `GET /api/dashboard` (aluno): `relationship` ganha `trainer_phone` (só dígitos, como cadastrado; `null` quando o vínculo ainda está `PENDING` ou o Personal não informou telefone).
- `POST /api/intake/:id/routine` e `POST /api/intake/personal/routine`: um dia com `trainingStatus: "REST"` pode ter `workHours: ""` (dia de descanso).

## Iteração 42 — mensagens
Todas exigem sessão; só participantes de vínculo `ACTIVE`/`TRANSITION`. Outros recebem 404 `Conversa indisponível.`
- `GET /api/messages`: `{threads:[{relationshipId, myRole:"ATHLETE"|"TRAINER", otherUserId, otherName, otherPhoto, lastBody, lastAt, lastFromMe, unread}]}`, mais recentes primeiro.
- `GET /api/messages/unread`: `{total, latest:[{id, relationshipId, body (até 140), createdAt, senderName, senderRole}]}` (até 20).
- `GET /api/messages/:relationshipId[?after=<createdAt>]`: `{relationshipId, myRole, other:{userId,name,photo}, messages:[{id, fromMe, body, createdAt, readAt}]}` (últimas 200 ou as posteriores a `after`). Marca as recebidas como lidas.
- `POST /api/messages/:relationshipId` `{body}` (1–2.000 caracteres): 201 `{message}`. 422 vazio/longo; 429 acima de 30 por minuto.
- `POST /api/messages/:relationshipId/read`: marca como lidas; `{ok:true}`.
- `createdAt` em ISO UTC com milissegundos (`2026-12-11T01:18:11.916Z`).

## Iteração 43 — eventos
- `GET /api/events`: `{organized:[…] (Personal), invited:[…] (aluno)}`; item `{id,title,description,location,startsAt,endsAt,canceled,invited,going,notGoing,myStatus,trainerName}`; últimos 60 dias em diante.
- `GET /api/events/pending` (aluno): `{total, events:[{id,title,startsAt,trainerName}]}` convites sem resposta, não cancelados.
- `POST /api/events` (Personal): `{title (1–100), description (até 3.000), location (até 200), startsAt "AAAA-MM-DDTHH:MM", endsAt?, inviteAll?:boolean, athleteIds?:string[]}` → 201 `{id, invited}`. Só alunos com vínculo ativo.
- `GET /api/events/:id`: dono recebe `invites:[{athleteUserId,name,photo,status,respondedAt}]`; convidado recebe `myStatus` e `goingNames`. Ambos: `counts {invited,going,notGoing,pending}`.
- `PUT /api/events/:id` (dono): mesmos campos; `athleteIds`/`inviteAll` só acrescentam convites.
- `POST /api/events/:id/respond` (convidado): `{status:"GOING"|"NOT_GOING"}`. 409 se cancelado.
- `POST /api/events/:id/cancel` (dono).

## Segurança (iteração 45)
- Respostas `429` trazem `{ error }` em português e o cabeçalho `retry-after` (segundos).
- Senha nova (`register`, `account/password`, `password-reset/confirm`): 10+ caracteres, com letras e números; fora disso `422`.
- Gravação (`POST`/`PUT`/`DELETE`) vinda de outro site: `403 Origem não permitida.`
- Envio acima de 1,5 MB: `413`; JSON inválido: `400`; `Content-Type` diferente de JSON: `415`.
- `photoUrl`: vazio, `data:image/(jpeg|png|webp);base64,...` ou `https://...`; outro valor: `422`.
- Erro interno (`5xx`): mensagem genérica, sem detalhe técnico.

## Privacidade (iteração 46)
- `POST /api/auth/register` exige `acceptLegal: true` (senão `422`).
- `GET /api/auth/me` → `user.legalPending` (true = precisa aceitar a versão atual dos Termos e da Política).
- `GET /api/privacy` → `{ versions, consents: { TERMS, PRIVACY, HEALTH_DATA } }` (cada um `null` ou `{ version, acceptedAt, current }`).
- `POST /api/privacy/consents` `{ type | types[], accepted: true|false }`; retirar (`false`) só vale para `HEALTH_DATA`.
- `GET /api/account/export` → JSON para download (5 por hora).
- `POST /api/assessments` e `PUT /api/assessments/:id`: `409` quando o aluno não autorizou dados de saúde.
- `GET /api/assessments` e `GET /api/evolution` para quem não é o aluno: `{ assessments: [], healthConsent: false }` sem autorização.
- `POST /api/account/delete`: exclusão definitiva dos dados pessoais.
