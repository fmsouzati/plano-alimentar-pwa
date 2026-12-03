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

export async function hashPassword(password: string, salt = randomToken(16)) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations: 210000, hash: "SHA-256" },
    key,
    256
  );
  return { salt, hash: bytesToBase64Url(new Uint8Array(derived)) };
}

export async function verifyPassword(password: string, salt: string, expectedHash: string) {
  const { hash } = await hashPassword(password, salt);
  return hash === expectedHash;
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
           COALESCE(tp.photo_url,ap.photo_url,u.photo_url) AS photo_url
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
