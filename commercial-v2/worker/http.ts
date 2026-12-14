export function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

export function error(message: string, status = 400, details?: unknown, headers: HeadersInit = {}) {
  return json({ error: message, details }, status, headers);
}

// Maior envio legítimo: conteúdo do plano (até ~900 KB) e foto (até ~350 KB).
const MAX_JSON_BYTES = 1_500_000;

export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T> {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) throw Object.assign(new Error("Content-Type deve ser application/json."), { status: 415 });
  const size = Number(request.headers.get("content-length") || "0");
  if (size > MAX_JSON_BYTES) throw Object.assign(new Error("Conteúdo grande demais."), { status: 413 });
  const text = await request.text();
  if (text.length > MAX_JSON_BYTES) throw Object.assign(new Error("Conteúdo grande demais."), { status: 413 });
  try {
    return JSON.parse(text) as T;
  } catch {
    throw Object.assign(new Error("Dados enviados em formato inválido."), { status: 400 });
  }
}

export function assertSameOrigin(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  const origin = request.headers.get("origin");
  if (!origin) return;
  const req = new URL(request.url);
  const src = new URL(origin);
  if (req.host !== src.host) throw Object.assign(new Error("Origem não permitida."), { status: 403 });
}

export function parseCookie(request: Request, name: string) {
  const cookie = request.headers.get("cookie") || "";
  for (const part of cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function sessionCookie(request: Request, token: string, maxAge: number) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `athlete_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookie(request: Request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `athlete_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
