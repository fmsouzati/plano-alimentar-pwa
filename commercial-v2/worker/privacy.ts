import type { Env } from "./types";

// Privacidade e LGPD (iteração 46).
// As versões abaixo precisam ser as mesmas de src/lib/legal.tsx.
// Ao mudar um texto, troque a versão aqui e lá: quem aceitou a versão antiga é convidado a aceitar de novo.
export const LEGAL_VERSIONS = {
  TERMS: "2026-12-14-rascunho",
  PRIVACY: "2026-12-14-rascunho",
  HEALTH_DATA: "2026-12-14",
} as const;

export type ConsentType = keyof typeof LEGAL_VERSIONS;
export const CONSENT_TYPES = Object.keys(LEGAL_VERSIONS) as ConsentType[];

const uuid = () => crypto.randomUUID();

export async function recordConsent(env: Env, userId: string, type: ConsentType, source: string) {
  await env.DB.prepare(`
    INSERT INTO user_consents (id,user_id,consent_type,document_version,source)
    VALUES (?,?,?,?,?)
  `).bind(uuid(), userId, type, LEGAL_VERSIONS[type], source).run();
}

export async function revokeConsent(env: Env, userId: string, type: ConsentType) {
  await env.DB.prepare(`
    UPDATE user_consents SET revoked_at=CURRENT_TIMESTAMP
    WHERE user_id=? AND consent_type=? AND revoked_at IS NULL
  `).bind(userId, type).run();
}

/** Último consentimento ativo de cada tipo. */
export async function consentState(env: Env, userId: string) {
  const rows = (await env.DB.prepare(`
    SELECT consent_type,document_version,accepted_at
    FROM user_consents
    WHERE user_id=? AND revoked_at IS NULL
    ORDER BY accepted_at DESC
  `).bind(userId).all<any>()).results || [];
  const state: Record<string, { version: string; acceptedAt: string; current: boolean } | null> = {};
  for (const type of CONSENT_TYPES) {
    const row = rows.find((r: any) => r.consent_type === type);
    state[type] = row ? { version: row.document_version, acceptedAt: row.accepted_at, current: row.document_version === LEGAL_VERSIONS[type] } : null;
  }
  return state;
}

/** Termos e Política aceitos na versão atual? */
export async function legalPending(env: Env, userId: string) {
  const state = await consentState(env, userId);
  return !state.TERMS?.current || !state.PRIVACY?.current;
}

/** O aluno autorizou o uso dos dados de saúde (qualquer versão ainda não revogada)? */
export async function hasHealthConsent(env: Env, athleteUserId: string) {
  const row = await env.DB.prepare(`
    SELECT id FROM user_consents
    WHERE user_id=? AND consent_type='HEALTH_DATA' AND revoked_at IS NULL
    LIMIT 1
  `).bind(athleteUserId).first();
  return !!row;
}

const all = async (env: Env, sql: string, ...args: unknown[]) =>
  ((await env.DB.prepare(sql).bind(...args).all<any>()).results || []);

const parse = (value: unknown) => {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { return value; }
};

const jsonColumns = (rows: any[]) => rows.map((row) => {
  const out: any = {};
  for (const [key, value] of Object.entries(row)) out[key.replace(/_json$/, "")] = key.endsWith("_json") ? parse(value) : value;
  return out;
});

