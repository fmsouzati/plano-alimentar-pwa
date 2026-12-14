import type { Env } from "./types";

// Segurança técnica (iteração 45).
// Limite de tentativas guardado no D1: cada "balde" conta acessos dentro de uma janela fixa.
// Não usa serviço externo e funciona igual em staging e produção.

export class HttpError extends Error {
  status: number;
  headers: Record<string, string>;
  constructor(message: string, status: number, headers: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

export function clientIp(request: Request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

type Limit = { bucket: string; limit: number; windowSeconds: number };

async function hit(env: Env, bucket: string, windowSeconds: number, amount = 1) {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSeconds);
  const row = await env.DB.prepare(`
    INSERT INTO rate_limits (bucket,window_start,hits) VALUES (?,?,?)
    ON CONFLICT(bucket,window_start) DO UPDATE SET hits=hits+excluded.hits
    RETURNING hits
  `).bind(bucket, windowStart, amount).first<{ hits: number }>();
  return { hits: Number(row?.hits || 0), retryAfter: windowStart + windowSeconds - now };
}

async function peek(env: Env, bucket: string, windowSeconds: number) {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % windowSeconds);
  const row = await env.DB.prepare(`SELECT hits FROM rate_limits WHERE bucket=? AND window_start=?`)
    .bind(bucket, windowStart).first<{ hits: number }>();
  return { hits: Number(row?.hits || 0), retryAfter: windowStart + windowSeconds - now };
}

function minutesText(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return minutes === 1 ? "1 minuto" : `${minutes} minutos`;
}

/** Conta um acesso e bloqueia com 429 quando passa do limite. */
export async function enforceRateLimit(env: Env, limit: Limit, message?: string) {
  const { hits, retryAfter } = await hit(env, limit.bucket, limit.windowSeconds);
  if (hits > limit.limit) {
    throw new HttpError(
      message || `Muitas tentativas em pouco tempo. Aguarde ${minutesText(retryAfter)} e tente de novo.`,
      429,
      { "retry-after": String(Math.max(1, retryAfter)) }
    );
  }
}

/** Bloqueio progressivo de login: só falhas contam; o acerto não apaga o histórico da janela. */
export const LOGIN_FAILURE_LIMIT = 5;
export const LOGIN_FAILURE_WINDOW_SECONDS = 15 * 60;

export async function assertLoginNotLocked(env: Env, email: string) {
  const { hits, retryAfter } = await peek(env, `login-fail:${email}`, LOGIN_FAILURE_WINDOW_SECONDS);
  if (hits >= LOGIN_FAILURE_LIMIT) {
    throw new HttpError(
      `Muitas tentativas com senha errada. Por segurança, aguarde ${minutesText(retryAfter)} ou use "Esqueci minha senha".`,
      429,
      { "retry-after": String(Math.max(1, retryAfter)) }
    );
  }
}

export async function registerLoginFailure(env: Env, email: string) {
  await hit(env, `login-fail:${email}`, LOGIN_FAILURE_WINDOW_SECONDS);
}

/** Limpeza ocasional das janelas antigas (cerca de 1 a cada 50 requisições). */
export async function maybeCleanupRateLimits(env: Env) {
  if (Math.random() > 0.02) return;
  const cutoff = Math.floor(Date.now() / 1000) - 2 * 86400;
  await env.DB.prepare(`DELETE FROM rate_limits WHERE window_start < ?`).bind(cutoff).run();
  // Registros de login guardados por 6 meses (Marco Civil da Internet) e depois apagados.
  await env.DB.prepare(`DELETE FROM audit_logs WHERE action IN ('LOGIN_SUCCEEDED','LOGIN_FAILED') AND created_at < datetime('now','-180 days')`).run();
}

/** Regra única de senha: 10+ caracteres, com letra e número. */
export function passwordProblem(password: string) {
  if (password.length < 10) return "A senha precisa ter pelo menos 10 caracteres.";
  if (password.length > 200) return "A senha pode ter até 200 caracteres.";
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) return "A senha precisa ter letras e números.";
  return null;
}

/** Foto de perfil: só imagem enviada pelo app (data URL) ou endereço https. Nada de javascript:, http: etc. */
export function safePhotoUrl(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false };
  const text = value.trim();
  if (!text) return { ok: true, value: null };
  if (text.length <= 350000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(text)) return { ok: true, value: text };
  if (text.length <= 2000 && /^https:\/\/[^\s"'<>]+$/i.test(text)) return { ok: true, value: text };
  return { ok: false };
}

/**
 * Proteção contra CSRF (pedido forjado por outro site).
 * Mutação só passa se o navegador disser que veio do próprio app.
 * Clientes sem navegador (sem Origin e sem Sec-Fetch-Site) não carregam cookie de outra pessoa e seguem.
 */
export function assertSameOriginStrict(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && !["same-origin", "none"].includes(fetchSite)) {
    throw new HttpError("Origem não permitida.", 403);
  }
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") {
    if (origin === "null") throw new HttpError("Origem não permitida.", 403);
    return;
  }
  let src: URL;
  try { src = new URL(origin); } catch { throw new HttpError("Origem não permitida.", 403); }
  if (src.host !== new URL(request.url).host) throw new HttpError("Origem não permitida.", 403);
}

/** Cabeçalhos de proteção para respostas da API. Os arquivos do app usam public/_headers. */
export const API_SECURITY_HEADERS: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000",
  "cross-origin-resource-policy": "same-origin",
};

export function withSecurityHeaders(response: Response) {
  const out = new Response(response.body, response);
  for (const [key, value] of Object.entries(API_SECURITY_HEADERS)) {
    if (!out.headers.has(key)) out.headers.set(key, value);
  }
  return out;
}

/** Limites por rota. Valores pensados para uso normal não perceber nada. */
export const LIMITS = {
  loginPerIp: (ip: string): Limit => ({ bucket: `login-ip:${ip}`, limit: 30, windowSeconds: 15 * 60 }),
  registerPerIp: (ip: string): Limit => ({ bucket: `register-ip:${ip}`, limit: 10, windowSeconds: 60 * 60 }),
  resetRequestPerIp: (ip: string): Limit => ({ bucket: `reset-req-ip:${ip}`, limit: 5, windowSeconds: 60 * 60 }),
  resetRequestPerEmail: (email: string): Limit => ({ bucket: `reset-req-mail:${email}`, limit: 3, windowSeconds: 60 * 60 }),
  resetConfirmPerIp: (ip: string): Limit => ({ bucket: `reset-confirm-ip:${ip}`, limit: 10, windowSeconds: 15 * 60 }),
  passwordCheckPerUser: (userId: string): Limit => ({ bucket: `pwd-check:${userId}`, limit: 5, windowSeconds: 15 * 60 }),
  writesPerIp: (ip: string): Limit => ({ bucket: `writes-ip:${ip}`, limit: 240, windowSeconds: 60 }),
  aiPerUser: (userId: string): Limit => ({ bucket: `ai:${userId}`, limit: 20, windowSeconds: 60 * 60 }),
  bootstrapPerIp: (ip: string): Limit => ({ bucket: `bootstrap-ip:${ip}`, limit: 5, windowSeconds: 60 * 60 }),
};

/** Comparação em tempo constante (não revela quantos caracteres do segredo acertou). */
export function timingSafeEqualText(a: string, b: string) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
