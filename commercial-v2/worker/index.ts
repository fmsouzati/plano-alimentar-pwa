import type { Env, Role, SessionUser } from "./types";
import { json, error, readJson } from "./http";
import { createSession, currentUser, destroyAllSessions, destroySession, hashPassword, requireRole, requireUser, verifyPassword } from "./auth";
import {
  HttpError, LIMITS, assertLoginNotLocked, assertSameOriginStrict, clientIp, enforceRateLimit,
  maybeCleanupRateLimits, passwordProblem, registerLoginFailure, safePhotoUrl, timingSafeEqualText, withSecurityHeaders,
} from "./security";
import {
  CONSENT_TYPES, LEGAL_VERSIONS, consentState, deleteUserData, exportUserData, hasHealthConsent,
  legalPending, recordConsent, revokeConsent, type ConsentType,
} from "./privacy";
import { estimateBodyComposition } from "./body-composition";
import { interpretRoutine } from "./ai/provider";
import { transcribeAudio } from "./ai/transcription";

const uuid = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();
const today = () => nowIso().slice(0, 10);

function localDateInTimeZone(timeZone = "America/Sao_Paulo") {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((x) => x.type === type)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function mondayOf(dateText: string) {
  const d = new Date(`${dateText.slice(0,10)}T12:00:00Z`);
  const day = d.getUTCDay();
  const shift = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - shift);
  return d.toISOString().slice(0,10);
}

function sundayOf(dateText: string) {
  const d = new Date(`${dateText.slice(0,10)}T12:00:00Z`);
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0,10);
}