/** Cópia de todos os dados pessoais da pessoa (direito de acesso e portabilidade). */
export async function exportUserData(env: Env, userId: string) {
  const user = await env.DB.prepare(`
    SELECT id,email,first_name,last_name,birth_date,phone,status,created_at,updated_at,password_changed_at
    FROM users WHERE id=?
  `).bind(userId).first<any>();

  return {
    exportedAt: new Date().toISOString(),
    about: "Cópia dos seus dados pessoais no Duke Personal (LGPD, art. 18). Senha não é incluída: ela é guardada só em formato irreversível.",
    account: user,
    roles: (await all(env, `SELECT role FROM user_roles WHERE user_id=?`, userId)).map((r: any) => r.role),
    consents: await all(env, `SELECT consent_type,document_version,accepted_at,revoked_at,source FROM user_consents WHERE user_id=? ORDER BY accepted_at`, userId),
    athleteProfile: await env.DB.prepare(`SELECT display_name,city,state,bio,photo_url,updated_at FROM athlete_profiles WHERE user_id=?`).bind(userId).first(),
    trainerProfile: await env.DB.prepare(`SELECT * FROM trainer_profiles WHERE user_id=?`).bind(userId).first(),
    credentials: await all(env, `SELECT credential_type,credential_number,issuer,state_or_region,verification_status,created_at FROM professional_credentials WHERE trainer_user_id=?`, userId),
    relationships: await all(env, `
      SELECT r.id,r.status,r.requested_at,r.accepted_at,r.ended_at,r.end_reason,
        CASE WHEN r.athlete_user_id=? THEN 'ALUNO' ELSE 'PERSONAL' END my_role,
        CASE WHEN r.athlete_user_id=? THEN COALESCE(tp.display_name,tu.first_name||' '||tu.last_name) ELSE au.first_name||' '||au.last_name END other_person
      FROM athlete_trainer_relationships r
      JOIN users au ON au.id=r.athlete_user_id JOIN users tu ON tu.id=r.trainer_user_id
      LEFT JOIN trainer_profiles tp ON tp.user_id=r.trainer_user_id
      WHERE r.athlete_user_id=? OR r.trainer_user_id=?`, userId, userId, userId, userId),
    assessments: jsonColumns(await all(env, `SELECT * FROM assessments WHERE athlete_user_id=? ORDER BY assessment_date`, userId)),
    routines: jsonColumns(await all(env, `
      SELECT r.id,r.source,r.description,r.version_number,r.preferences_json,r.created_at,
        (SELECT json_group_array(json_object('dayOfWeek',s.day_of_week,'modality',s.modality,'sessionType',s.session_type,'details',json(s.details_json)))
         FROM sport_routine_sessions s WHERE s.routine_id=r.id) sessions_json
      FROM sport_routines r WHERE r.athlete_user_id=? ORDER BY r.version_number`, userId)),
    routineAndAssessmentRequests: jsonColumns(await all(env, `
      SELECT q.kind,q.status,q.response_json,q.created_at,q.submitted_at
      FROM intake_requests q JOIN athlete_trainer_relationships r ON r.id=q.relationship_id
      WHERE r.athlete_user_id=?`, userId)),
    trainingPlans: jsonColumns(await all(env, `
      SELECT p.id,p.title,p.status,p.duration_weeks,p.start_date,p.created_at,v.version_number,v.status version_status,v.content_json
      FROM training_plans p JOIN training_plan_versions v ON v.plan_id=p.id
      WHERE p.athlete_user_id=? ORDER BY p.created_at,v.version_number`, userId)),
    myTrainingAdjustments: jsonColumns(await all(env, `SELECT week_number,day_of_week,session_order,session_json,updated_at FROM training_session_overrides WHERE athlete_user_id=?`, userId)),
    nutritionPlans: jsonColumns(await all(env, `SELECT title,status,original_start_date,original_end_date,duration_weeks,content_json,created_at FROM nutrition_plans WHERE athlete_user_id=?`, userId)),
    messages: await all(env, `
      SELECT m.created_at,m.read_at,CASE WHEN m.sender_user_id=? THEN 'enviada' ELSE 'recebida' END direction,m.body
      FROM messages m WHERE m.sender_user_id=? OR m.recipient_user_id=? ORDER BY m.created_at`, userId, userId, userId),
    eventsCreated: await all(env, `SELECT title,description,location,starts_at,ends_at,canceled_at,created_at FROM events WHERE trainer_user_id=?`, userId),
    eventInvites: await all(env, `
      SELECT e.title,e.starts_at,i.status,i.responded_at FROM event_invites i JOIN events e ON e.id=i.event_id WHERE i.athlete_user_id=?`, userId),
    timeline: jsonColumns(await all(env, `SELECT event_type,title,description,event_date,metadata_json FROM timeline_events WHERE athlete_user_id=? ORDER BY event_date`, userId)),
    notifications: await all(env, `SELECT notification_type,title,body,created_at,read_at FROM notifications WHERE user_id=? ORDER BY created_at`, userId),
    accessLog: jsonColumns(await all(env, `SELECT action,created_at,metadata_json FROM audit_logs WHERE actor_user_id=? OR (entity_type='User' AND entity_id=?) ORDER BY created_at DESC LIMIT 500`, userId, userId)),
  };
}

