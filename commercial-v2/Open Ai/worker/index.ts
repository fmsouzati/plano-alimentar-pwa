import type { Env, Role, SessionUser } from "./types";
import { json, error, readJson, assertSameOrigin } from "./http";
import { createSession, currentUser, destroySession, hashPassword, requireRole, requireUser, verifyPassword } from "./auth";
import { estimateBodyComposition } from "./body-composition";
import { generateTrainingPlan, interpretRoutine } from "./ai/provider";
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

async function canAccessAthlete(env: Env, actor: SessionUser, athleteUserId: string) {
  if (actor.id === athleteUserId || actor.roles.includes("ADMIN_MASTER")) return true;
  if (!actor.roles.includes("PERSONAL_TRAINER")) return false;
  const rel = await env.DB.prepare(`
    SELECT id FROM athlete_trainer_relationships
    WHERE athlete_user_id=? AND trainer_user_id=? AND status IN ('ACTIVE','TRANSITION')
    ORDER BY created_at DESC LIMIT 1
  `).bind(athleteUserId, actor.id).first();
  return !!rel;
}

async function canProfessionallyWriteAthlete(env: Env, actor: SessionUser, athleteUserId: string) {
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
  if (actor.id === athleteUserId || actor.roles.includes("ADMIN_MASTER")) return true;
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
  assertSameOrigin(request);
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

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

    if (!firstName || !lastName || !email.includes("@") || password.length < 8) {
      return error("Preencha nome, sobrenome, e-mail válido e senha com pelo menos 8 caracteres.", 422);
    }
    if (!["ALUNO", "PERSONAL_TRAINER"].includes(role)) return error("Papel inválido.", 422);

    const exists = await env.DB.prepare(`SELECT id FROM users WHERE email=?`).bind(email).first();
    if (exists) return error("Já existe uma conta com este e-mail.", 409);

    const userId = uuid();
    const { salt, hash } = await hashPassword(password);

    const statements = [
      env.DB.prepare(`
        INSERT INTO users
        (id,email,password_hash,password_salt,first_name,last_name,birth_date)
        VALUES (?,?,?,?,?,?,?)
      `).bind(userId, email, hash, salt, firstName, lastName, clean(body.birthDate) || null),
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
    await addAudit(env, userId, "USER_REGISTERED", "User", userId, { role });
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

    const row = await env.DB.prepare(`
      SELECT id,email,password_hash,password_salt,first_name,last_name,status
      FROM users WHERE email=?
    `).bind(email).first<any>();

    if (!row || row.status !== "ACTIVE" || !(await verifyPassword(password, row.password_salt, row.password_hash))) {
      return error("E-mail ou senha inválidos.", 401);
    }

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

    if (email.includes("@")) {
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

    if (!token) return error("Link de recuperação inválido.", 422);
    if (newPassword.length < 10) return error("A nova senha deve ter pelo menos 10 caracteres.", 422);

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

  if (method === "GET" && path === "/api/auth/me") {
    return json({ user: await currentUser(env, request) });
  }

  if (method === "POST" && path === "/api/admin/bootstrap/create-account") {
    if (!env.BOOTSTRAP_ADMIN_SECRET) return error("BOOTSTRAP_ADMIN_SECRET não configurada.", 503);
    if (request.headers.get("x-bootstrap-secret") !== env.BOOTSTRAP_ADMIN_SECRET) {
      return error("Segredo inválido.", 403);
    }

    const body = await readJson<any>(request);
    const firstName = clean(body.firstName) || "Admin";
    const lastName = clean(body.lastName) || "Master";
    const email = normalizeEmail(body.email);
    const password = clean(body.password);

    if (!email.includes("@") || password.length < 10) {
      return error("Informe um e-mail válido e uma senha com pelo menos 10 caracteres.", 422);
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

      payload.latestRoutine = await getLatestRoutine(env, user.id);

      payload.latestPlan = await env.DB.prepare(`
        SELECT
          p.id,p.title,p.status,p.duration_weeks,p.current_version_id,p.created_at,p.start_date,
          v.version_number,v.status version_status,v.content_json
        FROM training_plans p
        LEFT JOIN training_plan_versions v ON v.id=p.current_version_id
        WHERE p.athlete_user_id=?
        ORDER BY p.created_at DESC LIMIT 1
      `).bind(user.id).first<any>();

      if (payload.latestPlan) {
        const plan = payload.latestPlan;
        const content = parseJson<any>(plan.content_json, null);
        const durationWeeks = Math.max(1, Number(plan.duration_weeks || content?.durationWeeks || 1));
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
        SELECT r.*,tp.display_name trainer_name,tp.public_code trainer_code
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
        SELECT r.id,r.athlete_user_id,r.requested_at,u.first_name,u.last_name,ap.city,ap.state
        FROM athlete_trainer_relationships r
        JOIN users u ON u.id=r.athlete_user_id
        LEFT JOIN athlete_profiles ap ON ap.user_id=r.athlete_user_id
        WHERE r.trainer_user_id=? AND r.status='PENDING' AND u.status='ACTIVE'
        ORDER BY r.requested_at DESC
      `).bind(user.id).all();

      payload.activeAthletes = await env.DB.prepare(`
        SELECT
          r.id,r.athlete_user_id,u.first_name,u.last_name,ap.city,ap.state,ap.photo_url,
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
          ) plan_status
        FROM athlete_trainer_relationships r
        JOIN users u ON u.id=r.athlete_user_id
        LEFT JOIN athlete_profiles ap ON ap.user_id=r.athlete_user_id
        WHERE r.trainer_user_id=? AND r.status IN ('ACTIVE','TRANSITION') AND u.status='ACTIVE'
        ORDER BY u.first_name,u.last_name
      `).bind(user.id).all();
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
    const photoUrl = clean(body.photoUrl) || null;

    if (!firstName || !lastName) return error("Informe nome e sobrenome.", 422);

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

    if (newPassword.length < 10) return error("A nova senha deve ter pelo menos 10 caracteres.", 422);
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

  if (method === "PUT" && path === "/api/profile/athlete") {
    const user = await requireUser(env, request);
    requireRole(user, "ALUNO");
    const body = await readJson<any>(request);

    const athletePhotoUrl = clean(body.photoUrl) || null;

    await env.DB.batch([
      env.DB.prepare(`
        UPDATE athlete_profiles
        SET display_name=?,city=?,state=?,photo_url=?,bio=?,updated_at=CURRENT_TIMESTAMP
        WHERE user_id=?
      `).bind(
        clean(body.displayName) || `${user.firstName} ${user.lastName}`,
        clean(body.city) || null,
        clean(body.state) || null,
        athletePhotoUrl,
        clean(body.bio) || null,
        user.id
      ),
      env.DB.prepare(`
        UPDATE users SET photo_url=?,updated_at=CURRENT_TIMESTAMP WHERE id=?
      `).bind(athletePhotoUrl,user.id),
    ]);

    return json({ ok: true });
  }

  if (method === "PUT" && path === "/api/profile/trainer") {
    const user = await requireUser(env, request);
    requireRole(user, "PERSONAL_TRAINER");
    const body = await readJson<any>(request);

    const displayName = clean(body.displayName) || `${user.firstName} ${user.lastName}`;
    const city = clean(body.city) || null;
    const state = clean(body.state) || null;
    const photoUrl = clean(body.photoUrl) || null;

    await env.DB.batch([
      env.DB.prepare(`
        UPDATE trainer_profiles
        SET display_name=?,city=?,state=?,photo_url=?,bio=?,years_experience=?,
            service_mode=?,service_region=?,education_level=?,degree_course=?,
            degree_institution=?,degree_status=?,postgraduate=?,updated_at=CURRENT_TIMESTAMP
        WHERE user_id=?
      `).bind(
        displayName,
        city,
        state,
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
        SET display_name=?,city=?,state=?,photo_url=?,updated_at=CURRENT_TIMESTAMP
        WHERE user_id=?
      `).bind(displayName,city,state,photoUrl,user.id),
      env.DB.prepare(`
        UPDATE users SET photo_url=?,updated_at=CURRENT_TIMESTAMP WHERE id=?
      `).bind(photoUrl,user.id),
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

  // ASSESSMENTS -------------------------------------------------------------
  if (method === "POST" && path === "/api/assessments") {
    const user = await requireUser(env, request);
    const body = await readJson<any>(request);
    const athleteUserId = clean(body.athleteUserId) || user.id;

    if (!(await canProfessionallyWriteAthlete(env, user, athleteUserId))) {
      return error("A avaliação é uma atribuição do profissional responsável por este atleta.", 403);
    }

    const type = body.assessmentType === "REASSESSMENT" ? "REASSESSMENT" : "INITIAL";
    const athlete = await env.DB.prepare(`SELECT birth_date FROM users WHERE id=?`).bind(athleteUserId).first<any>();
    const assessmentDate = clean(body.assessmentDate) || localDateInTimeZone();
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

    const answers = {
      ...(body.answers || {}),
      compositionMethod,
      measuredBodyFatPct: Number(body.measuredBodyFatPct) || null,
      skinfolds: body.skinfolds || {},
    };

    const id = uuid();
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

    const assessments = await env.DB.prepare(`
      SELECT id,assessment_type,assessment_date,assessment_scope,source,
             weight_kg,body_fat_pct,estimated_body_fat_kg,
             estimated_fat_free_mass_kg,body_fat_goal_pct
      FROM assessments
      WHERE athlete_user_id=? AND record_status='ACTIVE'
      ORDER BY assessment_date,created_at
    `).bind(athleteUserId).all();

    const events = await env.DB.prepare(`
      SELECT event_type,title,description,event_date,entity_type,entity_id
      FROM timeline_events
      WHERE athlete_user_id=?
      ORDER BY event_date,created_at
    `).bind(athleteUserId).all();

    return json({ assessments: assessments.results, timeline: events.results });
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

  if (method === "POST" && path === "/api/plans/generate") {
    const user = await requireUser(env, request);
    const body = await readJson<any>(request);
    const athleteUserId = clean(body.athleteUserId) || user.id;

    if (!(await canProfessionallyWriteAthlete(env, user, athleteUserId))) {
      return error("A prescrição do treino é exclusiva do profissional responsável.", 403);
    }

    const durationWeeks = Math.max(4, Math.min(24, Number(body.durationWeeks) || 12));
    const assessment = await env.DB.prepare(`
      SELECT * FROM assessments
      WHERE athlete_user_id=? AND record_status='ACTIVE'
      ORDER BY assessment_date DESC,created_at DESC LIMIT 1
    `).bind(athleteUserId).first<any>();

    const routine = await getLatestRoutine(env, athleteUserId);
    if (!routine) return error("Cadastre sua rotina esportiva antes de gerar o plano.", 422);

    const context = {
      durationWeeks,
      objectiveText: clean(body.objectiveText),
      assessment: assessment ? {
        type: assessment.assessment_type,
        answers: parseJson(assessment.answers_json, {}),
        goals: parseJson(assessment.goals_json, []),
        weightKg: assessment.weight_kg,
        bodyFatPct: assessment.body_fat_pct,
        bodyFatGoalPct: assessment.body_fat_goal_pct,
        notes: assessment.notes,
      } : null,
      routine,
    };

    const runId = uuid();
    await env.DB.prepare(`
      INSERT INTO plan_generation_runs
      (id,athlete_user_id,requested_by_user_id,provider,model,input_snapshot_json,status)
      VALUES (?,?,?,?,?,?,'STARTED')
    `).bind(
      runId,
      athleteUserId,
      user.id,
      env.AI_PROVIDER,
      env.AI_PROVIDER === "openai" ? env.OPENAI_MODEL : env.ANTHROPIC_MODEL,
      JSON.stringify(context)
    ).run();

    try {
      const planPayload = await generateTrainingPlan(env, context);

      const existingPlan = await env.DB.prepare(`
        SELECT id FROM training_plans
        WHERE athlete_user_id=? AND status IN ('DRAFT','ACTIVE')
        ORDER BY created_at DESC LIMIT 1
      `).bind(athleteUserId).first<any>();

      const planId = existingPlan?.id || uuid();

      if (!existingPlan) {
        const activeRel = await env.DB.prepare(`
          SELECT trainer_user_id FROM athlete_trainer_relationships
          WHERE athlete_user_id=? AND status IN ('ACTIVE','TRANSITION')
          ORDER BY created_at DESC LIMIT 1
        `).bind(athleteUserId).first<any>();

        await env.DB.prepare(`
          INSERT INTO training_plans
          (id,athlete_user_id,trainer_user_id,title,status,duration_weeks,start_date)
          VALUES (?,?,?,?, 'DRAFT', ?,?)
        `).bind(
          planId,
          athleteUserId,
          activeRel?.trainer_user_id || null,
          clean(body.title) || "Meu plano de treino",
          durationWeeks,
          sundayOf(localDateInTimeZone())
        ).run();
      }

      const maxVersion = await env.DB.prepare(`
        SELECT MAX(version_number) v FROM training_plan_versions WHERE plan_id=?
      `).bind(planId).first<any>();

      const version = Number(maxVersion?.v || 0) + 1;
      const versionId = uuid();
      const source = "TRAINER_AI";
      const versionStatus = "DRAFT_AI";

      await env.DB.batch([
        env.DB.prepare(`
          INSERT INTO training_plan_versions
          (id,plan_id,version_number,source,status,generated_by_user_id,generation_run_id,content_json)
          VALUES (?,?,?,?,?,?,?,?)
        `).bind(
          versionId, planId, version, source, versionStatus,
          user.id, runId, JSON.stringify(planPayload)
        ),
        env.DB.prepare(`
          UPDATE training_plans
          SET current_version_id=?,duration_weeks=?,updated_at=CURRENT_TIMESTAMP
          WHERE id=?
        `).bind(versionId, durationWeeks, planId),
        env.DB.prepare(`
          UPDATE plan_generation_runs
          SET output_snapshot_json=?,status='COMPLETED',completed_at=CURRENT_TIMESTAMP
          WHERE id=?
        `).bind(JSON.stringify(planPayload), runId),
      ]);

      await addTimeline(
        env, athleteUserId, "PLAN_GENERATED",
        "Novo rascunho de treino",
        `Versão ${version} gerada por IA.`,
        "TrainingPlanVersion", versionId,
        { provider: env.AI_PROVIDER }
      );

      return json({
        planId,
        versionId,
        versionNumber: version,
        status: versionStatus,
        plan: planPayload,
      }, 201);
    } catch (err) {
      await env.DB.prepare(`
        UPDATE plan_generation_runs
        SET status='FAILED',error_message=?,completed_at=CURRENT_TIMESTAMP
        WHERE id=?
      `).bind(String((err as Error).message || err).slice(0, 2000), runId).run();
      throw err;
    }
  }

  if (method === "GET" && path === "/api/plans/latest") {
    const user = await requireUser(env, request);
    const athleteUserId = url.searchParams.get("athleteUserId") || user.id;
    if (!(await canReadAthlete(env, user, athleteUserId))) return error("Sem permissão.", 403);

    const plan = await env.DB.prepare(`
      SELECT p.*,v.version_number,v.status version_status,v.source,
             v.content_json,v.created_at version_created_at
      FROM training_plans p
      LEFT JOIN training_plan_versions v ON v.id=p.current_version_id
      WHERE p.athlete_user_id=?
      ORDER BY p.created_at DESC LIMIT 1
    `).bind(athleteUserId).first<any>();

    if (!plan) return json({ plan: null });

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
      WHERE plan_id=?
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
      return error("Somente o próprio atleta pode personalizar a execução desta sessão.", 403);
    }
    if (!plan.current_version_id) return error("Plano sem versão atual.", 422);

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
    if (!plan.current_version_id) return error("Plano sem versão atual.", 422);

    const body = await readJson<any>(request).catch(() => ({}));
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

    await env.DB.batch([
      env.DB.prepare(`
        UPDATE users
        SET status='DELETED',
            deleted_at=CURRENT_TIMESTAMP,
            email='deleted+'||id||'@invalid.local',
            updated_at=CURRENT_TIMESTAMP
        WHERE id=?
      `).bind(user.id),
      env.DB.prepare(`DELETE FROM sessions WHERE user_id=?`).bind(user.id),
      env.DB.prepare(`
        UPDATE athlete_trainer_relationships
        SET status='ENDED',
            ended_at=CURRENT_TIMESTAMP,
            end_reason=CASE
              WHEN trainer_user_id=? THEN 'TRAINER_ACCOUNT_CLOSED'
              ELSE 'ACCOUNT_CLOSED'
            END,
            updated_at=CURRENT_TIMESTAMP
        WHERE (athlete_user_id=? OR trainer_user_id=?)
          AND status IN ('PENDING','ACTIVE','TRANSITION')
      `).bind(user.id,user.id,user.id),
      env.DB.prepare(`
        UPDATE trainer_profiles
        SET profile_status='INACTIVE',effective_end_date=COALESCE(effective_end_date,DATE('now')),updated_at=CURRENT_TIMESTAMP
        WHERE user_id=?
      `).bind(user.id),
    ]);

    await addAudit(env, user.id, "ACCOUNT_DELETED", "User", user.id);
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
    if (request.method === "OPTIONS") return new Response(null, { status: 204 });

    try {
      return await route(request, env);
    } catch (err) {
      console.error(err);
      return error((err as Error).message || "Erro inesperado.", statusFrom(err));
    }
  },
};