function addDays(dateText: string, days: number) {
  const d = new Date(`${dateText.slice(0,10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0,10);
}

function diffDays(from: string, to: string) {
  const a = new Date(`${from.slice(0,10)}T12:00:00Z`).getTime();
  const b = new Date(`${to.slice(0,10)}T12:00:00Z`).getTime();
  return Math.floor((b - a) / 86400000);
}

function isoDayOfWeek(dateText: string) {
  const d = new Date(`${dateText.slice(0,10)}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

function ageYearsAt(birthDate:string|undefined|null,referenceDate=localDateInTimeZone()){
  if(!birthDate)return null;
  const [by,bm,bd]=birthDate.slice(0,10).split("-").map(Number);
  const [ry,rm,rd]=referenceDate.slice(0,10).split("-").map(Number);
  if(!by||!bm||!bd||!ry||!rm||!rd)return null;
  let age=ry-by;
  if(rm<bm||(rm===bm&&rd<bd))age-=1;
  return age>0?age:null;
}


const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";
const normalizeEmail = (value: unknown) => clean(value).toLowerCase();

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomOpaqueToken(size = 32) {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

async function hashOpaqueToken(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return bytesToBase64Url(new Uint8Array(digest));
}
const parseJson = <T>(value: string | null, fallback: T): T => {
  try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
};

function statusFrom(value: unknown) {
  return Number((value as any)?.status || 500);
}

function makePublicCode(firstName: string) {
  const base = firstName.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 8) || "TRAINER";
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  return `${base}-${suffix}`;
}

async function getRoles(env: Env, userId: string) {
  const result = await env.DB.prepare(
    `SELECT role FROM user_roles WHERE user_id=? ORDER BY role`
  ).bind(userId).all<{ role: Role }>();
  return result.results.map((x) => x.role);
}

// Acesso do Admin Master a dados de outra pessoa fica registrado (quem, quando, de quem).
async function auditAdminAccess(env: Env, actor: SessionUser, athleteUserId: string, kind: string) {
  await addAudit(env, actor.id, "ADMIN_ATHLETE_DATA_ACCESS", "User", athleteUserId, { kind });
}

async function canAccessAthlete(env: Env, actor: SessionUser, athleteUserId: string) {
  if (actor.id === athleteUserId) return true;
  if (actor.roles.includes("ADMIN_MASTER")) { await auditAdminAccess(env, actor, athleteUserId, "access"); return true; }
  if (!actor.roles.includes("PERSONAL_TRAINER")) return false;
  const rel = await env.DB.prepare(`
    SELECT id FROM athlete_trainer_relationships
    WHERE athlete_user_id=? AND trainer_user_id=? AND status IN ('ACTIVE','TRANSITION')
    ORDER BY created_at DESC LIMIT 1
  `).bind(athleteUserId, actor.id).first();
  return !!rel;
}

async function canProfessionallyWriteAthlete(env: Env, actor: SessionUser, athleteUserId: string) {
  if (actor.roles.includes("ADMIN_MASTER") && actor.id !== athleteUserId) { await auditAdminAccess(env, actor, athleteUserId, "write"); return true; }
  if (actor.roles.includes("ADMIN_MASTER")) return true;
  if (actor.id === athleteUserId) return false;
  if (!actor.roles.includes("PERSONAL_TRAINER")) return false;
  const rel = await env.DB.prepare(`
    SELECT id FROM athlete_trainer_relationships
    WHERE athlete_user_id=? AND trainer_user_id=? AND status IN ('ACTIVE','TRANSITION')
    ORDER BY created_at DESC LIMIT 1
  `).bind(athleteUserId, actor.id).first();
  return !!rel;
}

async function canReadAthlete(env: Env, actor: SessionUser, athleteUserId: string) {
  if (actor.id === athleteUserId) return true;
  if (actor.roles.includes("ADMIN_MASTER")) { await auditAdminAccess(env, actor, athleteUserId, "read"); return true; }
  if (!actor.roles.includes("PERSONAL_TRAINER")) return false;
  const rel = await env.DB.prepare(`
    SELECT id FROM athlete_trainer_relationships
    WHERE athlete_user_id=? AND trainer_user_id=? AND status IN ('PENDING','ACTIVE','TRANSITION')
    ORDER BY created_at DESC LIMIT 1
  `).bind(athleteUserId, actor.id).first();
  return !!rel;
}

async function addTimeline(
  env: Env,
  athleteUserId: string,
  eventType: string,
  title: string,
  description: string,
  entityType?: string,
  entityId?: string,
  metadata: unknown = {}
) {
  await env.DB.prepare(`
    INSERT INTO timeline_events
    (id,athlete_user_id,event_type,title,description,event_date,entity_type,entity_id,metadata_json)
    VALUES (?,?,?,?,?,?,?,?,?)
  `).bind(
    uuid(), athleteUserId, eventType, title, description, localDateInTimeZone(),
    entityType || null, entityId || null, JSON.stringify(metadata)
  ).run();
}

async function addAudit(
  env: Env,
  actorUserId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: unknown = {}
) {
  await env.DB.prepare(`
    INSERT INTO audit_logs
    (id,actor_user_id,action,entity_type,entity_id,metadata_json)
    VALUES (?,?,?,?,?,?)
  `).bind(uuid(), actorUserId, action, entityType, entityId, JSON.stringify(metadata)).run();
}


async function notifyTrainerExit(env: Env, trainerUserId: string) {
  const trainer = await env.DB.prepare(`
    SELECT
      u.first_name,u.last_name,
      COALESCE(tp.display_name,u.first_name||' '||u.last_name) display_name
    FROM users u
    LEFT JOIN trainer_profiles tp ON tp.user_id=u.id
    WHERE u.id=?
  `).bind(trainerUserId).first<any>();

  const relationships = await env.DB.prepare(`
    SELECT r.id,r.athlete_user_id
    FROM athlete_trainer_relationships r
    JOIN users athlete ON athlete.id=r.athlete_user_id
    WHERE r.trainer_user_id=?
      AND r.status IN ('ACTIVE','TRANSITION')
      AND athlete.status='ACTIVE'
  `).bind(trainerUserId).all<any>();

  const trainerName = trainer?.display_name || "Seu Personal";

  for (const relationship of relationships.results) {
    const notificationId = uuid();
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO notifications
        (id,user_id,notification_type,title,body,action_url)
        VALUES (?,?,?,?,?,?)
      `).bind(
        notificationId,
        relationship.athlete_user_id,
        "TRAINER_ACCOUNT_CLOSED",
        "Seu Personal encerrou o acompanhamento",
        `${trainerName} não está mais atendendo pela plataforma. Seu plano, avaliações e histórico continuam disponíveis.`,
        "/app/directory"
      ),
      env.DB.prepare(`
        INSERT INTO timeline_events
        (id,athlete_user_id,event_type,title,description,event_date,entity_type,entity_id,metadata_json)
        VALUES (?,?,?,?,?,?,?,?,?)
      `).bind(
        uuid(),
        relationship.athlete_user_id,
        "TRAINER_ACCOUNT_CLOSED",
        "Acompanhamento encerrado",
        `${trainerName} encerrou o atendimento pela plataforma. Seu histórico e seus treinos continuam com você.`,
        localDateInTimeZone(),
        "AthleteTrainerRelationship",
        relationship.id,
        JSON.stringify({trainerUserId,trainerName,notificationId})
      )
    ]);
  }
}

async function getLatestRoutine(env: Env, athleteUserId: string) {
  const routine = await env.DB.prepare(`
    SELECT * FROM sport_routines
    WHERE athlete_user_id=?
    ORDER BY version_number DESC LIMIT 1
  `).bind(athleteUserId).first<any>();

  if (!routine) return null;

  const sessions = await env.DB.prepare(`
    SELECT day_of_week,order_in_day,modality,session_type,details_json
    FROM sport_routine_sessions
    WHERE routine_id=?
    ORDER BY day_of_week,order_in_day
  `).bind(routine.id).all<any>();

  return {
    id: routine.id,
    source: routine.source,
    description: routine.description,
    preferences: parseJson(routine.preferences_json, {}),
    versionNumber: routine.version_number,
    createdAt: routine.created_at,
    sessions: sessions.results.map((s) => ({
      dayOfWeek: s.day_of_week,
      orderInDay: s.order_in_day,
      modality: s.modality,
      sessionType: s.session_type,
      details: parseJson(s.details_json, {}),
    })),
  };
}

async function route(request: Request, env: Env): Promise<Response> {
  assertSameOriginStrict(request);
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  const ip = clientIp(request);

  // Gravações em excesso vindas do mesmo endereço (abuso ou robô).
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    await enforceRateLimit(env, LIMITS.writesPerIp(ip));
  }

  if (method === "GET" && path === "/api/health") {
    return json({ ok: true, env: env.APP_ENV, at: nowIso() });
  }

  // AUTH --------------------------------------------------------------------
  if (method === "POST" && path === "/api/auth/register") {
    const body = await readJson<any>(request);
    const firstName = clean(body.firstName);
    const lastName = clean(body.lastName);
    const email = normalizeEmail(body.email);
    const password = clean(body.password);
    const role = body.role as Role;
    await enforceRateLimit(env, LIMITS.registerPerIp(ip), "Muitos cadastros feitos desta rede. Aguarde um pouco e tente de novo.");

    if (!firstName || !lastName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
      return error("Preencha nome, sobrenome e um e-mail válido.", 422);
    }
    if (firstName.length > 80 || lastName.length > 80) return error("Nome e sobrenome podem ter até 80 caracteres.", 422);
    const registerPasswordProblem = passwordProblem(password);
    if (registerPasswordProblem) return error(registerPasswordProblem, 422);
    if (body.acceptLegal !== true) return error("Para criar a conta, leia e aceite os Termos de Uso e a Política de Privacidade.", 422);
    if (!["ALUNO", "PERSONAL_TRAINER"].includes(role)) return error("Papel inválido.", 422);
    const phone = String(body.phone ?? "").replace(/\D/g, "");
    if (phone && (phone.length < 10 || phone.length > 13)) return error("Informe um telefone válido com DDD.", 422);

    const exists = await env.DB.prepare(`SELECT id FROM users WHERE email=?`).bind(email).first();
    if (exists) return error("Já existe uma conta com este e-mail.", 409);

    const userId = uuid();
    const { salt, hash } = await hashPassword(password);

    const statements = [
      env.DB.prepare(`
        INSERT INTO users
        (id,email,password_hash,password_salt,first_name,last_name,birth_date,phone)
        VALUES (?,?,?,?,?,?,?,?)
      `).bind(userId, email, hash, salt, firstName, lastName, clean(body.birthDate) || null, phone || null),
      env.DB.prepare(`INSERT INTO user_roles (user_id,role) VALUES (?,?)`).bind(userId, role),
    ];

    if (role === "ALUNO") {
      statements.push(
        env.DB.prepare(`
          INSERT INTO athlete_profiles (user_id,display_name,city,state)
          VALUES (?,?,?,?)
        `).bind(userId, `${firstName} ${lastName}`, clean(body.city) || null, clean(body.state) || null)
      );
    } else {
      statements.push(
        env.DB.prepare(`INSERT INTO user_roles (user_id,role) VALUES (?,'ALUNO')`).bind(userId),
        env.DB.prepare(`
          INSERT INTO trainer_profiles (user_id,public_code,display_name,city,state)
          VALUES (?,?,?,?,?)
        `).bind(userId, makePublicCode(firstName), `${firstName} ${lastName}`, clean(body.city) || null, clean(body.state) || null),
        env.DB.prepare(`
          INSERT INTO athlete_profiles (user_id,display_name,city,state)
          VALUES (?,?,?,?)
        `).bind(userId, `${firstName} ${lastName}`, clean(body.city) || null, clean(body.state) || null)
      );
    }

    await env.DB.batch(statements);
    await recordConsent(env, userId, "TERMS", "REGISTER");
    await recordConsent(env, userId, "PRIVACY", "REGISTER");
    await addAudit(env, userId, "USER_REGISTERED", "User", userId, { role, terms: LEGAL_VERSIONS.TERMS, privacy: LEGAL_VERSIONS.PRIVACY });
    const cookie = await createSession(env, request, userId);

    return json({
      user: {
        id: userId,
        email,
        firstName,
        lastName,
        roles: role === "PERSONAL_TRAINER" ? ["ALUNO", "PERSONAL_TRAINER"] : [role],
      },
    }, 201, { "set-cookie": cookie });
  }

  if (method === "POST" && path === "/api/auth/login") {
    const body = await readJson<any>(request);
    const email = normalizeEmail(body.email);
    const password = clean(body.password);
    await enforceRateLimit(env, LIMITS.loginPerIp(ip));
    await assertLoginNotLocked(env, email);

    const row = await env.DB.prepare(`
      SELECT id,email,password_hash,password_salt,first_name,last_name,status
      FROM users WHERE email=?
    `).bind(email).first<any>();

    // Sem conta: calcula um hash do mesmo jeito, para o tempo de resposta não revelar se o e-mail existe.
    const passwordOk = row
      ? await verifyPassword(password, row.password_salt, row.password_hash)
      : (await hashPassword(password || "x"), false);

    if (!row || row.status !== "ACTIVE" || !passwordOk) {
      await registerLoginFailure(env, email);
      await addAudit(env, row?.id || null, "LOGIN_FAILED", "User", row?.id || null, { reason: row ? (passwordOk ? "inactive" : "password") : "unknown_email" });
      return error("E-mail ou senha inválidos.", 401);
    }
    await addAudit(env, row.id, "LOGIN_SUCCEEDED", "User", row.id);

    const cookie = await createSession(env, request, row.id);
    return json({
      user: {
        id: row.id,
        email: row.email,
        firstName: row.first_name,
        lastName: row.last_name,
        roles: await getRoles(env, row.id),
      },
    }, 200, { "set-cookie": cookie });
  }

  if (method === "POST" && path === "/api/auth/password-reset/request") {
    const body = await readJson<any>(request);
    const email = normalizeEmail(body.email);
    await enforceRateLimit(env, LIMITS.resetRequestPerIp(ip));

    if (email.includes("@")) {
      await enforceRateLimit(env, LIMITS.resetRequestPerEmail(email), "Já recebemos pedidos para este e-mail. Aguarde um pouco antes de pedir de novo.");
      const user = await env.DB.prepare(`
        SELECT id FROM users WHERE email=? AND status='ACTIVE'
      `).bind(email).first<any>();

      if (user) {
        await env.DB.batch([
          env.DB.prepare(`
            UPDATE password_reset_requests
            SET status='CANCELLED'
            WHERE user_id=? AND status IN ('PENDING','APPROVED')
          `).bind(user.id),
          env.DB.prepare(`
            INSERT INTO password_reset_requests (id,user_id,status)
            VALUES (?,?,'PENDING')
          `).bind(uuid(),user.id),
        ]);
      }
    }

    return json({
      ok:true,
      message:"Se existir uma conta ativa com este e-mail, a solicitação de recuperação foi registrada."
    });
  }

  if (method === "POST" && path === "/api/auth/password-reset/confirm") {
    const body = await readJson<any>(request);
    const token = clean(body.token);
    const newPassword = clean(body.newPassword);

    await enforceRateLimit(env, LIMITS.resetConfirmPerIp(ip));
    if (!token) return error("Link de recuperação inválido.", 422);
    const resetPasswordProblem = passwordProblem(newPassword);
    if (resetPasswordProblem) return error(resetPasswordProblem, 422);

    const tokenHash = await hashOpaqueToken(token);
    const reset = await env.DB.prepare(`
      SELECT pr.id,pr.user_id,pr.expires_at,u.status
      FROM password_reset_requests pr
      JOIN users u ON u.id=pr.user_id
      WHERE pr.token_hash=? AND pr.status='APPROVED'
      LIMIT 1
    `).bind(tokenHash).first<any>();

    if (!reset || reset.status !== "ACTIVE") return error("Este link de recuperação é inválido ou já foi utilizado.", 400);
    if (!reset.expires_at || new Date(reset.expires_at).getTime() <= Date.now()) {
      await env.DB.prepare(`UPDATE password_reset_requests SET status='EXPIRED' WHERE id=?`).bind(reset.id).run();
      return error("Este link de recuperação expirou. Solicite um novo.", 400);
    }

    const next = await hashPassword(newPassword);
    await env.DB.batch([
      env.DB.prepare(`
        UPDATE users
        SET password_hash=?,password_salt=?,password_changed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP
        WHERE id=?
      `).bind(next.hash,next.salt,reset.user_id),
      env.DB.prepare(`DELETE FROM sessions WHERE user_id=?`).bind(reset.user_id),
      env.DB.prepare(`
        UPDATE password_reset_requests
        SET status='USED',used_at=CURRENT_TIMESTAMP
        WHERE id=?
      `).bind(reset.id),
      env.DB.prepare(`
        UPDATE password_reset_requests
        SET status='CANCELLED'
        WHERE user_id=? AND id<>? AND status IN ('PENDING','APPROVED')
      `).bind(reset.user_id,reset.id),
    ]);

    await addAudit(env,reset.user_id,"PASSWORD_RESET","User",reset.user_id,{method:"reset_link"});
    return json({ok:true});
  }

  if (method === "POST" && path === "/api/auth/logout") {
    const cookie = await destroySession(env, request);
    return json({ ok: true }, 200, { "set-cookie": cookie });
  }

  if (method === "POST" && path === "/api/auth/logout-all") {
    const user = await requireUser(env, request);
    const cookie = await destroyAllSessions(env, request, user.id);
    await addAudit(env, user.id, "LOGOUT_ALL_DEVICES", "User", user.id);
    return json({ ok: true }, 200, { "set-cookie": cookie });
  }

  if (method === "GET" && path === "/api/auth/me") {
    const me = await currentUser(env, request);
    if (!me) return json({ user: null });
    return json({ user: { ...me, legalPending: await legalPending(env, me.id) } });
  }

  // PRIVACIDADE (iteração 46) ------------------------------------------------
  if (method === "GET" && path === "/api/privacy") {
    const user = await requireUser(env, request);
    return json({ versions: LEGAL_VERSIONS, consents: await consentState(env, user.id) });
  }

  if (method === "POST" && path === "/api/privacy/consents") {
    const user = await requireUser(env, request);
    const body = await readJson<any>(request);
    const types: ConsentType[] = (Array.isArray(body.types) ? body.types : [body.type]).filter((t: any) => CONSENT_TYPES.includes(t));
    if (!types.length) return error("Tipo de autorização inválido.", 422);
    if (body.accepted === false) {
      if (types.some((t) => t !== "HEALTH_DATA")) return error("Para deixar de aceitar os Termos ou a Política, exclua a conta em Perfil > Conta e privacidade.", 422);
      await revokeConsent(env, user.id, "HEALTH_DATA");
      await addAudit(env, user.id, "CONSENT_REVOKED", "User", user.id, { type: "HEALTH_DATA" });
      return json({ ok: true, consents: await consentState(env, user.id) });
    }
    if (body.accepted !== true) return error("Confirme a autorização.", 422);
    for (const type of types) {
      await revokeConsent(env, user.id, type);
      await recordConsent(env, user.id, type, "APP");
    }
    await addAudit(env, user.id, "CONSENT_ACCEPTED", "User", user.id, { types, versions: types.map((t) => LEGAL_VERSIONS[t]) });
    return json({ ok: true, consents: await consentState(env, user.id) });
  }

  if (method === "GET" && path === "/api/account/export") {
    const user = await requireUser(env, request);
    await enforceRateLimit(env, { bucket: `export:${user.id}`, limit: 5, windowSeconds: 60 * 60 }, "Você já baixou seus dados algumas vezes agora. Aguarde um pouco e tente de novo.");
    const data = await exportUserData(env, user.id);
    await addAudit(env, user.id, "DATA_EXPORTED", "User", user.id);
    return json(data, 200, { "content-disposition": `attachment; filename="duke-personal-meus-dados-${localDateInTimeZone()}.json"` });
  }

  if (method === "POST" && path === "/api/admin/bootstrap/create-account") {
    await enforceRateLimit(env, LIMITS.bootstrapPerIp(ip));
    if (!env.BOOTSTRAP_ADMIN_SECRET) return error("BOOTSTRAP_ADMIN_SECRET não configurada.", 503);
    if (!timingSafeEqualText(request.headers.get("x-bootstrap-secret") || "", env.BOOTSTRAP_ADMIN_SECRET)) {
      await addAudit(env, null, "ADMIN_BOOTSTRAP_DENIED", "System", null, {});
      return error("Segredo inválido.", 403);
    }

    const body = await readJson<any>(request);
    const firstName = clean(body.firstName) || "Admin";
    const lastName = clean(body.lastName) || "Master";
    const email = normalizeEmail(body.email);
    const password = clean(body.password);

    if (!email.includes("@") || passwordProblem(password)) {
      return error("Informe um e-mail válido e uma senha com pelo menos 10 caracteres, com letras e números.", 422);
    }

    const exists = await env.DB.prepare(`SELECT id FROM users WHERE email=?`).bind(email).first();
    if (exists) return error("Já existe uma conta com este e-mail.", 409);

    const userId = uuid();
    const { salt, hash } = await hashPassword(password);

    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO users
        (id,email,password_hash,password_salt,first_name,last_name,status)
        VALUES (?,?,?,?,?,?,'ACTIVE')
      `).bind(userId, email, hash, salt, firstName, lastName),
      env.DB.prepare(`INSERT INTO user_roles (user_id,role) VALUES (?,'ADMIN_MASTER')`).bind(userId),
    ]);

    await addAudit(env, userId, "ADMIN_ACCOUNT_CREATED", "User", userId, { bootstrap: true });
    return json({ ok: true, userId, email, roles: ["ADMIN_MASTER"] }, 201);
  }


  if (method === "GET" && path === "/api/admin/password-resets") {
    const admin = await requireUser(env, request);
    requireRole(admin, "ADMIN_MASTER");

    await env.DB.prepare(`
      UPDATE password_reset_requests
      SET status='EXPIRED'
      WHERE status='APPROVED' AND expires_at IS NOT NULL AND expires_at<=?
    `).bind(nowIso()).run();

    const result = await env.DB.prepare(`
      SELECT pr.id,pr.status,pr.requested_at,pr.approved_at,pr.expires_at,
             u.id user_id,u.email,u.first_name,u.last_name
      FROM password_reset_requests pr
      JOIN users u ON u.id=pr.user_id
      WHERE pr.status IN ('PENDING','APPROVED') AND u.status='ACTIVE'
      ORDER BY pr.requested_at DESC
      LIMIT 50
    `).all<any>();

    return json({requests:result.results});
  }

  const passwordResetLinkMatch = path.match(/^\/api\/admin\/password-resets\/([^/]+)\/link$/);
  if (method === "POST" && passwordResetLinkMatch) {
    const admin = await requireUser(env, request);
    requireRole(admin, "ADMIN_MASTER");
    const requestId = passwordResetLinkMatch[1];

    const reset = await env.DB.prepare(`
      SELECT pr.id,pr.user_id,pr.status,u.email,u.status user_status
      FROM password_reset_requests pr
      JOIN users u ON u.id=pr.user_id
      WHERE pr.id=? AND pr.status IN ('PENDING','APPROVED')
    `).bind(requestId).first<any>();

    if (!reset || reset.user_status !== "ACTIVE") return error("Solicitação de recuperação não encontrada.",404);

    const token = randomOpaqueToken();
    const tokenHash = await hashOpaqueToken(token);
    const expiresAt = new Date(Date.now()+30*60*1000).toISOString();

    await env.DB.prepare(`
      UPDATE password_reset_requests
      SET status='APPROVED',token_hash=?,expires_at=?,approved_at=CURRENT_TIMESTAMP,approved_by_user_id=?
      WHERE id=?
    `).bind(tokenHash,expiresAt,admin.id,requestId).run();

    await addAudit(env,admin.id,"PASSWORD_RESET_LINK_CREATED","User",reset.user_id,{requestId});
    const resetUrl = new URL(`/reset-password?token=${encodeURIComponent(token)}`, request.url).toString();
    return json({ok:true,resetUrl,expiresAt,email:reset.email});
  }

  if (method === "GET" && path === "/api/admin/users") {
    const user = await requireUser(env, request);
    requireRole(user, "ADMIN_MASTER");
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const status = (url.searchParams.get("status") || "ACTIVE").trim().toUpperCase();
    if (!["ACTIVE","SUSPENDED","DELETED","ALL"].includes(status)) return error("Status inválido.", 422);

    const result = await env.DB.prepare(`
      SELECT
        u.id,u.email,u.first_name,u.last_name,u.status,u.created_at,u.deleted_at,u.photo_url,
        GROUP_CONCAT(DISTINCT ur.role) roles,
        ap.city athlete_city,ap.state athlete_state,ap.photo_url athlete_photo,
        tp.city trainer_city,tp.state trainer_state,tp.public_code,tp.photo_url trainer_photo,tp.profile_status
      FROM users u
      LEFT JOIN user_roles ur ON ur.user_id=u.id
      LEFT JOIN athlete_profiles ap ON ap.user_id=u.id
      LEFT JOIN trainer_profiles tp ON tp.user_id=u.id
      WHERE
        (?='ALL' OR u.status=?)
        AND (?='' OR LOWER(u.email) LIKE '%'||?||'%' OR LOWER(u.first_name||' '||u.last_name) LIKE '%'||?||'%')
      GROUP BY u.id
      ORDER BY
        CASE u.status WHEN 'ACTIVE' THEN 1 WHEN 'SUSPENDED' THEN 2 ELSE 3 END,
        u.created_at DESC
      LIMIT 250
    `).bind(status,status,q,q,q).all<any>();

    return json({
      users: result.results.map((row) => ({
        ...row,
        roles: row.roles ? String(row.roles).split(',') : [],
        city: row.athlete_city || row.trainer_city || null,
        state: row.athlete_state || row.trainer_state || null,
        photoUrl: row.trainer_photo || row.athlete_photo || row.photo_url || null,
      }))
    });
  }

  const adminStatusRoute = path.match(/^\/api\/admin\/users\/([^/]+)\/status$/);
  if (method === "POST" && adminStatusRoute) {
    const actor = await requireUser(env, request);
    requireRole(actor, "ADMIN_MASTER");
    const targetId = adminStatusRoute[1];
    const body = await readJson<any>(request);
    const action = clean(body.action).toUpperCase();

    if (!["SUSPEND","REACTIVATE","CLOSE"].includes(action)) return error("Ação administrativa inválida.", 422);
    if (targetId === actor.id && action !== "REACTIVATE") return error("Você não pode suspender ou encerrar a própria conta administrativa.", 409);

    const target = await env.DB.prepare(`
      SELECT id,email,first_name,last_name,status FROM users WHERE id=?
    `).bind(targetId).first<any>();
    if (!target) return error("Conta não encontrada.", 404);

    const targetRoles = await getRoles(env,targetId);
    if (targetRoles.includes("ADMIN_MASTER") && ["SUSPEND","CLOSE"].includes(action)) {
      const activeAdmins = await env.DB.prepare(`
        SELECT COUNT(DISTINCT u.id) total
        FROM users u
        JOIN user_roles ur ON ur.user_id=u.id AND ur.role='ADMIN_MASTER'
        WHERE u.status='ACTIVE'
      `).first<any>();
      if (Number(activeAdmins?.total||0) <= 1) {
        return error("O último Admin Master ativo não pode ser suspenso ou encerrado.", 409);
      }
    }

    if (action === "SUSPEND") {
      if (target.status !== "ACTIVE") return error("Somente contas ativas podem ser suspensas.", 409);
      await env.DB.batch([
        env.DB.prepare(`UPDATE users SET status='SUSPENDED',updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(targetId),
        env.DB.prepare(`DELETE FROM sessions WHERE user_id=?`).bind(targetId),
      ]);
      await addAudit(env, actor.id, "ADMIN_USER_SUSPENDED", "User", targetId, { previousStatus: target.status });
      return json({ok:true,status:"SUSPENDED"});
    }

    if (action === "REACTIVATE") {
      if (target.status !== "SUSPENDED") return error("Somente contas suspensas podem ser reativadas.", 409);
      await env.DB.prepare(`UPDATE users SET status='ACTIVE',updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(targetId).run();
      await addAudit(env, actor.id, "ADMIN_USER_REACTIVATED", "User", targetId);
      return json({ok:true,status:"ACTIVE"});
    }

    if (target.status === "DELETED") return error("Esta conta já está encerrada.", 409);

    if (targetRoles.includes("PERSONAL_TRAINER")) {
      await notifyTrainerExit(env,targetId);
    }

    await env.DB.batch([
      env.DB.prepare(`
        UPDATE users
        SET status='DELETED',
            deleted_at=CURRENT_TIMESTAMP,
            email='deleted+'||id||'@invalid.local',
            updated_at=CURRENT_TIMESTAMP
        WHERE id=?
      `).bind(targetId),
      env.DB.prepare(`DELETE FROM sessions WHERE user_id=?`).bind(targetId),
      env.DB.prepare(`
        UPDATE athlete_trainer_relationships
        SET status='ENDED',
            ended_at=CURRENT_TIMESTAMP,
            end_reason=CASE
              WHEN trainer_user_id=? THEN 'TRAINER_ACCOUNT_CLOSED'
              ELSE 'ADMIN_ACCOUNT_CLOSED'
            END,
            updated_at=CURRENT_TIMESTAMP
        WHERE (athlete_user_id=? OR trainer_user_id=?)
          AND status IN ('PENDING','ACTIVE','TRANSITION')
      `).bind(targetId,targetId,targetId),
      env.DB.prepare(`
        UPDATE trainer_profiles
        SET profile_status='INACTIVE',effective_end_date=COALESCE(effective_end_date,DATE('now')),updated_at=CURRENT_TIMESTAMP
        WHERE user_id=?
      `).bind(targetId),
    ]);

    await addAudit(env, actor.id, "ADMIN_USER_CLOSED", "User", targetId, {
      previousStatus: target.status,
      roles: targetRoles,
    });
    return json({ok:true,status:"DELETED"});
  }

  // DASHBOARD ---------------------------------------------------------------
  if (method === "GET" && path === "/api/dashboard") {
    const user = await requireUser(env, request);
    const payload: any = { user };

    if (user.roles.includes("ALUNO")) {
      payload.latestAssessment = await env.DB.prepare(`
        SELECT * FROM assessments
        WHERE athlete_user_id=?
        ORDER BY assessment_date DESC,created_at DESC LIMIT 1
      `).bind(user.id).first();


      payload.latestPlan = await env.DB.prepare(`
        SELECT
          p.id,p.title,p.status,p.duration_weeks,v.id current_version_id,p.created_at,p.start_date,
          v.version_number,v.status version_status,v.content_json
        FROM training_plans p
        JOIN training_plan_versions v ON v.id=(SELECT id FROM training_plan_versions WHERE plan_id=p.id AND status='PUBLISHED' ORDER BY version_number DESC LIMIT 1)
        WHERE p.athlete_user_id=? AND p.status='ACTIVE'
        ORDER BY p.created_at DESC,p.rowid DESC LIMIT 1
      `).bind(user.id).first<any>();

      if (payload.latestPlan) {
        const plan = payload.latestPlan;
        const content = parseJson<any>(plan.content_json, null);
        const durationWeeks = Math.max(1, Number(content?.durationWeeks || plan.duration_weeks || 1));
        const cycleStart = sundayOf(plan.start_date || String(plan.created_at).slice(0,10));
        const localToday = localDateInTimeZone();
        const elapsedDays = diffDays(cycleStart, localToday);
        const currentWeek = Math.min(durationWeeks, Math.max(1, Math.floor(Math.max(0, elapsedDays) / 7) + 1));
        const weekStart = addDays(cycleStart, (currentWeek - 1) * 7);
        const weekEnd = addDays(weekStart, 6);
        const dayOfWeek = isoDayOfWeek(localToday);
        const week = content?.weeks?.find((w: any) => Number(w.weekNumber) === currentWeek) || null;
        const sessions = Array.isArray(week?.sessions) ? week.sessions : [];
        const todaySessions = sessions.filter((s: any) => Number(s.dayOfWeek) === dayOfWeek);
        const modalities = Array.from(new Set(
          (content?.weeks?.[0]?.sessions || [])
            .map((s: any) => s.modality)
            .filter((m: string) => m && m !== "Descanso")
        ));
        const phase = content?.phases?.find((x: any) => currentWeek >= x.startWeek && currentWeek <= x.endWeek) || null;

        payload.cycle = {
          currentWeek,
          durationWeeks,
          progressPct: Math.round((currentWeek / durationWeeks) * 1000) / 10,
          weekStart,
          weekEnd,
          today: localToday,
          todayDayOfWeek: dayOfWeek,
          todaySessions,
          weekSessions: sessions,
          phase,
          modalities,
          identityTitle: modalities.length > 1 ? "Atleta Híbrido" : "Atleta em Evolução",
        };

        delete payload.latestPlan.content_json;
      }

      payload.relationship = await env.DB.prepare(`
        SELECT r.*,tp.display_name trainer_name,tp.public_code trainer_code,tp.photo_url trainer_photo,
          CASE WHEN r.status IN ('ACTIVE','TRANSITION') THEN trainer_user.phone END trainer_phone
        FROM athlete_trainer_relationships r
        JOIN trainer_profiles tp ON tp.user_id=r.trainer_user_id
        JOIN users trainer_user ON trainer_user.id=r.trainer_user_id
        WHERE r.athlete_user_id=?
          AND r.status IN ('PENDING','ACTIVE','TRANSITION')
          AND trainer_user.status='ACTIVE'
          AND tp.profile_status IN ('ACTIVE','TRANSITION')
        ORDER BY r.created_at DESC LIMIT 1
      `).bind(user.id).first();

      payload.continuityNotice = payload.relationship ? null : await env.DB.prepare(`
        SELECT id,title,body,action_url,created_at
        FROM notifications
        WHERE user_id=?
          AND notification_type='TRAINER_ACCOUNT_CLOSED'
          AND read_at IS NULL
          AND created_at >= datetime('now','-7 days')
        ORDER BY created_at DESC
        LIMIT 1
      `).bind(user.id).first();

      payload.relationshipDecisionNotice = await env.DB.prepare(`
        SELECT id,notification_type,title,body,action_url,created_at
        FROM notifications
        WHERE user_id=?
          AND notification_type IN ('TRAINER_LINK_ACCEPTED','TRAINER_LINK_REJECTED')
          AND read_at IS NULL
          AND created_at >= datetime('now','-7 days')
        ORDER BY created_at DESC
        LIMIT 1
      `).bind(user.id).first();
    }

    if (user.roles.includes("PERSONAL_TRAINER")) {
      payload.pendingRelationships = await env.DB.prepare(`
        SELECT r.id,r.athlete_user_id,r.requested_at,u.first_name,u.last_name,ap.city,ap.state,COALESCE(NULLIF(ap.photo_url,''),u.photo_url) photo_url
        FROM athlete_trainer_relationships r
        JOIN users u ON u.id=r.athlete_user_id
        LEFT JOIN athlete_profiles ap ON ap.user_id=r.athlete_user_id
        WHERE r.trainer_user_id=? AND r.status='PENDING' AND u.status='ACTIVE'
        ORDER BY r.requested_at DESC
      `).bind(user.id).all();

      payload.activeAthletes = await env.DB.prepare(`
        SELECT
          r.id,r.athlete_user_id,u.first_name,u.last_name,ap.city,ap.state,COALESCE(NULLIF(ap.photo_url,''),u.photo_url) photo_url,
          (
            SELECT a.assessment_date
            FROM assessments a
            WHERE a.athlete_user_id=r.athlete_user_id
            ORDER BY a.assessment_date DESC,a.created_at DESC LIMIT 1
          ) latest_assessment_date,
          (
            SELECT p.status
            FROM training_plans p
            WHERE p.athlete_user_id=r.athlete_user_id
            ORDER BY p.created_at DESC LIMIT 1
          ) plan_status,
          (SELECT COUNT(*) FROM intake_requests q WHERE q.relationship_id=r.id AND q.status='PENDING') pending_intakes,
          (SELECT COUNT(*) FROM intake_requests q WHERE q.relationship_id=r.id AND q.kind='ROUTINE' AND q.status='SUBMITTED') routine_received,
          (SELECT COUNT(*) FROM assessments a WHERE a.athlete_user_id=r.athlete_user_id AND a.record_status='ACTIVE' AND a.assessment_scope='FULL') assessment_received
        FROM athlete_trainer_relationships r
        JOIN users u ON u.id=r.athlete_user_id
        LEFT JOIN athlete_profiles ap ON ap.user_id=r.athlete_user_id
        WHERE r.trainer_user_id=? AND r.status IN ('ACTIVE','TRANSITION') AND u.status='ACTIVE'
        ORDER BY u.first_name,u.last_name
      `).bind(user.id).all();
    }

    if(user.roles.includes("PERSONAL_TRAINER")){
      payload.inactiveAthletes=await env.DB.prepare(`SELECT u.id athlete_user_id,u.first_name,u.last_name,COALESCE(NULLIF(ap.photo_url,''),u.photo_url) photo_url FROM users u LEFT JOIN athlete_profiles ap ON ap.user_id=u.id WHERE u.status='ACTIVE' AND EXISTS(SELECT 1 FROM athlete_trainer_relationships r WHERE r.athlete_user_id=u.id AND r.trainer_user_id=? AND r.status='ENDED') AND NOT EXISTS(SELECT 1 FROM athlete_trainer_relationships r WHERE r.athlete_user_id=u.id AND r.trainer_user_id=? AND r.status IN ('ACTIVE','TRANSITION')) ORDER BY u.first_name,u.last_name`).bind(user.id,user.id).all();
    }

    if (user.roles.includes("ADMIN_MASTER")) {
      payload.adminMetrics = {
        users: (await env.DB.prepare(`SELECT COUNT(*) total FROM users WHERE status='ACTIVE'`).first<any>())?.total || 0,
        athletes: (await env.DB.prepare(`
          SELECT COUNT(DISTINCT ur.user_id) total
          FROM user_roles ur JOIN users u ON u.id=ur.user_id
          WHERE ur.role='ALUNO' AND u.status='ACTIVE'
        `).first<any>())?.total || 0,
        trainers: (await env.DB.prepare(`
          SELECT COUNT(DISTINCT ur.user_id) total
          FROM user_roles ur JOIN users u ON u.id=ur.user_id
          WHERE ur.role='PERSONAL_TRAINER' AND u.status='ACTIVE'
        `).first<any>())?.total || 0,
        activeLinks: (await env.DB.prepare(`
          SELECT COUNT(*) total
          FROM athlete_trainer_relationships r
          JOIN users a ON a.id=r.athlete_user_id
          JOIN users tr ON tr.id=r.trainer_user_id
          WHERE r.status='ACTIVE' AND a.status='ACTIVE' AND tr.status='ACTIVE'
        `).first<any>())?.total || 0,
        activePlans: (await env.DB.prepare(`
          SELECT COUNT(*) total
          FROM training_plans p JOIN users u ON u.id=p.athlete_user_id
          WHERE p.status='ACTIVE' AND u.status='ACTIVE'
        `).first<any>())?.total || 0,
        pendingLinks: (await env.DB.prepare(`
          SELECT COUNT(*) total
          FROM athlete_trainer_relationships r
          JOIN users a ON a.id=r.athlete_user_id
          JOIN users tr ON tr.id=r.trainer_user_id
          WHERE r.status='PENDING' AND a.status='ACTIVE' AND tr.status='ACTIVE'
        `).first<any>())?.total || 0,
        suspended: (await env.DB.prepare(`SELECT COUNT(*) total FROM users WHERE status='SUSPENDED'`).first<any>())?.total || 0,
        closed: (await env.DB.prepare(`SELECT COUNT(*) total FROM users WHERE status='DELETED'`).first<any>())?.total || 0,
      };
    }
    return json(payload);
  }

  // PROFILES / DIRECTORY ----------------------------------------------------
  if (method === "GET" && path === "/api/profile") {
    const user = await requireUser(env, request);
    const result: any = { user };

    if (user.roles.includes("ALUNO")) {
      result.athlete = await env.DB.prepare(`SELECT * FROM athlete_profiles WHERE user_id=?`).bind(user.id).first();
    }
    if (user.roles.includes("PERSONAL_TRAINER")) {
      result.trainer = await env.DB.prepare(`SELECT * FROM trainer_profiles WHERE user_id=?`).bind(user.id).first();
      result.modalities = (await env.DB.prepare(`
        SELECT modality_key FROM trainer_modalities
        WHERE trainer_user_id=? ORDER BY modality_key
      `).bind(user.id).all<any>()).results.map((x) => x.modality_key);

      result.credentials = (await env.DB.prepare(`
        SELECT * FROM professional_credentials
        WHERE trainer_user_id=? ORDER BY created_at
      `).bind(user.id).all()).results;
    }
    return json(result);
  }

  if (method === "PUT" && path === "/api/profile/account") {
    const user = await requireUser(env, request);
    const body = await readJson<any>(request);
    const firstName = clean(body.firstName);
    const lastName = clean(body.lastName);
    const photo = safePhotoUrl(body.photoUrl);
    if (!photo.ok) return error("Foto inválida. Escolha uma imagem novamente.", 422);
    const photoUrl = photo.value;

    if (!firstName || !lastName) return error("Informe nome e sobrenome.", 422);
    if (firstName.length > 80 || lastName.length > 80) return error("Nome e sobrenome podem ter até 80 caracteres.", 422);

    await env.DB.prepare(`
      UPDATE users
      SET first_name=?,last_name=?,photo_url=?,updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).bind(firstName,lastName,photoUrl,user.id).run();

    await addAudit(env,user.id,"ACCOUNT_PROFILE_UPDATED","User",user.id);
    return json({ok:true});
  }

  if (method === "POST" && path === "/api/account/password") {
    const user = await requireUser(env, request);
    const body = await readJson<any>(request);
    const currentPassword = clean(body.currentPassword);
    const newPassword = clean(body.newPassword);
    await enforceRateLimit(env, LIMITS.passwordCheckPerUser(user.id));

    const newPasswordProblem = passwordProblem(newPassword);
    if (newPasswordProblem) return error(newPasswordProblem, 422);
    if (currentPassword === newPassword) return error("Escolha uma senha diferente da atual.", 422);

    const row = await env.DB.prepare(`
      SELECT password_hash,password_salt FROM users WHERE id=?
    `).bind(user.id).first<any>();

    if (!row || !(await verifyPassword(currentPassword,row.password_salt,row.password_hash))) {
      return error("A senha atual está incorreta.", 401);
    }

    const next = await hashPassword(newPassword);
    await env.DB.batch([
      env.DB.prepare(`
        UPDATE users
        SET password_hash=?,password_salt=?,password_changed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP
        WHERE id=?
      `).bind(next.hash,next.salt,user.id),
      env.DB.prepare(`DELETE FROM sessions WHERE user_id=?`).bind(user.id),
    ]);

    await addAudit(env,user.id,"PASSWORD_CHANGED","User",user.id);
    return json({ok:true,reauthenticate:true},200,{
      "set-cookie":"athlete_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
    });
  }

  if (method === "PUT" && (path === "/api/profile/athlete/bio" || path === "/api/profile/trainer/bio")) {
    const user = await requireUser(env, request);
    const trainer = path === "/api/profile/trainer/bio";
    requireRole(user, trainer ? "PERSONAL_TRAINER" : "ALUNO");
    const body = await readJson<any>(request);
    if (typeof body.bio !== "string" || body.bio.length > 2000) return error("Apresentação inválida.", 422);
    const query = trainer ? "UPDATE trainer_profiles SET bio=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=?" : "UPDATE athlete_profiles SET bio=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=?";
    await env.DB.prepare(query).bind(body.bio.trim() || null,user.id).run();
    return json({ok:true});
  }

  if (method === "PUT" && path === "/api/profile/athlete") {
    const user = await requireUser(env, request);
    requireRole(user, "ALUNO");
    const body = await readJson<any>(request);

    const photoProvided = typeof body.photoUrl === "string" ? 1 : 0;
    const athletePhoto = safePhotoUrl(body.photoUrl);
    if (!athletePhoto.ok) return error("Foto inválida. Escolha uma imagem novamente.", 422);
    const athletePhotoUrl = athletePhoto.value;

    await env.DB.batch([
      env.DB.prepare(`
        UPDATE athlete_profiles
        SET display_name=?,city=?,state=?,photo_url=CASE WHEN ?=1 THEN ? ELSE photo_url END,bio=CASE WHEN ?=1 THEN ? ELSE bio END,updated_at=CURRENT_TIMESTAMP
        WHERE user_id=?
      `).bind(
        clean(body.displayName) || `${user.firstName} ${user.lastName}`,
        clean(body.city) || null,
        clean(body.state) || null,
        photoProvided,athletePhotoUrl,
        typeof body.bio==="string"?1:0,clean(body.bio) || null,
        user.id
      ),
      env.DB.prepare(`
        UPDATE users SET photo_url=CASE WHEN ?=1 THEN ? ELSE photo_url END,updated_at=CURRENT_TIMESTAMP WHERE id=?
      `).bind(photoProvided,athletePhotoUrl,user.id),
    ]);

    return json({ ok: true });
  }

  if (method === "PUT" && (path === "/api/profile/trainer/photo" || path === "/api/profile/athlete/photo")) {
    const user = await requireUser(env, request);
    requireRole(user, path === "/api/profile/athlete/photo" ? "ALUNO" : "PERSONAL_TRAINER");
    const body = await readJson<any>(request);
    const photoUrl = clean(body.photoUrl);
    if (typeof body.photoUrl !== "string" || (photoUrl !== "" && (photoUrl.length > 350000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photoUrl)))) {
      return error("Foto inválida. Escolha uma imagem novamente.", 422);
    }
    await env.DB.batch([
      env.DB.prepare(`UPDATE trainer_profiles SET photo_url=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=?`).bind(photoUrl,user.id),
      env.DB.prepare(`UPDATE athlete_profiles SET photo_url=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=?`).bind(photoUrl,user.id),
      env.DB.prepare(`UPDATE users SET photo_url=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(photoUrl,user.id),
    ]);
    return json({ok:true});
  }

  if (method === "PUT" && path === "/api/profile/trainer") {
    const user = await requireUser(env, request);
    requireRole(user, "PERSONAL_TRAINER");
    const body = await readJson<any>(request);

    const displayName = clean(body.displayName) || `${user.firstName} ${user.lastName}`;
    const city = clean(body.city) || null;
    const state = clean(body.state) || null;
    const photoProvided = typeof body.photoUrl === "string" ? 1 : 0;
    const trainerPhoto = safePhotoUrl(body.photoUrl);
    if (!trainerPhoto.ok) return error("Foto inválida. Escolha uma imagem novamente.", 422);
    const photoUrl = trainerPhoto.value;

    await env.DB.batch([
      env.DB.prepare(`
        UPDATE trainer_profiles
        SET display_name=?,city=?,state=?,photo_url=CASE WHEN ?=1 THEN ? ELSE photo_url END,bio=?,years_experience=?,
            service_mode=?,service_region=?,education_level=?,degree_course=?,
            degree_institution=?,degree_status=?,postgraduate=?,updated_at=CURRENT_TIMESTAMP
        WHERE user_id=?
      `).bind(
        displayName,
        city,
        state,
        photoProvided,
        photoUrl,
        clean(body.bio) || null,
        Number.isFinite(Number(body.yearsExperience)) ? Number(body.yearsExperience) : null,
        clean(body.serviceMode) || null,
        clean(body.serviceRegion) || null,
        clean(body.educationLevel) || null,
        clean(body.degreeCourse) || null,
        clean(body.degreeInstitution) || null,
        clean(body.degreeStatus) || null,
        clean(body.postgraduate) || null,
        user.id
      ),
      env.DB.prepare(`
        UPDATE athlete_profiles
        SET display_name=?,city=?,state=?,photo_url=CASE WHEN ?=1 THEN ? ELSE photo_url END,updated_at=CURRENT_TIMESTAMP
        WHERE user_id=?
      `).bind(displayName,city,state,photoProvided,photoUrl,user.id),
      env.DB.prepare(`
        UPDATE users SET photo_url=CASE WHEN ?=1 THEN ? ELSE photo_url END,updated_at=CURRENT_TIMESTAMP WHERE id=?
      `).bind(photoProvided,photoUrl,user.id),
    ]);

    await env.DB.prepare(`DELETE FROM trainer_modalities WHERE trainer_user_id=?`).bind(user.id).run();
    const modalities = Array.isArray(body.modalities) ? body.modalities.map(clean).filter(Boolean) : [];

    if (modalities.length) {
      await env.DB.batch(modalities.map((modality: string) =>
        env.DB.prepare(`
          INSERT INTO trainer_modalities (trainer_user_id,modality_key) VALUES (?,?)
        `).bind(user.id, modality)
      ));
    }
    return json({ ok: true });
  }

  if (method === "POST" && path === "/api/credentials") {
    const user = await requireUser(env, request);
    requireRole(user, "PERSONAL_TRAINER");
    const body = await readJson<any>(request);
    const id = uuid();

    await env.DB.prepare(`
      INSERT INTO professional_credentials
      (id,trainer_user_id,credential_type,credential_number,issuer,state_or_region,verification_status)
      VALUES (?,?,?,?,?,?,'PROVIDED')
    `).bind(
      id, user.id, clean(body.credentialType),
      clean(body.credentialNumber) || null,
      clean(body.issuer) || null,
      clean(body.stateOrRegion) || null
    ).run();

    return json({ id }, 201);
  }

  if (method === "GET" && path === "/api/trainers") {
    const viewer = await requireUser(env, request);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const city = (url.searchParams.get("city") || "").trim();
    const modality = (url.searchParams.get("modality") || "").trim();

    const result = await env.DB.prepare(`
      SELECT
        tp.user_id,tp.public_code,tp.display_name,tp.city,tp.state,tp.photo_url,tp.bio,
        tp.years_experience,tp.service_mode,tp.service_region,tp.education_level,tp.degree_course,
        tp.degree_institution,tp.degree_status,tp.postgraduate,
        GROUP_CONCAT(DISTINCT tm.modality_key) modalities,
        MAX(CASE WHEN pc.credential_type='CREF' AND pc.verification_status='VERIFIED' THEN 1 ELSE 0 END) cref_verified,
        (
          SELECT ar.status
          FROM athlete_trainer_relationships ar
          WHERE ar.athlete_user_id=?
            AND ar.trainer_user_id=tp.user_id
            AND ar.status IN ('PENDING','ACTIVE','TRANSITION')
          ORDER BY ar.created_at DESC
          LIMIT 1
        ) relationship_status
      FROM trainer_profiles tp
      JOIN users u ON u.id=tp.user_id AND u.status='ACTIVE'
      LEFT JOIN trainer_modalities tm ON tm.trainer_user_id=tp.user_id
      LEFT JOIN professional_credentials pc ON pc.trainer_user_id=tp.user_id
      WHERE tp.profile_status='ACTIVE'
        AND (
          ?=''
          OR LOWER(COALESCE(tp.display_name,'')) LIKE '%'||?||'%'
          OR LOWER(tp.public_code) LIKE '%'||?||'%'
          OR (LENGTH(?)>=3 AND LOWER(COALESCE(tp.display_name,'')) LIKE SUBSTR(?,1,3)||'%')
        )
        AND (?='' OR tp.city=?)
        AND (?='' OR EXISTS(
          SELECT 1 FROM trainer_modalities t2
          WHERE t2.trainer_user_id=tp.user_id AND t2.modality_key=?
        ))
      GROUP BY tp.user_id
      ORDER BY COALESCE(tp.display_name,u.first_name||' '||u.last_name)
      LIMIT 80
    `).bind(viewer.id, q, q, q, q, q, city, city, modality, modality).all<any>();

    return json({
      trainers: result.results.map((x) => ({
        ...x,
        modalities: x.modalities ? String(x.modalities).split(",") : [],
      })),
    });
  }

  // RELATIONSHIPS -----------------------------------------------------------
  if (method === "POST" && path === "/api/relationships") {
    const user = await requireUser(env, request);
    requireRole(user, "ALUNO");
    const body = await readJson<any>(request);
    const trainerUserId = clean(body.trainerUserId);

    const trainer = await env.DB.prepare(`
      SELECT user_id FROM trainer_profiles
      WHERE user_id=? AND profile_status='ACTIVE'
    `).bind(trainerUserId).first();
    if (!trainer) return error("Personal não encontrado.", 404);

    const duplicate = await env.DB.prepare(`
      SELECT id FROM athlete_trainer_relationships
      WHERE athlete_user_id=? AND trainer_user_id=?
        AND status IN ('PENDING','ACTIVE','TRANSITION')
      LIMIT 1
    `).bind(user.id, trainerUserId).first();
    if (duplicate) return error("Já existe uma solicitação ou vínculo com este Personal.", 409);

    const id = uuid();
    await env.DB.prepare(`
      INSERT INTO athlete_trainer_relationships
      (id,athlete_user_id,trainer_user_id,status)
      VALUES (?,?,?,'PENDING')
    `).bind(id, user.id, trainerUserId).run();

    await addTimeline(
      env, user.id, "TRAINER_LINK_REQUESTED",
      "Solicitação de acompanhamento enviada",
      "Você solicitou vínculo com um Personal.",
      "Relationship", id
    );

    const athleteName = `${user.firstName} ${user.lastName}`.trim();
    await env.DB.prepare(`
      INSERT INTO notifications
      (id,user_id,notification_type,title,body,action_url,created_at)
      VALUES (?,?,?,?,?,?,CURRENT_TIMESTAMP)
    `).bind(
      uuid(),
      trainerUserId,
      "ATHLETE_LINK_REQUESTED",
      "Nova solicitação de acompanhamento",
      `${athleteName} quer iniciar acompanhamento com você.`,
      "/app/trainer"
    ).run();

    return json({ id }, 201);
  }

  if (method === "GET" && path === "/api/relationships/my") {
    const user = await requireUser(env, request);

    if (user.roles.includes("PERSONAL_TRAINER") && url.searchParams.get("as") === "trainer") {
      const result = await env.DB.prepare(`
        SELECT r.*,u.first_name,u.last_name,ap.city,ap.state
        FROM athlete_trainer_relationships r
        JOIN users u ON u.id=r.athlete_user_id
        LEFT JOIN athlete_profiles ap ON ap.user_id=r.athlete_user_id
        WHERE r.trainer_user_id=?
        ORDER BY r.created_at DESC
      `).bind(user.id).all();
      return json({ relationships: result.results });
    }

    const result = await env.DB.prepare(`
      SELECT r.*,tp.display_name trainer_name,tp.public_code,tp.city,tp.state
      FROM athlete_trainer_relationships r
      JOIN trainer_profiles tp ON tp.user_id=r.trainer_user_id
      WHERE r.athlete_user_id=?
      ORDER BY r.created_at DESC
    `).bind(user.id).all();

    return json({ relationships: result.results });
  }

  const relAction = path.match(/^\/api\/relationships\/([^/]+)\/(accept|reject)$/);
  if (method === "POST" && relAction) {
    const user = await requireUser(env, request);
    requireRole(user, "PERSONAL_TRAINER", "ADMIN_MASTER");

    const relationship = await env.DB.prepare(`
      SELECT * FROM athlete_trainer_relationships WHERE id=?
    `).bind(relAction[1]).first<any>();
    if (!relationship) return error("Solicitação não encontrada.", 404);

    if (!user.roles.includes("ADMIN_MASTER") && relationship.trainer_user_id !== user.id) {
      return error("Sem permissão.", 403);
    }

    if(relationship.status!=="PENDING"){
      return error("Esta solicitação já foi analisada.",409);
    }

    const accepted = relAction[2] === "accept";
    const relationshipUpdate = env.DB.prepare(`
      UPDATE athlete_trainer_relationships
      SET status=?,
          accepted_at=CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE accepted_at END,
          updated_at=CURRENT_TIMESTAMP
      WHERE id=? AND status='PENDING'
    `).bind(accepted ? "ACTIVE" : "REJECTED", accepted ? 1 : 0, relationship.id);

    if (accepted) {
      await env.DB.batch([
        relationshipUpdate,
        env.DB.prepare(`
          UPDATE training_plans
          SET trainer_user_id=?,updated_at=CURRENT_TIMESTAMP
          WHERE athlete_user_id=? AND trainer_user_id IS NULL AND status IN ('DRAFT','ACTIVE')
        `).bind(relationship.trainer_user_id, relationship.athlete_user_id),
      ]);
    } else {
      await relationshipUpdate.run();
    }

    await addTimeline(
      env,
      relationship.athlete_user_id,
      accepted ? "TRAINER_LINK_ACTIVE" : "TRAINER_LINK_REJECTED",
      accepted ? "Acompanhamento iniciado" : "Solicitação encerrada",
      accepted ? "Seu vínculo com o Personal foi aprovado." : "A solicitação de vínculo foi recusada pelo Personal.",
      "Relationship",
      relationship.id
    );

    const trainerNameRow=await env.DB.prepare(`
      SELECT COALESCE(tp.display_name,u.first_name||' '||u.last_name) trainer_name
      FROM users u LEFT JOIN trainer_profiles tp ON tp.user_id=u.id
      WHERE u.id=?
    `).bind(relationship.trainer_user_id).first<any>();
    const trainerName=trainerNameRow?.trainer_name||"O Personal";

    await env.DB.prepare(`
      INSERT INTO notifications
      (id,user_id,notification_type,title,body,action_url)
      VALUES (?,?,?,?,?,?)
    `).bind(
      uuid(),
      relationship.athlete_user_id,
      accepted ? "TRAINER_LINK_ACCEPTED" : "TRAINER_LINK_REJECTED",
      accepted ? "Acompanhamento aprovado" : "Solicitação não aceita",
      accepted
        ? `${trainerName} aceitou acompanhar você.`
        : `${trainerName} recusou a solicitação de acompanhamento.`,
      accepted ? "/app" : "/app/directory"
    ).run();

    return json({ ok: true, status: accepted ? "ACTIVE" : "REJECTED" });
  }

  // REMOTE INTAKE: requests are scoped to the exact active relationship.
  // EVENTOS (iteração 43) ----------------------------------------------------
  if (path.startsWith("/api/events")) {
    const user = await requireUser(env, request);
    const rest = path.slice("/api/events".length);
    const isTrainer = user.roles.includes("PERSONAL_TRAINER");
    const DT = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
    const short = (first:string,last:string)=>`${first||""}${last?` ${String(last)[0]}.`:""}`.trim();

    const readEventBody = (body:any) => {
      const title = clean(body?.title);
      const description = typeof body?.description === "string" ? body.description.replace(/\r\n/g,"\n").trim() : "";
      const location = clean(body?.location);
      const startsAt = clean(body?.startsAt);
      const endsAt = clean(body?.endsAt) || null;
      if (!title || title.length > 100) return { err: "Informe um título de até 100 caracteres." };
      if (description.length > 3000) return { err: "A descrição pode ter até 3.000 caracteres." };
      if (location.length > 200) return { err: "O local pode ter até 200 caracteres." };
      if (!DT.test(startsAt)) return { err: "Informe a data e o horário do evento." };
      if (endsAt && (!DT.test(endsAt) || endsAt <= startsAt)) return { err: "O horário de término precisa ser depois do início." };
      return { title, description, location, startsAt, endsAt };
    };

    const activeAthleteIds = async () => ((await env.DB.prepare(`
      SELECT r.athlete_user_id id FROM athlete_trainer_relationships r JOIN users u ON u.id=r.athlete_user_id
      WHERE r.trainer_user_id=? AND r.status IN ('ACTIVE','TRANSITION') AND u.status='ACTIVE'
    `).bind(user.id).all<any>()).results||[]).map((x:any)=>x.id as string);

    const invite = async (eventId:string, ids:string[]) => {
      if (!ids.length) return;
      await env.DB.batch(ids.map(id=>env.DB.prepare(`INSERT OR IGNORE INTO event_invites(event_id,athlete_user_id) VALUES(?,?)`).bind(eventId,id)));
    };

    const pickInvitees = async (body:any) => {
      const allowed = await activeAthleteIds();
      if (body?.inviteAll) return allowed;
      const wanted = Array.isArray(body?.athleteIds) ? body.athleteIds.map((x:any)=>clean(x)).filter(Boolean) : [];
      return Array.from(new Set<string>(wanted)).filter(id=>allowed.includes(id));
    };

    if (method === "GET" && (rest === "" || rest === "/")) {
      const organized = isTrainer ? ((await env.DB.prepare(`
        SELECT e.*,
          (SELECT COUNT(*) FROM event_invites i WHERE i.event_id=e.id) invited,
          (SELECT COUNT(*) FROM event_invites i WHERE i.event_id=e.id AND i.status='GOING') going,
          (SELECT COUNT(*) FROM event_invites i WHERE i.event_id=e.id AND i.status='NOT_GOING') not_going
        FROM events e WHERE e.trainer_user_id=? AND e.starts_at >= strftime('%Y-%m-%dT%H:%M','now','-60 days')
        ORDER BY e.starts_at ASC LIMIT 200
      `).bind(user.id).all<any>()).results||[]) : [];
      const invited = ((await env.DB.prepare(`
        SELECT e.*,i.status my_status,COALESCE(tp.display_name,tu.first_name||' '||tu.last_name) trainer_name,
          (SELECT COUNT(*) FROM event_invites x WHERE x.event_id=e.id AND x.status='GOING') going
        FROM event_invites i JOIN events e ON e.id=i.event_id
        JOIN users tu ON tu.id=e.trainer_user_id LEFT JOIN trainer_profiles tp ON tp.user_id=e.trainer_user_id
        WHERE i.athlete_user_id=? AND e.starts_at >= strftime('%Y-%m-%dT%H:%M','now','-60 days')
        ORDER BY e.starts_at ASC LIMIT 200
      `).bind(user.id).all<any>()).results||[]);
      const map = (e:any) => ({ id:e.id, title:e.title, description:e.description, location:e.location, startsAt:e.starts_at, endsAt:e.ends_at, canceled:!!e.canceled_at, invited:Number(e.invited||0), going:Number(e.going||0), notGoing:Number(e.not_going||0), myStatus:e.my_status||null, trainerName:e.trainer_name||null });
      return json({ organized: organized.map(map), invited: invited.map(map) });
    }

    if (method === "GET" && rest === "/pending") {
      const rows = ((await env.DB.prepare(`
        SELECT e.id,e.title,e.starts_at,COALESCE(tp.display_name,tu.first_name||' '||tu.last_name) trainer_name
        FROM event_invites i JOIN events e ON e.id=i.event_id
        JOIN users tu ON tu.id=e.trainer_user_id LEFT JOIN trainer_profiles tp ON tp.user_id=e.trainer_user_id
        WHERE i.athlete_user_id=? AND i.status='PENDING' AND e.canceled_at IS NULL AND e.starts_at >= strftime('%Y-%m-%dT%H:%M','now','-1 day')
          AND EXISTS(SELECT 1 FROM athlete_trainer_relationships r WHERE r.athlete_user_id=i.athlete_user_id AND r.trainer_user_id=e.trainer_user_id AND r.status IN ('ACTIVE','TRANSITION'))
        ORDER BY e.starts_at ASC LIMIT 20
      `).bind(user.id).all<any>()).results||[]);
      return json({ total: rows.length, events: rows.map((e:any)=>({ id:e.id, title:e.title, startsAt:e.starts_at, trainerName:e.trainer_name })) });
    }

    if (method === "POST" && (rest === "" || rest === "/")) {
      requireRole(user, "PERSONAL_TRAINER");
      const body = await readJson<any>(request);
      const data = readEventBody(body);
      if ("err" in data) return error(data.err as string, 422);
      const ids = await pickInvitees(body);
      if (!ids.length) return error("Escolha pelo menos um aluno para convidar.", 422);
      const id = uuid();
      await env.DB.prepare(`INSERT INTO events(id,trainer_user_id,title,description,location,starts_at,ends_at) VALUES(?,?,?,?,?,?,?)`).bind(id,user.id,data.title,data.description,data.location,data.startsAt,data.endsAt).run();
      await invite(id, ids);
      return json({ id, invited: ids.length }, 201);
    }

    const match = rest.match(/^\/([A-Za-z0-9-]{1,64})(\/(respond|cancel))?$/);
    if (!match) return error("Rota não encontrada.", 404);
    const eventId = match[1];
    const action = match[3] || "";
    const ev = await env.DB.prepare(`
      SELECT e.*,COALESCE(tp.display_name,tu.first_name||' '||tu.last_name) trainer_name,tp.photo_url trainer_photo
      FROM events e JOIN users tu ON tu.id=e.trainer_user_id LEFT JOIN trainer_profiles tp ON tp.user_id=e.trainer_user_id
      WHERE e.id=?
    `).bind(eventId).first<any>();
    if (!ev) return error("Evento não encontrado.", 404);
    const owner = ev.trainer_user_id === user.id;
    const myInvite = owner ? null : await env.DB.prepare(`SELECT status,responded_at FROM event_invites WHERE event_id=? AND athlete_user_id=?`).bind(eventId,user.id).first<any>();
    if (!owner && !myInvite) return error("Evento não encontrado.", 404);

    if (method === "GET" && !action) {
      const invites = ((await env.DB.prepare(`
        SELECT i.athlete_user_id,i.status,i.responded_at,u.first_name,u.last_name,COALESCE(NULLIF(ap.photo_url,''),u.photo_url) photo
        FROM event_invites i JOIN users u ON u.id=i.athlete_user_id LEFT JOIN athlete_profiles ap ON ap.user_id=i.athlete_user_id
        WHERE i.event_id=? ORDER BY u.first_name,u.last_name
      `).bind(eventId).all<any>()).results||[]);
      const base = { id:ev.id, title:ev.title, description:ev.description, location:ev.location, startsAt:ev.starts_at, endsAt:ev.ends_at, canceled:!!ev.canceled_at, trainerName:ev.trainer_name, trainerPhoto:ev.trainer_photo||null, isOwner:owner,
        counts:{ invited:invites.length, going:invites.filter((i:any)=>i.status==="GOING").length, notGoing:invites.filter((i:any)=>i.status==="NOT_GOING").length, pending:invites.filter((i:any)=>i.status==="PENDING").length } };
      if (owner) return json({ ...base, invites: invites.map((i:any)=>({ athleteUserId:i.athlete_user_id, name:`${i.first_name} ${i.last_name}`.trim(), photo:i.photo||null, status:i.status, respondedAt:i.responded_at })) });
      return json({ ...base, myStatus: myInvite.status, goingNames: invites.filter((i:any)=>i.status==="GOING").map((i:any)=>short(i.first_name,i.last_name)) });
    }

    if (method === "POST" && action === "respond") {
      if (owner) return error("Só o aluno convidado responde.", 403);
      if (ev.canceled_at) return error("Este evento foi cancelado.", 409);
      const body = await readJson<any>(request);
      if (!["GOING","NOT_GOING"].includes(body?.status)) return error("Resposta inválida.", 422);
      await env.DB.prepare(`UPDATE event_invites SET status=?,responded_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE event_id=? AND athlete_user_id=?`).bind(body.status,eventId,user.id).run();
      return json({ ok:true, status: body.status });
    }

    if (!owner) return error("Só o Personal que criou o evento pode alterar.", 403);

    if (method === "POST" && action === "cancel") {
      await env.DB.prepare(`UPDATE events SET canceled_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND canceled_at IS NULL`).bind(eventId).run();
      return json({ ok:true });
    }

    if (method === "PUT" && !action) {
      if (ev.canceled_at) return error("Este evento foi cancelado.", 409);
      const body = await readJson<any>(request);
      const data = readEventBody(body);
      if ("err" in data) return error(data.err as string, 422);
      await env.DB.prepare(`UPDATE events SET title=?,description=?,location=?,starts_at=?,ends_at=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).bind(data.title,data.description,data.location,data.startsAt,data.endsAt,eventId).run();
      const ids = await pickInvitees(body);
      await invite(eventId, ids);
      return json({ ok:true });
    }

    return error("Método não permitido.", 405);
  }

  // MENSAGENS (iteração 42) ---------------------------------------------------
  if (path.startsWith("/api/messages")) {
    const user = await requireUser(env, request);
    const rest = path.slice("/api/messages".length);

    if (method === "GET" && (rest === "" || rest === "/")) {
      const rows = await env.DB.prepare(`
        SELECT r.id relationship_id,
          CASE WHEN r.athlete_user_id=? THEN 'ATHLETE' ELSE 'TRAINER' END my_role,
          CASE WHEN r.athlete_user_id=? THEN r.trainer_user_id ELSE r.athlete_user_id END other_user_id,
          CASE WHEN r.athlete_user_id=? THEN COALESCE(tp.display_name,tu.first_name||' '||tu.last_name)
               ELSE au.first_name||' '||au.last_name END other_name,
          CASE WHEN r.athlete_user_id=? THEN tp.photo_url
               ELSE COALESCE(NULLIF(ap.photo_url,''),au.photo_url) END other_photo,
          (SELECT body FROM messages m WHERE m.relationship_id=r.id ORDER BY m.created_at DESC LIMIT 1) last_body,
          (SELECT created_at FROM messages m WHERE m.relationship_id=r.id ORDER BY m.created_at DESC LIMIT 1) last_at,
          (SELECT sender_user_id FROM messages m WHERE m.relationship_id=r.id ORDER BY m.created_at DESC LIMIT 1) last_sender,
          (SELECT COUNT(*) FROM messages m WHERE m.relationship_id=r.id AND m.recipient_user_id=? AND m.read_at IS NULL) unread
        FROM athlete_trainer_relationships r
        JOIN users au ON au.id=r.athlete_user_id
        JOIN users tu ON tu.id=r.trainer_user_id
        LEFT JOIN trainer_profiles tp ON tp.user_id=r.trainer_user_id
        LEFT JOIN athlete_profiles ap ON ap.user_id=r.athlete_user_id
        WHERE (r.athlete_user_id=? OR r.trainer_user_id=?)
          AND r.status IN ('ACTIVE','TRANSITION') AND au.status='ACTIVE' AND tu.status='ACTIVE'
        ORDER BY COALESCE(last_at,'') DESC, other_name
      `).bind(user.id,user.id,user.id,user.id,user.id,user.id,user.id).all<any>();
      const threads=(rows.results||[]).map((x:any)=>({relationshipId:x.relationship_id,myRole:x.my_role,otherUserId:x.other_user_id,otherName:x.other_name,otherPhoto:x.other_photo||null,lastBody:x.last_body||null,lastAt:x.last_at||null,lastFromMe:x.last_sender===user.id,unread:Number(x.unread)||0}));
      return json({threads});
    }

    if (method === "GET" && rest === "/unread") {
      const rows = await env.DB.prepare(`
        SELECT m.id,m.relationship_id,m.body,m.created_at,
          CASE WHEN r.trainer_user_id=m.sender_user_id THEN 'TRAINER' ELSE 'ATHLETE' END sender_role,
          CASE WHEN r.trainer_user_id=m.sender_user_id THEN COALESCE(tp.display_name,su.first_name||' '||su.last_name)
               ELSE su.first_name||' '||su.last_name END sender_name
        FROM messages m
        JOIN athlete_trainer_relationships r ON r.id=m.relationship_id
        JOIN users su ON su.id=m.sender_user_id
        LEFT JOIN trainer_profiles tp ON tp.user_id=m.sender_user_id
        WHERE m.recipient_user_id=? AND m.read_at IS NULL AND r.status IN ('ACTIVE','TRANSITION')
        ORDER BY m.created_at DESC LIMIT 20
      `).bind(user.id).all<any>();
      const total=(await env.DB.prepare(`SELECT COUNT(*) total FROM messages m JOIN athlete_trainer_relationships r ON r.id=m.relationship_id WHERE m.recipient_user_id=? AND m.read_at IS NULL AND r.status IN ('ACTIVE','TRANSITION')`).bind(user.id).first<any>())?.total||0;
      return json({total:Number(total),latest:(rows.results||[]).map((x:any)=>({id:x.id,relationshipId:x.relationship_id,body:String(x.body).slice(0,140),createdAt:x.created_at,senderName:x.sender_name,senderRole:x.sender_role}))});
    }

    const match = rest.match(/^\/([A-Za-z0-9-]{1,64})(\/read)?$/);
    if (!match) return error("Rota não encontrada.", 404);
    const relationshipId = match[1];
    const rel = await env.DB.prepare(`
      SELECT r.id,r.athlete_user_id,r.trainer_user_id,
        COALESCE(tp.display_name,tu.first_name||' '||tu.last_name) trainer_name,tp.photo_url trainer_photo,
        au.first_name||' '||au.last_name athlete_name,COALESCE(NULLIF(ap.photo_url,''),au.photo_url) athlete_photo
      FROM athlete_trainer_relationships r
      JOIN users au ON au.id=r.athlete_user_id
      JOIN users tu ON tu.id=r.trainer_user_id
      LEFT JOIN trainer_profiles tp ON tp.user_id=r.trainer_user_id
      LEFT JOIN athlete_profiles ap ON ap.user_id=r.athlete_user_id
      WHERE r.id=? AND (r.athlete_user_id=? OR r.trainer_user_id=?) AND r.status IN ('ACTIVE','TRANSITION')
    `).bind(relationshipId,user.id,user.id).first<any>();
    if (!rel) return error("Conversa indisponível.", 404);
    const iAmAthlete = rel.athlete_user_id === user.id;
    const otherUserId = iAmAthlete ? rel.trainer_user_id : rel.athlete_user_id;

    if (method === "POST" && match[2] === "/read") {
      await env.DB.prepare(`UPDATE messages SET read_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE relationship_id=? AND recipient_user_id=? AND read_at IS NULL`).bind(relationshipId,user.id).run();
      return json({ok:true});
    }

    if (method === "GET" && !match[2]) {
      const after = clean(url.searchParams.get("after")) || "";
      const rows = after
        ? await env.DB.prepare(`SELECT id,sender_user_id,body,created_at,read_at FROM messages WHERE relationship_id=? AND created_at>? ORDER BY created_at ASC LIMIT 200`).bind(relationshipId,after).all<any>()
        : await env.DB.prepare(`SELECT * FROM (SELECT id,sender_user_id,body,created_at,read_at FROM messages WHERE relationship_id=? ORDER BY created_at DESC LIMIT 200) ORDER BY created_at ASC`).bind(relationshipId).all<any>();
      await env.DB.prepare(`UPDATE messages SET read_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE relationship_id=? AND recipient_user_id=? AND read_at IS NULL`).bind(relationshipId,user.id).run();
      return json({
        relationshipId,
        myRole: iAmAthlete ? "ATHLETE" : "TRAINER",
        other: { userId: otherUserId, name: iAmAthlete ? rel.trainer_name : rel.athlete_name, photo: (iAmAthlete ? rel.trainer_photo : rel.athlete_photo) || null },
        messages: (rows.results||[]).map((m:any)=>({id:m.id,fromMe:m.sender_user_id===user.id,body:m.body,createdAt:m.created_at,readAt:m.read_at||null})),
      });
    }

    if (method === "POST" && !match[2]) {
      const body = await readJson<any>(request);
      const text = typeof body?.body === "string" ? body.body.replace(/\r\n/g,"\n").trim() : "";
      if (!text) return error("Escreva uma mensagem.", 422);
      if (text.length > 2000) return error("A mensagem pode ter até 2.000 caracteres.", 422);
      const recent = await env.DB.prepare(`SELECT COUNT(*) total FROM messages WHERE sender_user_id=? AND created_at>strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 minute')`).bind(user.id).first<any>();
      if (Number(recent?.total||0) >= 30) return error("Muitas mensagens em pouco tempo. Aguarde um minuto.", 429);
      const id = uuid();
      await env.DB.prepare(`INSERT INTO messages(id,relationship_id,sender_user_id,recipient_user_id,body) VALUES(?,?,?,?,?)`).bind(id,relationshipId,user.id,otherUserId,text).run();
      const saved = await env.DB.prepare(`SELECT id,body,created_at FROM messages WHERE id=?`).bind(id).first<any>();
      return json({ message: { id, fromMe: true, body: saved?.body ?? text, createdAt: saved?.created_at, readAt: null } }, 201);
    }

    return error("Método não permitido.", 405);
  }

  if (path === "/api/intake" && (method === "GET" || method === "POST")) {
    const user=await requireUser(env,request);
    if(method==="POST"){
      const body=await readJson<any>(request);
      if(!body||!user.roles.includes("PERSONAL_TRAINER")||!['ASSESSMENT','ROUTINE'].includes(body.kind))return error("Solicitação inválida.",403);
      const rel=await env.DB.prepare("SELECT id FROM athlete_trainer_relationships WHERE trainer_user_id=? AND athlete_user_id=? AND status='ACTIVE'").bind(user.id,clean(body.athleteUserId)).first<any>();
      if(!rel)return error("Vínculo ativo necessário.",403);
      await env.DB.prepare("INSERT OR IGNORE INTO intake_requests(id,relationship_id,kind) VALUES(?,?,?)").bind(uuid(),rel.id,body.kind).run();
      return json({ok:true},201);
    }
    const athleteId=url.searchParams.get("athleteUserId");
    if(athleteId&&!user.roles.includes("PERSONAL_TRAINER"))return error("Sem permissão.",403);
    if(!athleteId&&!user.roles.includes("ALUNO"))return json({requests:[]});
    const rows=athleteId?await env.DB.prepare(`SELECT q.* FROM intake_requests q JOIN athlete_trainer_relationships r ON r.id=q.relationship_id WHERE r.trainer_user_id=? AND r.athlete_user_id=? AND r.status='ACTIVE' ORDER BY q.created_at DESC,q.rowid DESC`).bind(user.id,athleteId).all<any>():await env.DB.prepare(`SELECT q.id,q.kind,q.status,q.created_at FROM intake_requests q JOIN athlete_trainer_relationships r ON r.id=q.relationship_id WHERE r.athlete_user_id=? AND r.status='ACTIVE' AND q.status='PENDING' ORDER BY q.created_at`).bind(user.id).all<any>();
    return json({requests:rows.results.map(q=>({...q,response:parseJson(q.response_json,null),response_json:undefined}))});
  }
  const intakeSubmit=path.match(/^\/api\/intake\/([^/]+)\/routine$/);
  if(method==='POST'&&intakeSubmit){
    const user=await requireUser(env,request);const body=await readJson<any>(request);
    const personal=intakeSubmit[1]==='personal';
    if(personal?!user.roles.includes('PERSONAL_TRAINER'):!user.roles.includes('ALUNO'))return error('Sem permissão.',403);
    const validText=(x:any,max=2000)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
    if(!body||typeof body!=="object"||![4,8,12,16].includes(body.durationWeeks)||!Array.isArray(body.days)||body.days.length!==7||!validText(body.equipment)||!validText(body.preferences)||!validText(body.workType))return error('Preencha todos os dados da rotina.',422);
    if(body.days.some((d:any,i:number)=>!d||d.dayOfWeek!==i+1||!validText(d.availability)||!(validText(d.workHours)||(d.trainingStatus==='REST'&&d.workHours===''))||!Array.isArray(d.sessions)||d.sessions.length>8||d.sessions.some((s:any)=>!s||!validText(s.modality,80)||!validText(s.sessionType,100)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time))))return error('Revise os sete dias e horários.',422);
    const response={reportedBy:personal?"PERSONAL_TRAINER":"ALUNO",durationWeeks:body.durationWeeks,equipment:body.equipment,preferences:body.preferences,workType:body.workType,notes:typeof body.notes==='string'?body.notes.slice(0,2000):'',days:body.days.map((d:any)=>({dayOfWeek:d.dayOfWeek,availability:d.availability,workHours:d.workHours,...(['TRAINS','REST','NOT_TRAINING'].includes(d.trainingStatus)?{trainingStatus:d.trainingStatus}:{}),sessions:d.sessions.map((s:any)=>({modality:s.modality,sessionType:s.sessionType,time:s.time}))}))};
    if(personal){
      const athleteId=clean(body.athleteUserId);
      const rel=await env.DB.prepare("SELECT id FROM athlete_trainer_relationships WHERE trainer_user_id=? AND athlete_user_id=? AND status='ACTIVE'").bind(user.id,athleteId).first<any>();
      if(!rel)return error('Vínculo ativo necessário.',403);
      const result=await env.DB.prepare(`INSERT INTO intake_requests(id,relationship_id,kind,status,response_json,submitted_at) SELECT ?,id,'ROUTINE','SUBMITTED',?,CURRENT_TIMESTAMP FROM athlete_trainer_relationships WHERE id=? AND trainer_user_id=? AND athlete_user_id=? AND status='ACTIVE' AND NOT EXISTS (SELECT 1 FROM intake_requests WHERE relationship_id=? AND kind='ROUTINE' AND status='PENDING')`).bind(uuid(),JSON.stringify(response),rel.id,user.id,athleteId,rel.id).run();
      if(!result.meta.changes)return error('Existe uma solicitação pendente ou o vínculo foi encerrado.',409);
      return json({ok:true},201);
    }
    const result=await env.DB.prepare(`UPDATE intake_requests SET status='SUBMITTED',response_json=?,submitted_at=CURRENT_TIMESTAMP WHERE id=? AND kind='ROUTINE' AND status='PENDING' AND relationship_id IN (SELECT id FROM athlete_trainer_relationships WHERE athlete_user_id=? AND status='ACTIVE')`).bind(JSON.stringify(response),intakeSubmit[1],user.id).run();
    if(!result.meta.changes)return error('Solicitação indisponível ou já enviada.',409);
    return json({ok:true});
  }

  // ASSESSMENTS -------------------------------------------------------------
  const assessmentMatch = path.match(/^\/api\/assessments\/([^/]+)$/);
  if (assessmentMatch && method === "DELETE") {
    const user=await requireUser(env,request);
    const record=await env.DB.prepare("SELECT * FROM assessments WHERE id=? AND record_status='ACTIVE' AND assessment_scope='FULL' AND source='PLATFORM'").bind(assessmentMatch[1]).first<any>();
    if(!user.roles.includes("PERSONAL_TRAINER") || !record || !(await canProfessionallyWriteAthlete(env,user,record.athlete_user_id)))return error("Avaliação indisponível.",404);
    const child=await env.DB.prepare("SELECT id FROM assessments WHERE previous_assessment_id=? LIMIT 1").bind(record.id).first();
    if(child)return error("Esta avaliação possui reavaliações vinculadas. Exclua primeiro os registros posteriores, se necessário.",409);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM timeline_events WHERE athlete_user_id=? AND entity_type='Assessment' AND entity_id=?").bind(record.athlete_user_id,record.id),
      env.DB.prepare("DELETE FROM assessments WHERE id=? AND athlete_user_id=?").bind(record.id,record.athlete_user_id)
    ]);
    return json({ok:true});
  }
  if ((method === "POST" && path === "/api/assessments") || (method === "PUT" && assessmentMatch)) {
    const user = await requireUser(env, request);
    const body = await readJson<any>(request);
    if(!body||typeof body!=="object")return error("Avaliação inválida.",422);
    const athleteUserId = clean(body.athleteUserId) || user.id;

    const intakeId=clean(body.intakeRequestId);
    const intake=intakeId&&method==='POST'&&user.id===athleteUserId&&user.roles.includes('ALUNO')?await env.DB.prepare(`SELECT q.id FROM intake_requests q JOIN athlete_trainer_relationships r ON r.id=q.relationship_id WHERE q.id=? AND q.kind='ASSESSMENT' AND q.status='PENDING' AND r.athlete_user_id=? AND r.status='ACTIVE'`).bind(intakeId,user.id).first():null;
    if(intakeId&&!intake)return error('Solicitação indisponível ou já enviada.',403);
    if (!intake && !(await canProfessionallyWriteAthlete(env, user, athleteUserId))) {
      return error("Só o Personal responsável por este aluno pode registrar a avaliação.", 403);
    }
    if (!(await hasHealthConsent(env, athleteUserId))) {
      return error(
        athleteUserId === user.id
          ? "Para enviar a avaliação, autorize antes o uso dos seus dados de saúde."
          : "O aluno ainda não autorizou o uso dos dados de saúde. Peça para ele abrir o app e autorizar (Perfil > Privacidade) antes de registrar a avaliação.",
        409
      );
    }

    const existing=assessmentMatch?await env.DB.prepare("SELECT * FROM assessments WHERE id=? AND athlete_user_id=? AND record_status='ACTIVE' AND assessment_scope='FULL' AND source='PLATFORM'").bind(assessmentMatch[1],athleteUserId).first<any>():null;
    if(assessmentMatch&&!existing)return error("Avaliação indisponível.",404);
    const screeningKeys=["medicalRestriction","chestDiscomfort","dizziness","healthAdaptation","jointIssue","medication","otherReason"];
    const answersInput=body.answers||{};
    if(["pain","health","trainingHistory","experienceTime"].some(k=>typeof answersInput[k]!=="string"||!answersInput[k].trim())||screeningKeys.some(k=>!["yes","no"].includes(answersInput.screening?.[k])))return error("Preencha a anamnese e todas as respostas de triagem.",422);
    if(!Array.isArray(body.goals)||body.goals.length>20||body.goals.some((g:any)=>typeof g!=="string"||!g.trim()||g.length>150)||(!body.goals.length&&!clean(answersInput.objectiveText)))return error("Informe pelo menos um objetivo.",422);
    const positive=(v:any)=>typeof v!=="boolean"&&Number.isFinite(Number(v))&&Number(v)>0;
    if(!positive(body.weightKg)||!positive(body.heightCm))return error("Peso e altura válidos são obrigatórios.",422);
    if(!["US_NAVY","SKINFOLD_3","SKINFOLD_7","BIOIMPEDANCE","MANUAL"].includes(body.compositionMethod))return error("Método inválido.",422);
    if(!["male","female"].includes(body.referenceSex))return error("Referência do protocolo inválida.",422);
    if(body.bodyFatGoalPct!==undefined&&body.bodyFatGoalPct!==null&&body.bodyFatGoalPct!==""&&(!positive(body.bodyFatGoalPct)||Number(body.bodyFatGoalPct)>70))return error("Meta de gordura inválida.",422);
    const latestIntakePrior=intake?await env.DB.prepare("SELECT id FROM assessments WHERE athlete_user_id=? AND record_status='ACTIVE' ORDER BY assessment_date DESC,created_at DESC LIMIT 1").bind(athleteUserId).first<any>():null;
    if(intake)body.previousAssessmentId=latestIntakePrior?.id||null;
    const type = (intake?!!latestIntakePrior:body.assessmentType === "REASSESSMENT") ? "REASSESSMENT" : "INITIAL";
    const athlete = await env.DB.prepare(`SELECT birth_date FROM users WHERE id=?`).bind(athleteUserId).first<any>();
    const assessmentDate = existing?.assessment_date || (intake?localDateInTimeZone():clean(body.assessmentDate)||localDateInTimeZone());
    const compositionMethod = clean(body.compositionMethod) || "US_NAVY";
    const composition = estimateBodyComposition({
      method: compositionMethod,
      referenceSex: body.referenceSex,
      ageYears: ageYearsAt(athlete?.birth_date,assessmentDate),
      weightKg: Number(body.weightKg) || null,
      heightCm: Number(body.heightCm) || null,
      neckCm: Number(body.neckCm) || null,
      abdomenCm: Number(body.abdomenCm) || null,
      waistCm: Number(body.waistCm) || null,
      hipCm: Number(body.hipCm) || null,
      measuredBodyFatPct: Number(body.measuredBodyFatPct) || null,
      skinfolds: body.skinfolds || null,
    });

    if(!composition)return error("Medidas incompletas ou incompatíveis com o protocolo selecionado. Confira os dados.",422);
    const answers = {
      ...Object.fromEntries(["pain","health","trainingHistory","experienceTime","breakTime","recovery","objectiveText"].map(k=>[k,clean(answersInput[k]).slice(0,3000)])),
      screening:Object.fromEntries(screeningKeys.map(k=>[k,answersInput.screening[k]])),
      screeningDetails:Object.fromEntries(screeningKeys.filter(k=>answersInput.screening[k]==="yes").map(k=>[k,typeof answersInput.screeningDetails?.[k]==="string"?answersInput.screeningDetails[k].trim().slice(0,1000):""])),
      ...((intake||parseJson<any>(existing?.answers_json,{}).reportedByAthlete)?{reportedByAthlete:true}:{}),
      compositionMethod,
      measuredBodyFatPct: Number(body.measuredBodyFatPct) || null,
      skinfolds: body.skinfolds || {},
    };

    if(existing){
      await env.DB.batch([
        env.DB.prepare(`UPDATE assessments SET reference_sex=?,answers_json=?,goals_json=?,weight_kg=?,height_cm=?,neck_cm=?,abdomen_cm=?,waist_cm=?,hip_cm=?,body_fat_pct=?,estimated_body_fat_kg=?,estimated_fat_free_mass_kg=?,body_fat_goal_pct=? WHERE id=? AND athlete_user_id=?`).bind(body.referenceSex,JSON.stringify(answers),JSON.stringify(body.goals),Number(body.weightKg),Number(body.heightCm),Number(body.neckCm)||null,Number(body.abdomenCm)||null,Number(body.waistCm)||null,Number(body.hipCm)||null,composition.bodyFatPct,composition.estimatedBodyFatKg,composition.estimatedFatFreeMassKg,Number(body.bodyFatGoalPct)||null,existing.id,athleteUserId),
        env.DB.prepare(`UPDATE timeline_events SET metadata_json=? WHERE athlete_user_id=? AND entity_type='Assessment' AND entity_id=?`).bind(JSON.stringify({bodyFatPct:composition.bodyFatPct,weightKg:Number(body.weightKg)}),athleteUserId,existing.id)
      ]);
      return json({id:existing.id,composition});
    }
    const priorId=clean(body.previousAssessmentId);
    if(priorId){const prior=await env.DB.prepare("SELECT id FROM assessments WHERE id=? AND athlete_user_id=? AND record_status='ACTIVE'").bind(priorId,athleteUserId).first();if(!prior)return error("Avaliação anterior inválida.",422);}
    const id = intake?intakeId:uuid();
    await env.DB.prepare(`
      INSERT INTO assessments
      (id,athlete_user_id,created_by_user_id,assessment_type,previous_assessment_id,
       assessment_date,reference_sex,answers_json,goals_json,weight_kg,height_cm,
       neck_cm,abdomen_cm,waist_cm,hip_cm,body_fat_pct,estimated_body_fat_kg,
       estimated_fat_free_mass_kg,body_fat_goal_pct,notes,
       assessment_scope,source,record_status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).bind(
      id,
      athleteUserId,
      user.id,
      type,
      clean(body.previousAssessmentId) || null,
      assessmentDate,
      body.referenceSex || null,
      JSON.stringify(answers),
      JSON.stringify(body.goals || []),
      Number(body.weightKg) || null,
      Number(body.heightCm) || null,
      Number(body.neckCm) || null,
      Number(body.abdomenCm) || null,
      Number(body.waistCm) || null,
      Number(body.hipCm) || null,
      composition?.bodyFatPct ?? null,
      composition?.estimatedBodyFatKg ?? null,
      composition?.estimatedFatFreeMassKg ?? null,
      Number(body.bodyFatGoalPct) || null,
      clean(body.notes) || null,
      "FULL",
      "PLATFORM",
      "ACTIVE"
    ).run();

    await addTimeline(
      env,
      athleteUserId,
      type === "INITIAL" ? "ASSESSMENT_INITIAL" : "ASSESSMENT_REASSESSMENT",
      type === "INITIAL" ? "Avaliação inicial" : "Reavaliação",
      "Avaliação registrada no histórico.",
      "Assessment",
      id,
      { bodyFatPct: composition?.bodyFatPct ?? null, weightKg: Number(body.weightKg) || null }
    );

    return json({ id, composition }, 201);
  }

  if (method === "GET" && path === "/api/assessments") {
    const user = await requireUser(env, request);
    const athleteUserId = url.searchParams.get("athleteUserId") || user.id;
    if (!(await canReadAthlete(env, user, athleteUserId))) return error("Sem permissão.", 403);
    // Sem autorização de dados de saúde, só o próprio aluno vê a avaliação.
    if (athleteUserId !== user.id && !(await hasHealthConsent(env, athleteUserId))) {
      return json({ assessments: [], healthConsent: false });
    }

    const result = await env.DB.prepare(`
      SELECT * FROM assessments
      WHERE athlete_user_id=? AND record_status='ACTIVE'
      ORDER BY assessment_date,created_at
    `).bind(athleteUserId).all<any>();

    return json({
      assessments: result.results.map((x) => ({
        ...x,
        answers: parseJson(x.answers_json, {}),
        goals: parseJson(x.goals_json, []),
      })),
    });
  }

  if (method === "GET" && path === "/api/evolution") {
    const user = await requireUser(env, request);
    const athleteUserId = url.searchParams.get("athleteUserId") || user.id;
    if (!(await canReadAthlete(env, user, athleteUserId))) return error("Sem permissão.", 403);
    const healthVisible = athleteUserId === user.id || await hasHealthConsent(env, athleteUserId);

    const assessments = healthVisible ? await env.DB.prepare(`
      SELECT id,assessment_type,assessment_date,assessment_scope,source,
             weight_kg,body_fat_pct,estimated_body_fat_kg,
             estimated_fat_free_mass_kg,body_fat_goal_pct
      FROM assessments
      WHERE athlete_user_id=? AND record_status='ACTIVE'
      ORDER BY assessment_date,created_at
    `).bind(athleteUserId).all() : { results: [] };

    const events = await env.DB.prepare(`
      SELECT event_type,title,description,event_date,entity_type,entity_id
      FROM timeline_events
      WHERE athlete_user_id=?
      ORDER BY event_date,created_at
    `).bind(athleteUserId).all();

    const athleteRow = await env.DB.prepare(`SELECT u.first_name,u.last_name,COALESCE(NULLIF(ap.photo_url,''),u.photo_url) photo_url FROM users u LEFT JOIN athlete_profiles ap ON ap.user_id=u.id WHERE u.id=?`).bind(athleteUserId).first<any>();
    return json({ healthConsent: healthVisible, assessments: assessments.results, timeline: events.results, athlete: athleteRow ? { firstName: athleteRow.first_name, lastName: athleteRow.last_name, photoUrl: athleteRow.photo_url } : null });
  }

  // ROUTINE -----------------------------------------------------------------
  if (method === "POST" && path === "/api/routines") {
    const user = await requireUser(env, request);
    const body = await readJson<any>(request);
    const athleteUserId = clean(body.athleteUserId) || user.id;

    if (!(await canProfessionallyWriteAthlete(env, user, athleteUserId))) {
      return error("A rotina esportiva só pode ser definida pelo profissional responsável.", 403);
    }

    const sessions = Array.isArray(body.sessions) ? body.sessions : [];
    if (!sessions.length) return error("Adicione pelo menos um treino à rotina.", 422);

    const current = await env.DB.prepare(`
      SELECT MAX(version_number) v FROM sport_routines WHERE athlete_user_id=?
    `).bind(athleteUserId).first<any>();

    const version = Number(current?.v || 0) + 1;
    const routineId = uuid();

    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO sport_routines
        (id,athlete_user_id,created_by_user_id,source,description,version_number,preferences_json)
        VALUES (?,?,?,?,?,?,?)
      `).bind(
        routineId,
        athleteUserId,
        user.id,
        ["AI_TEXT", "AI_AUDIO"].includes(body.source) ? body.source : "MANUAL",
        clean(body.description) || null,
        version,
        JSON.stringify(body.preferences || {})
      ),
      ...sessions.map((session: any, index: number) =>
        env.DB.prepare(`
          INSERT INTO sport_routine_sessions
          (id,routine_id,day_of_week,order_in_day,modality,session_type,details_json)
          VALUES (?,?,?,?,?,?,?)
        `).bind(
          uuid(),
          routineId,
          Number(session.dayOfWeek),
          Number(session.orderInDay || index + 1),
          clean(session.modality),
          clean(session.sessionType),
          JSON.stringify(session.details || {})
        )
      ),
    ]);

    await addTimeline(
      env, athleteUserId, "ROUTINE_UPDATED",
      "Rotina esportiva atualizada",
      "Uma nova versão da sua semana foi salva.",
      "SportRoutine", routineId, { version }
    );

    return json({ id: routineId, versionNumber: version }, 201);
  }

  if (method === "GET" && path === "/api/routines/latest") {
    const user = await requireUser(env, request);
    const athleteUserId = url.searchParams.get("athleteUserId") || user.id;
    if (!(await canReadAthlete(env, user, athleteUserId))) return error("Sem permissão.", 403);
    return json({ routine: await getLatestRoutine(env, athleteUserId) });
  }

  if (method === "GET" && path === "/api/routines/history") {
    const user = await requireUser(env, request);
    const athleteUserId = url.searchParams.get("athleteUserId") || user.id;
    if (!(await canReadAthlete(env,user,athleteUserId))) return error("Sem permissão.",403);
    const result=await env.DB.prepare(`
      SELECT id,version_number,source,description,created_at
      FROM sport_routines
      WHERE athlete_user_id=?
      ORDER BY version_number DESC
      LIMIT 20
    `).bind(athleteUserId).all();
    return json({versions:result.results});
  }

  const routineRestore=path.match(/^\/api\/routines\/([^/]+)\/restore$/);
  if(method==="POST"&&routineRestore){
    const user=await requireUser(env,request);
    const sourceRoutine=await env.DB.prepare(`SELECT * FROM sport_routines WHERE id=?`).bind(routineRestore[1]).first<any>();
    if(!sourceRoutine)return error("Versão da rotina não encontrada.",404);
    if(!(await canProfessionallyWriteAthlete(env,user,sourceRoutine.athlete_user_id)))return error("Sem permissão.",403);

    const sessions=await env.DB.prepare(`
      SELECT day_of_week,order_in_day,modality,session_type,details_json
      FROM sport_routine_sessions WHERE routine_id=? ORDER BY day_of_week,order_in_day
    `).bind(sourceRoutine.id).all<any>();
    const current=await env.DB.prepare(`SELECT MAX(version_number) v FROM sport_routines WHERE athlete_user_id=?`).bind(sourceRoutine.athlete_user_id).first<any>();
    const version=Number(current?.v||0)+1;
    const routineId=uuid();

    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO sport_routines
        (id,athlete_user_id,created_by_user_id,source,description,version_number,preferences_json)
        VALUES (?,?,?,?,?,?,?)
      `).bind(
        routineId,sourceRoutine.athlete_user_id,user.id,"MANUAL",
        `Restaurada da versão ${sourceRoutine.version_number}`,
        version,sourceRoutine.preferences_json
      ),
      ...sessions.results.map((session:any)=>env.DB.prepare(`
        INSERT INTO sport_routine_sessions
        (id,routine_id,day_of_week,order_in_day,modality,session_type,details_json)
        VALUES (?,?,?,?,?,?,?)
      `).bind(uuid(),routineId,session.day_of_week,session.order_in_day,session.modality,session.session_type,session.details_json))
    ]);

    await addTimeline(env,sourceRoutine.athlete_user_id,"ROUTINE_RESTORED","Rotina restaurada",
      `A versão ${sourceRoutine.version_number} foi restaurada como versão ${version}.`,
      "SportRoutine",routineId,{restoredFrom:sourceRoutine.id,version});
    return json({ok:true,id:routineId,versionNumber:version});
  }

  // AUDIO / AI --------------------------------------------------------------
  if (method === "POST" && path === "/api/ai/interpret-routine") {
    const user = await requireUser(env, request);
    await enforceRateLimit(env, LIMITS.aiPerUser(user.id));
    const body = await readJson<any>(request);
    const athleteUserId = clean(body.athleteUserId);
    if (!athleteUserId || !(await canProfessionallyWriteAthlete(env, user, athleteUserId))) {
      return error("A interpretação da rotina está disponível no workspace profissional do aluno.", 403);
    }
    const description = clean(body.description);
    if (description.length < 5) return error("Descreva um pouco mais da semana do aluno.", 422);
    const result = await interpretRoutine(env, description);
    return json(result);
  }

  if (method === "POST" && path === "/api/ai/transcribe") {
    const user = await requireUser(env, request);
    await enforceRateLimit(env, LIMITS.aiPerUser(user.id));
    const form = await request.formData();
    const file = form.get("file");
    const athleteUserId = clean(form.get("athleteUserId"));

    if (!athleteUserId || !(await canProfessionallyWriteAthlete(env, user, athleteUserId))) {
      return error("A transcrição de rotina está disponível no workspace profissional do aluno.", 403);
    }
    if (!(file instanceof File)) return error("Envie um arquivo de áudio no campo file.", 422);
    if (file.size > 20 * 1024 * 1024) return error("Áudio acima do limite de 20 MB.", 413);

    return json(await transcribeAudio(env, file));
  }

  function cyclePhases(n:number){
    const a=Math.round(n/3),b=Math.round(2*n/3);
    return [
      {name:'Iniciação',startWeek:1,endWeek:a,focus:'Adaptação, técnica e criação de rotina'},
      {name:'Desenvolvimento',startWeek:a+1,endWeek:b,focus:'Progressão de carga e volume'},
      {name:'Meta',startWeek:b+1,endWeek:n,focus:'Consolidação e chegada ao objetivo'},
    ];
  }
  if(method==='POST'&&path==='/api/plans/manual'){
    const user=await requireUser(env,request);const body=await readJson<any>(request);if(!body||typeof body!=='object')return error('Dados inválidos.',422);const athleteId=clean(body.athleteUserId);
    if(!user.roles.includes('PERSONAL_TRAINER')||!(await canProfessionallyWriteAthlete(env,user,athleteId)))return error('Sem permissão.',403);
    const rel=await env.DB.prepare("SELECT id FROM athlete_trainer_relationships WHERE trainer_user_id=? AND athlete_user_id=? AND status='ACTIVE'").bind(user.id,athleteId).first<any>();
    if(!rel)return error('Vínculo ativo necessário.',403);
    const report=await env.DB.prepare("SELECT id FROM intake_requests WHERE relationship_id=? AND kind='ROUTINE' AND status='SUBMITTED'").bind(rel.id).first();
    const assessment=await env.DB.prepare("SELECT id FROM assessments WHERE athlete_user_id=? AND record_status='ACTIVE' AND assessment_scope='FULL'").bind(athleteId).first();
    if(!report||!assessment)return error('Receba a avaliação e a rotina antes de prescrever.',422);
    const weeks=body.durationWeeks;const objective=clean(body.objectiveText);const rows=body.sessions;
    const modalities=['Musculação','Corrida','HYROX','Futebol','Vôlei','Natação','Descanso','Outra modalidade'];
    if(![4,8,12,16].includes(weeks)||!objective||objective.length>2000||!Array.isArray(rows)||!rows.length||rows.length>56||rows.some((s:any)=>!s||!Number.isInteger(s.dayOfWeek)||s.dayOfWeek<1||s.dayOfWeek>7||!modalities.includes(s.modality)||typeof s.sessionType!=='string'||!s.sessionType.trim()||s.sessionType.length>100)||!rows.some((s:any)=>s.modality!=='Descanso'))return error('Revise o ciclo e as sessões.',422);
    const prefs=body.preferences||{};const priorities=Array.isArray(prefs.strengthPriorities)?prefs.strengthPriorities.filter((x:any)=>typeof x==='string').slice(0,8).map((x:string)=>x.slice(0,80)):[];
    const preferences={strengthPriorities:priorities,equipment:clean(prefs.equipment).slice(0,2000),desiredRestDays:Math.max(0,Math.min(6,Number(prefs.desiredRestDays)||0)),notes:clean(prefs.notes).slice(0,2000)};
    const routineId=uuid();const planId=uuid();const versionId=uuid();const max=await env.DB.prepare("SELECT MAX(version_number) v FROM sport_routines WHERE athlete_user_id=?").bind(athleteId).first<any>();
    const cleanRows=rows.map((s:any)=>({dayOfWeek:s.dayOfWeek,modality:s.modality,sessionType:s.sessionType.trim(),details:typeof s.details?.notes==='string'?s.details.notes.slice(0,1000):'',stations:Array.isArray(s.details?.stations)?s.details.stations.filter((v:any)=>typeof v==='string').slice(0,8).map((v:string)=>v.slice(0,80)):[],exercises:Array.isArray(s.exercises)?s.exercises.filter((e:any)=>e&&typeof e.name==='string'&&e.name.trim()).slice(0,30).map((e:any)=>({name:e.name.trim().slice(0,120),muscleGroup:typeof e.muscleGroup==='string'?e.muscleGroup.slice(0,40):'',sets:String(e.sets??'').slice(0,20),reps:String(e.reps??'').slice(0,40),durationMinutes:0,restSeconds:Math.max(0,Math.min(600,Math.round(Number(e.restSeconds)||0))),notes:typeof e.notes==='string'?e.notes.slice(0,300):''})):[]}));
    const content={summary:objective,durationWeeks:weeks,phases:cyclePhases(weeks),weeks:Array.from({length:weeks},(_,i)=>({weekNumber:i+1,focus:objective,sessions:cleanRows.filter((s:any)=>s.modality!=='Descanso').map((s:any)=>({...s,title:`${s.modality} • ${s.sessionType}`,details:[s.details,s.stations.length?`Estações: ${s.stations.join(", ")}`:""] .filter(Boolean).join(" • "),exercises:s.exercises}))})),preferences};
    await env.DB.batch([
      env.DB.prepare("INSERT INTO sport_routines(id,athlete_user_id,created_by_user_id,source,description,version_number,preferences_json) VALUES(?,?,?,'MANUAL',?,?,?)").bind(routineId,athleteId,user.id,objective,Number(max?.v||0)+1,JSON.stringify(preferences)),
      ...cleanRows.map((s:any,i:number)=>env.DB.prepare("INSERT INTO sport_routine_sessions(id,routine_id,day_of_week,order_in_day,modality,session_type,details_json) VALUES(?,?,?,?,?,?,?)").bind(uuid(),routineId,s.dayOfWeek,cleanRows.slice(0,i+1).filter((x:any)=>x.dayOfWeek===s.dayOfWeek).length,s.modality,s.sessionType,JSON.stringify({notes:s.details,stations:s.stations,exercises:s.exercises}))),
      env.DB.prepare("UPDATE training_plans SET status='ARCHIVED',updated_at=CURRENT_TIMESTAMP WHERE athlete_user_id=? AND status='DRAFT'").bind(athleteId),
      env.DB.prepare("INSERT INTO training_plans(id,athlete_user_id,trainer_user_id,title,status,duration_weeks,start_date) VALUES(?,?,?,?,'DRAFT',?,?)").bind(planId,athleteId,user.id,(clean(body.title).slice(0,80)||'Ciclo de treinamento'),weeks,sundayOf(localDateInTimeZone())),
      env.DB.prepare("INSERT INTO training_plan_versions(id,plan_id,version_number,source,status,generated_by_user_id,content_json) VALUES(?,?,1,'MANUAL','DRAFT',?,?)").bind(versionId,planId,user.id,JSON.stringify(content)),
      env.DB.prepare("UPDATE training_plans SET current_version_id=? WHERE id=?").bind(versionId,planId)
    ]);
    return json({ok:true,planId},201);
  }

  if (method === "POST" && path === "/api/plans/generate") {
    await requireUser(env,request);
    return error("Geração por IA suspensa. Utilize a montagem manual do treino.",410);
  }

  const planTitle = path.match(/^\/api\/plans\/([^/]+)\/title$/);
  if (method === "PUT" && planTitle) {
    const user = await requireUser(env, request);
    const body = await readJson<any>(request);
    const title = clean(body?.title);
    if (!title || title.length > 80) return error("Informe um nome de até 80 caracteres.", 422);
    const plan = await env.DB.prepare("SELECT id,athlete_user_id FROM training_plans WHERE id=?").bind(planTitle[1]).first<any>();
    if (!plan || !user.roles.includes("PERSONAL_TRAINER") || !(await canProfessionallyWriteAthlete(env, user, plan.athlete_user_id))) return error("Treino indisponível.", 404);
    await env.DB.prepare("UPDATE training_plans SET title=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(title, plan.id).run();
    await addAudit(env, user.id, "PLAN_RENAMED", "TrainingPlan", plan.id, { title });
    return json({ ok: true, title });
  }

  if (method === "GET" && path === "/api/plans/latest") {
    const user = await requireUser(env, request);
    const athleteUserId = url.searchParams.get("athleteUserId") || user.id;
    if (!(await canReadAthlete(env, user, athleteUserId))) return error("Sem permissão.", 403);

    const self=athleteUserId===user.id&&!user.roles.includes("ADMIN_MASTER");
    const plan = await env.DB.prepare(`
      SELECT v.id selected_version_id,p.*,v.version_number,v.status version_status,v.source,
             v.content_json,v.created_at version_created_at
      FROM training_plans p
      JOIN training_plan_versions v ON v.id=${self?"(SELECT id FROM training_plan_versions WHERE plan_id=p.id AND status='PUBLISHED' ORDER BY version_number DESC LIMIT 1)":"p.current_version_id"}
      WHERE p.athlete_user_id=? ${self?"AND p.status='ACTIVE'":"AND p.status IN ('ACTIVE','DRAFT')"}
      ORDER BY p.created_at DESC,p.rowid DESC LIMIT 1
    `).bind(athleteUserId).first<any>();

    if (!plan) return json({ plan: null });

    plan.current_version_id=plan.selected_version_id;
    const content = parseJson<any>(plan.content_json, null);
    if (content?.weeks && plan.current_version_id) {
      const overrides = await env.DB.prepare(`
        SELECT week_number,day_of_week,session_order,session_json
        FROM training_session_overrides
        WHERE plan_version_id=? AND athlete_user_id=?
        ORDER BY week_number,day_of_week,session_order
      `).bind(plan.current_version_id, athleteUserId).all<any>();

      for (const row of overrides.results) {
        const targetWeek = content.weeks.find((w: any) => Number(w.weekNumber) === Number(row.week_number));
        if (!targetWeek || !Array.isArray(targetWeek.sessions)) continue;

        let order = 0;
        const targetIndex = targetWeek.sessions.findIndex((session: any) => {
          if (Number(session.dayOfWeek) !== Number(row.day_of_week)) return false;
          order += 1;
          return order === Number(row.session_order);
        });

        if (targetIndex >= 0) {
          targetWeek.sessions[targetIndex] = parseJson(row.session_json, targetWeek.sessions[targetIndex]);
        }
      }
    }

    return json({
      plan: {
        ...plan,
        content,
      },
    });
  }

  const planVersions=path.match(/^\/api\/plans\/([^/]+)\/versions$/);
  if(method==="GET"&&planVersions){
    const user=await requireUser(env,request);
    const plan=await env.DB.prepare(`SELECT * FROM training_plans WHERE id=?`).bind(planVersions[1]).first<any>();
    if(!plan)return error("Plano não encontrado.",404);
    if(!(await canReadAthlete(env,user,plan.athlete_user_id)))return error("Sem permissão.",403);
    const versions=await env.DB.prepare(`
      SELECT id,version_number,source,status,created_at
      FROM training_plan_versions
      WHERE plan_id=? ${user.id===plan.athlete_user_id?"AND status='PUBLISHED'":""}
      ORDER BY version_number DESC
      LIMIT 20
    `).bind(plan.id).all();
    return json({versions:versions.results,currentVersionId:plan.current_version_id});
  }

  const restorePlanVersion=path.match(/^\/api\/plans\/([^/]+)\/versions\/([^/]+)\/restore$/);
  if(method==="POST"&&restorePlanVersion){
    const user=await requireUser(env,request);
    const plan=await env.DB.prepare(`SELECT * FROM training_plans WHERE id=?`).bind(restorePlanVersion[1]).first<any>();
    if(!plan)return error("Plano não encontrado.",404);
    if(!(await canProfessionallyWriteAthlete(env,user,plan.athlete_user_id)))return error("Sem permissão.",403);
    const source=await env.DB.prepare(`SELECT * FROM training_plan_versions WHERE id=? AND plan_id=?`).bind(restorePlanVersion[2],plan.id).first<any>();
    if(!source)return error("Versão não encontrada.",404);
    const maxVersion=await env.DB.prepare(`SELECT MAX(version_number) v FROM training_plan_versions WHERE plan_id=?`).bind(plan.id).first<any>();
    const versionNumber=Number(maxVersion?.v||0)+1;
    const versionId=uuid();
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO training_plan_versions
        (id,plan_id,version_number,source,status,generated_by_user_id,content_json)
        VALUES (?,?,?,'MANUAL','UNDER_REVIEW',?,?)
      `).bind(versionId,plan.id,versionNumber,user.id,source.content_json),
      env.DB.prepare(`UPDATE training_plans SET current_version_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(versionId,plan.id)
    ]);
    await addTimeline(env,plan.athlete_user_id,"PLAN_RESTORED","Versão de treino restaurada",
      `A versão ${source.version_number} foi restaurada para revisão como versão ${versionNumber}.`,
      "TrainingPlanVersion",versionId,{restoredFrom:source.id});
    return json({ok:true,versionId,versionNumber,status:"UNDER_REVIEW"});
  }

  const sessionOverride = path.match(/^\/api\/plans\/([^/]+)\/session-override$/);
  if (method === "POST" && sessionOverride) {
    const user = await requireUser(env, request);
    const plan = await env.DB.prepare(`SELECT * FROM training_plans WHERE id=?`).bind(sessionOverride[1]).first<any>();
    if (!plan) return error("Plano não encontrado.", 404);
    if (plan.athlete_user_id !== user.id) {
      return error("Só o próprio aluno pode ajustar esta sessão.", 403);
    }
    const published=await env.DB.prepare("SELECT id FROM training_plan_versions WHERE plan_id=? AND status='PUBLISHED' ORDER BY version_number DESC LIMIT 1").bind(plan.id).first<any>();
    if(plan.status!=="ACTIVE"||!published)return error("Plano não publicado.",403);
    plan.current_version_id=published.id;

    const body = await readJson<any>(request);
    const weekNumber = Number(body.weekNumber);
    const dayOfWeek = Number(body.dayOfWeek);
    const sessionOrder = Math.max(1, Number(body.sessionOrder || 1));
    const session = body.session;

    if (!weekNumber || dayOfWeek < 1 || dayOfWeek > 7 || !session || !Array.isArray(session.exercises)) {
      return error("Sessão inválida.", 422);
    }

    const existing = await env.DB.prepare(`
      SELECT id FROM training_session_overrides
      WHERE plan_version_id=? AND athlete_user_id=? AND week_number=? AND day_of_week=? AND session_order=?
    `).bind(plan.current_version_id, user.id, weekNumber, dayOfWeek, sessionOrder).first<any>();

    if (existing) {
      await env.DB.prepare(`
        UPDATE training_session_overrides
        SET session_json=?,updated_at=CURRENT_TIMESTAMP
        WHERE id=?
      `).bind(JSON.stringify(session), existing.id).run();
    } else {
      await env.DB.prepare(`
        INSERT INTO training_session_overrides
        (id,plan_id,plan_version_id,athlete_user_id,week_number,day_of_week,session_order,session_json)
        VALUES (?,?,?,?,?,?,?,?)
      `).bind(
        uuid(), plan.id, plan.current_version_id, user.id,
        weekNumber, dayOfWeek, sessionOrder, JSON.stringify(session)
      ).run();
    }

    await addAudit(env, user.id, "TRAINING_SESSION_CUSTOMIZED", "TrainingPlan", plan.id, {
      weekNumber, dayOfWeek, sessionOrder
    });

    return json({ ok: true });
  }

  // Salvamento automático da prescrição pelo Personal.
  // Versão ainda não liberada: atualiza o conteúdo no lugar (sem criar versão a cada toque).
  // Versão liberada: cria uma nova versão em revisão; o aluno continua vendo a liberada até aprovar de novo.
  const planContent = path.match(/^\/api\/plans\/([^/]+)\/content$/);
  if (method === "PUT" && planContent) {
    const user = await requireUser(env, request);
    const plan = await env.DB.prepare(`SELECT * FROM training_plans WHERE id=?`).bind(planContent[1]).first<any>();
    if (!plan) return error("Plano não encontrado.", 404);
    if (!(await canProfessionallyWriteAthlete(env, user, plan.athlete_user_id))) return error("Somente o profissional responsável pode ajustar a prescrição.", 403);
    const current = await env.DB.prepare(`SELECT * FROM training_plan_versions WHERE id=?`).bind(plan.current_version_id).first<any>();
    if (!current) return error("Versão atual não encontrada.", 404);
    const body = await readJson<any>(request);
    const content = body?.content;
    if (!content || !Array.isArray(content.weeks) || content.weeks.length > 60) return error("Conteúdo do plano inválido.", 422);
    const raw = JSON.stringify(content);
    if (raw.length > 900000) return error("Plano grande demais.", 413);
    if (current.status !== "PUBLISHED") {
      await env.DB.prepare(`UPDATE training_plan_versions SET content_json=? WHERE id=?`).bind(raw, current.id).run();
      await env.DB.prepare(`UPDATE training_plans SET updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(plan.id).run();
      return json({ ok: true, versionId: current.id, versionNumber: current.version_number, status: current.status });
    }
    const maxVersion = await env.DB.prepare(`SELECT MAX(version_number) v FROM training_plan_versions WHERE plan_id=?`).bind(plan.id).first<any>();
    const versionNumber = Number(maxVersion?.v || 0) + 1;
    const versionId = uuid();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO training_plan_versions (id,plan_id,version_number,source,status,generated_by_user_id,content_json) VALUES (?,?,?,'MANUAL','UNDER_REVIEW',?,?)`).bind(versionId, plan.id, versionNumber, user.id, raw),
      env.DB.prepare(`UPDATE training_plans SET current_version_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(versionId, plan.id),
    ]);
    await addTimeline(env, plan.athlete_user_id, "PLAN_REVISED", "Plano ajustado", `Versão ${versionNumber} criada a partir de ajustes do Personal.`, "TrainingPlanVersion", versionId, { editedBy: user.id });
    return json({ ok: true, versionId, versionNumber, status: "UNDER_REVIEW" }, 201);
  }

  const revise = path.match(/^\/api\/plans\/([^/]+)\/revise$/);
  if (method === "POST" && revise) {
    const user = await requireUser(env, request);
    const plan = await env.DB.prepare(`SELECT * FROM training_plans WHERE id=?`).bind(revise[1]).first<any>();
    if (!plan) return error("Plano não encontrado.", 404);

    const professionalAccess = await canProfessionallyWriteAthlete(env, user, plan.athlete_user_id);
    if (!professionalAccess) {
      return error("Somente o profissional responsável pode revisar a prescrição.", 403);
    }

    const current = await env.DB.prepare(`SELECT * FROM training_plan_versions WHERE id=?`).bind(plan.current_version_id).first<any>();
    if (!current) return error("Versão atual não encontrada.", 404);

    const body = await readJson<any>(request);
    const content = body.content;
    if (!content || !Array.isArray(content.weeks)) return error("Conteúdo do plano inválido.", 422);

    const maxVersion = await env.DB.prepare(`SELECT MAX(version_number) v FROM training_plan_versions WHERE plan_id=?`).bind(plan.id).first<any>();
    const versionNumber = Number(maxVersion?.v || 0) + 1;
    const versionId = uuid();
    const status = "UNDER_REVIEW";

    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO training_plan_versions
        (id,plan_id,version_number,source,status,generated_by_user_id,content_json)
        VALUES (?,? ,?,'MANUAL',?,?,?)
      `).bind(versionId, plan.id, versionNumber, status, user.id, JSON.stringify(content)),
      env.DB.prepare(`UPDATE training_plans SET current_version_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(versionId, plan.id),
    ]);

    await addTimeline(
      env, plan.athlete_user_id, "PLAN_REVISED", "Plano ajustado",
      `Versão ${versionNumber} criada a partir de ajustes no rascunho.`,
      "TrainingPlanVersion", versionId, { editedBy: user.id }
    );

    return json({ ok: true, versionId, versionNumber, status }, 201);
  }

  const approve = path.match(/^\/api\/plans\/([^/]+)\/approve$/);
  if (method === "POST" && approve) {
    const user = await requireUser(env, request);
    requireRole(user, "PERSONAL_TRAINER", "ADMIN_MASTER");

    const plan = await env.DB.prepare(`SELECT * FROM training_plans WHERE id=?`).bind(approve[1]).first<any>();
    if (!plan) return error("Plano não encontrado.", 404);

    if (!(await canProfessionallyWriteAthlete(env, user, plan.athlete_user_id))) {
      return error("Somente o profissional responsável pode aprovar esta prescrição.", 403);
    }
    if (!plan.current_version_id||!["DRAFT","ACTIVE"].includes(plan.status)) return error("Plano indisponível para publicação.", 422);

    const body = await readJson<any>(request).catch(() => ({}));
    const versionToApprove=await env.DB.prepare("SELECT source,content_json FROM training_plan_versions WHERE id=?").bind(plan.current_version_id).first<any>();
    const approvalContent=parseJson<any>(versionToApprove?.content_json,null);
    if(versionToApprove?.source==='MANUAL'&&(!Array.isArray(approvalContent?.weeks)||!approvalContent.weeks.length||approvalContent.weeks.some((w:any)=>!Array.isArray(w.sessions)||w.sessions.some((s:any)=>s.modality==='Musculação'&&(!Array.isArray(s.exercises)||!s.exercises.length)))))return error('Complete os exercícios de musculação antes de liberar o treino.',422);
    const approvalId = uuid();

    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO plan_approvals
        (id,plan_version_id,approved_by_user_id,professional_credential_id,status,notes)
        VALUES (?,?,?,?, 'APPROVED', ?)
      `).bind(
        approvalId,
        plan.current_version_id,
        user.id,
        clean(body.credentialId) || null,
        clean(body.notes) || null
      ),
      env.DB.prepare(`
        UPDATE training_plan_versions SET status='PUBLISHED' WHERE id=?
      `).bind(plan.current_version_id),
      env.DB.prepare("UPDATE training_plans SET status='ARCHIVED',updated_at=CURRENT_TIMESTAMP WHERE athlete_user_id=? AND id<>? AND status='ACTIVE'").bind(plan.athlete_user_id,plan.id),
      env.DB.prepare(`
        UPDATE training_plans SET status='ACTIVE',updated_at=CURRENT_TIMESTAMP WHERE id=?
      `).bind(plan.id),
    ]);

    await addTimeline(
      env, plan.athlete_user_id,
      "PLAN_PUBLISHED",
      "Plano de treino liberado",
      "Seu plano foi revisado e está ativo.",
      "TrainingPlan", plan.id
    );

    return json({ ok: true, approvalId });
  }

const notificationRead = path.match(/^\/api\/notifications\/([^/]+)\/read$/);
if (method === "POST" && notificationRead) {
  const user = await requireUser(env, request);
  const notification = await env.DB.prepare(`
    SELECT id FROM notifications WHERE id=? AND user_id=?
  `).bind(notificationRead[1],user.id).first();

  if (!notification) return error("Notificação não encontrada.", 404);

  await env.DB.prepare(`
    UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?
  `).bind(notificationRead[1],user.id).run();

  return json({ok:true});
}

  // NUTRITION ---------------------------------------------------------------
  if (method === "GET" && path === "/api/nutrition") {
    const user = await requireUser(env, request);
    requireRole(user, "ALUNO");

    const plan = await env.DB.prepare(`
      SELECT id,title,status,original_start_date,original_end_date,duration_weeks,content_json,created_at,updated_at
      FROM nutrition_plans
      WHERE athlete_user_id=? AND status='ACTIVE'
      ORDER BY created_at DESC LIMIT 1
    `).bind(user.id).first<any>();

    const preferences = await env.DB.prepare(`
      SELECT enabled,meal_enabled,hydration_enabled,lead_minutes,meal_duration_minutes,hydration_duration_minutes
      FROM nutrition_notification_preferences WHERE user_id=?
    `).bind(user.id).first<any>();

    return json({
      plan: plan ? {
        id: plan.id,
        title: plan.title,
        status: plan.status,
        originalStartDate: plan.original_start_date,
        originalEndDate: plan.original_end_date,
        durationWeeks: plan.duration_weeks,
        content: parseJson(plan.content_json, {}),
        createdAt: plan.created_at,
        updatedAt: plan.updated_at,
      } : null,
      notificationPreferences: preferences ? {
        enabled: !!preferences.enabled,
        mealEnabled: !!preferences.meal_enabled,
        hydrationEnabled: !!preferences.hydration_enabled,
        leadMinutes: Number(preferences.lead_minutes || 5),
        mealDurationMinutes: Number(preferences.meal_duration_minutes || 30),
        hydrationDurationMinutes: Number(preferences.hydration_duration_minutes || 15),
      } : {
        enabled: false,
        mealEnabled: true,
        hydrationEnabled: true,
        leadMinutes: 5,
        mealDurationMinutes: 30,
        hydrationDurationMinutes: 15,
      }
    });
  }

  if (method === "PUT" && path === "/api/nutrition/notifications") {
    const user = await requireUser(env, request);
    requireRole(user, "ALUNO");
    const body = await readJson<any>(request);
    const enabled = body.enabled ? 1 : 0;
    const mealEnabled = body.mealEnabled === false ? 0 : 1;
    const hydrationEnabled = body.hydrationEnabled === false ? 0 : 1;

    await env.DB.prepare(`
      INSERT INTO nutrition_notification_preferences
      (user_id,enabled,meal_enabled,hydration_enabled,lead_minutes,meal_duration_minutes,hydration_duration_minutes,updated_at)
      VALUES (?,?,?,?,5,30,15,CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET
        enabled=excluded.enabled,
        meal_enabled=excluded.meal_enabled,
        hydration_enabled=excluded.hydration_enabled,
        lead_minutes=5,
        meal_duration_minutes=30,
        hydration_duration_minutes=15,
        updated_at=CURRENT_TIMESTAMP
    `).bind(user.id,enabled,mealEnabled,hydrationEnabled).run();

    await addAudit(env,user.id,"NUTRITION_NOTIFICATIONS_UPDATED","User",user.id,{
      enabled:!!enabled,mealEnabled:!!mealEnabled,hydrationEnabled:!!hydrationEnabled
    });
    return json({ok:true});
  }

  // TIMELINE / ACCOUNT ------------------------------------------------------
  if (method === "GET" && path === "/api/timeline") {
    const user = await requireUser(env, request);
    const athleteUserId = url.searchParams.get("athleteUserId") || user.id;
    if (!(await canReadAthlete(env, user, athleteUserId))) return error("Sem permissão.", 403);

    const events = await env.DB.prepare(`
      SELECT * FROM timeline_events
      WHERE athlete_user_id=?
      ORDER BY event_date DESC,created_at DESC
      LIMIT 100
    `).bind(athleteUserId).all();

    return json({ events: events.results });
  }

  if (method === "POST" && path === "/api/account/delete") {
    const user = await requireUser(env, request);
    await enforceRateLimit(env, LIMITS.passwordCheckPerUser(user.id));
    const body = await readJson<any>(request);
    const row = await env.DB.prepare(`
      SELECT password_hash,password_salt FROM users WHERE id=?
    `).bind(user.id).first<any>();

    if (!row || !(await verifyPassword(clean(body.password), row.password_salt, row.password_hash))) {
      return error("Confirme sua senha para excluir a conta.", 401);
    }

    if (user.roles.includes("ADMIN_MASTER")) {
      const activeAdmins = await env.DB.prepare(`
        SELECT COUNT(DISTINCT u.id) total
        FROM users u
        JOIN user_roles ur ON ur.user_id=u.id AND ur.role='ADMIN_MASTER'
        WHERE u.status='ACTIVE'
      `).first<any>();
      if (Number(activeAdmins?.total||0) <= 1) {
        return error("O último Admin Master ativo não pode excluir a própria conta.", 409);
      }
    }

    if (user.roles.includes("PERSONAL_TRAINER")) {
      await notifyTrainerExit(env,user.id);
    }

    await deleteUserData(env, user.id);
    await addAudit(env, user.id, "ACCOUNT_DELETED", "User", user.id, { mode: "hard_delete_personal_data" });
    return json(
      { ok: true },
      200,
      { "set-cookie": "athlete_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" }
    );
  }

  return error("Rota não encontrada.", 404);
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    // Só HTTPS (exceto no computador do desenvolvedor).
    if (url.protocol === "http:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 308);
    }
    if (request.method === "OPTIONS") return withSecurityHeaders(new Response(null, { status: 204 }));

    try {
      const response = await route(request, env);
      try { await maybeCleanupRateLimits(env); } catch { /* limpeza é opcional */ }
      return withSecurityHeaders(response);
    } catch (err) {
      const status = statusFrom(err);
      // Log sem corpo da requisição, senha, token ou dado de saúde: só rota, código e mensagem.
      console.error(JSON.stringify({ at: nowIso(), method: request.method, path: url.pathname, status, message: (err as Error)?.message || "erro" }));
      // Erro interno não mostra detalhes técnicos para quem está usando o app.
      const message = status >= 500 ? "Erro inesperado. Tente de novo em instantes." : ((err as Error).message || "Erro inesperado.");
      const extra = err instanceof HttpError ? err.headers : {};
      return withSecurityHeaders(error(message, status, undefined, extra));
    }
  },
};