/**
 * Exclusão definitiva a pedido da pessoa (LGPD art. 18, VI; regra das lojas).
 * Apaga os dados pessoais e de saúde; a linha em `users` fica anônima porque registros de
 * outras pessoas (ex.: avaliação que um Personal fez para outro aluno) apontam para ela.
 * O que o Personal prescreveu para outros alunos continua com esses alunos.
 */
export async function deleteUserData(env: Env, userId: string) {
  const anonymousHash = crypto.randomUUID() + crypto.randomUUID();
  await env.DB.batch([
    // Conversas, eventos e convites
    env.DB.prepare(`DELETE FROM messages WHERE sender_user_id=? OR recipient_user_id=?`).bind(userId, userId),
    env.DB.prepare(`DELETE FROM event_invites WHERE athlete_user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM events WHERE trainer_user_id=?`).bind(userId),
    // Dados do aluno: saúde, rotina, treino, alimentação, histórico
    env.DB.prepare(`DELETE FROM training_plans WHERE athlete_user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM plan_generation_runs WHERE athlete_user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM sport_routines WHERE athlete_user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM assessments WHERE athlete_user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM nutrition_plans WHERE athlete_user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM nutrition_notification_preferences WHERE user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM timeline_events WHERE athlete_user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM notifications WHERE user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM athlete_trainer_relationships WHERE athlete_user_id=?`).bind(userId),
    // Personal: vínculos com alunos terminam (o histórico fica com o aluno), perfil fica anônimo
    env.DB.prepare(`
      UPDATE athlete_trainer_relationships
      SET status='ENDED',ended_at=COALESCE(ended_at,CURRENT_TIMESTAMP),end_reason=COALESCE(end_reason,'TRAINER_ACCOUNT_CLOSED'),updated_at=CURRENT_TIMESTAMP
      WHERE trainer_user_id=? AND status IN ('PENDING','ACTIVE','TRANSITION')
    `).bind(userId),
    env.DB.prepare(`DELETE FROM professional_credentials WHERE trainer_user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM trainer_modalities WHERE trainer_user_id=?`).bind(userId),
    env.DB.prepare(`
      UPDATE trainer_profiles
      SET display_name='Personal (conta excluída)',photo_url=NULL,bio=NULL,city=NULL,state=NULL,
          years_experience=NULL,service_mode=NULL,service_region=NULL,education_level=NULL,degree_course=NULL,
          degree_institution=NULL,degree_status=NULL,postgraduate=NULL,
          profile_status='INACTIVE',effective_end_date=COALESCE(effective_end_date,DATE('now')),updated_at=CURRENT_TIMESTAMP
      WHERE user_id=?
    `).bind(userId),
    env.DB.prepare(`DELETE FROM athlete_profiles WHERE user_id=?`).bind(userId),
    // Conta
    env.DB.prepare(`DELETE FROM password_reset_requests WHERE user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM user_consents WHERE user_id=?`).bind(userId),
    env.DB.prepare(`DELETE FROM sessions WHERE user_id=?`).bind(userId),
    env.DB.prepare(`
      UPDATE users
      SET status='DELETED',deleted_at=CURRENT_TIMESTAMP,email='deleted+'||id||'@invalid.local',
          first_name='Conta',last_name='excluída',birth_date=NULL,phone=NULL,photo_url=NULL,
          password_hash=?,password_salt='deleted',updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).bind(anonymousHash, userId),
  ]);
}
