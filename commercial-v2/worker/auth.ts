import type { Env, Role, SessionUser } from "./types";
import { parseCookie, sessionCookie, clearSessionCookie } from "./http";

const encoder = new TextEncoder();

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomToken(size = 32) {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return bytesToBase64Url(new Uint8Array(digest));
}

const PASSWORD_PBKDF2_ITERATIONS = 100000;
const LEGACY_PASSWORD_PBKDF2_ITERATIONS = 210000;

async function derivePasswordHash(password: string, salt: string, iterations: number) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations, hash: "SHA-256" },
    key,
    256
  );
  return bytesToBase64Url(new Uint8Array(derived));
}

export async function hashPassword(password: string, salt = randomToken(16)) {
  const hash = await derivePasswordHash(password, salt, PASSWORD_PBKDF2_ITERATIONS);
  return { salt, hash };
}

export async function verifyPassword(password: string, salt: string, expectedHash: string) {
  const currentHash = await derivePasswordHash(
    password,
    salt,
    PASSWORD_PBKDF2_ITERATIONS
  );
  if (currentHash === expectedHash) return true;

  // Compatibilidade com contas locais criadas antes do hotfix.
  // Alguns runtimes aceitam 210.000 iterações; o Cloudflare Workers atual
  // deste staging limita PBKDF2 a 100.000. Se o runtime rejeitar o legado,
  // tratamos como senha não correspondente sem derrubar o login.
  try {
    const legacyHash = await derivePasswordHash(
      password,
      salt,
      LEGACY_PASSWORD_PBKDF2_ITERATIONS
    );
    return legacyHash === expectedHash;
  } catch {
    return false;
  }
}

export async function createSession(env: Env, request: Request, userId: string) {
  const token = randomToken();
  const tokenHash = await sha256(token);
  const ttlDays = Number(env.SESSION_TTL_DAYS || "30");
  const maxAge = Math.max(1, ttlDays) * 86400;
  const expiresAt = new Date(Date.now() + maxAge * 1000).toISOString();

  await env.DB.prepare(
    `INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,?)`
  ).bind(crypto.randomUUID(), userId, tokenHash, expiresAt).run();

  return sessionCookie(request, token, maxAge);
}

export async function destroySession(env: Env, request: Request) {
  const token = parseCookie(request, "athlete_session");
  if (token) {
    const tokenHash = await sha256(token);
    await env.DB.prepare(`DELETE FROM sessions WHERE token_hash=?`).bind(tokenHash).run();
  }
  return clearSessionCookie(request);
}

export async function currentUser(env: Env, request: Request): Promise<SessionUser | null> {
  const token = parseCookie(request, "athlete_session");
  if (!token) return null;
  const tokenHash = await sha256(token);

  const row = await env.DB.prepare(`
    SELECT u.id,u.email,u.first_name,u.last_name,s.expires_at,
           COALESCE(NULLIF(u.photo_url,''),NULLIF(tp.photo_url,''),NULLIF(ap.photo_url,'')) AS photo_url
    FROM sessions s
    JOIN users u ON u.id=s.user_id
    LEFT JOIN athlete_profiles ap ON ap.user_id=u.id
    LEFT JOIN trainer_profiles tp ON tp.user_id=u.id
    WHERE s.token_hash=? AND u.status='ACTIVE'
  `).bind(tokenHash).first<any>();

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await env.DB.prepare(`DELETE FROM sessions WHERE token_hash=?`).bind(tokenHash).run();
    return null;
  }

  await env.DB.prepare(`UPDATE sessions SET last_seen_at=CURRENT_TIMESTAMP WHERE token_hash=?`).bind(tokenHash).run();
  const rolesResult = await env.DB.prepare(`SELECT role FROM user_roles WHERE user_id=? ORDER BY role`).bind(row.id).all<{ role: Role }>();

  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    roles: rolesResult.results.map((r) => r.role),
    photoUrl: row.photo_url || null,
  };
}

export async function requireUser(env: Env, request: Request) {
  const user = await currentUser(env, request);
  if (!user) throw Object.assign(new Error("Sessão inválida ou expirada."), { status: 401 });
  return user;
}

export function requireRole(user: SessionUser, ...roles: Role[]) {
  if (!roles.some((role) => user.roles.includes(role))) {
    throw Object.assign(new Error("Você não tem permissão para esta ação."), { status: 403 });
  }
}
