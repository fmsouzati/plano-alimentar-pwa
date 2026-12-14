// Teste de segurança (iteração 45). Uso:
//   node scripts/security-check.mjs https://athlete-platform-v2-staging.matos-felipe-a78.workers.dev
// Iteração 46: também confere aceite dos Termos, autorização de dados de saúde, baixar dados e exclusão definitiva.
// Cria 2 alunos e 1 Personal de teste (e-mails @example.com), confere que ninguém lê dado de outro,
// confere proteções (origem, senha fraca, bloqueio de login, cabeçalhos) e exclui as contas no final.
// Cada execução usa 5 cadastros; o limite é 10 cadastros por hora por rede.

const BASE = (process.argv[2] || "http://localhost:5173").replace(/\/$/, "");
const stamp = Date.now().toString(36);
const PASSWORD = `Teste${stamp}x2026`;
let passed = 0;
let failed = 0;

function check(name, ok, detail = "") {
  if (ok) { passed++; console.log(`  OK   ${name}`); }
  else { failed++; console.log(`  FALHOU ${name}${detail ? ` -> ${detail}` : ""}`); }
}

async function call(path, { method = "GET", body, cookie, origin = BASE, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h["content-type"] = "application/json";
  if (cookie) h.cookie = cookie;
  if (origin && method !== "GET") h.origin = origin;
  const res = await fetch(BASE + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
  const setCookie = res.headers.get("set-cookie") || "";
  const match = /athlete_session=([^;]+)/.exec(setCookie);
  let data = null;
  try { data = await res.json(); } catch { /* sem corpo */ }
  return { status: res.status, data, headers: res.headers, cookie: match && match[1] ? `athlete_session=${match[1]}` : null };
}

async function register(label, role) {
  const email = `seg-${label}-${stamp}@example.com`;
  const r = await call("/api/auth/register", { method: "POST", body: { firstName: "Teste", lastName: `Seg ${label}`, email, password: PASSWORD, role, acceptLegal: true } });
  if (r.status !== 201) throw new Error(`Cadastro ${label} falhou (${r.status}): ${r.data?.error || ""}`);
  return { email, cookie: r.cookie, id: r.data.user.id };
}

console.log(`\nTeste de segurança em ${BASE}\n`);
const accounts = [];
try {
  console.log("1) Cabeçalhos de proteção");
  const health = await call("/api/health");
  check("API responde", health.status === 200, String(health.status));
  check("API com nosniff", health.headers.get("x-content-type-options") === "nosniff");
  check("API sem cache", (health.headers.get("cache-control") || "").includes("no-store"));
  const page = await fetch(BASE + "/login");
  check("Tela com Content-Security-Policy", !!page.headers.get("content-security-policy"));
  check("Tela proibida dentro de outro site (frame)", page.headers.get("x-frame-options") === "DENY");
  if (BASE.startsWith("https://")) {
    check("Tela com HSTS (só HTTPS)", !!page.headers.get("strict-transport-security"));
    const insecure = await fetch(BASE.replace("https://", "http://") + "/api/health", { redirect: "manual" });
    check("HTTP redireciona para HTTPS", [301, 302, 307, 308].includes(insecure.status), String(insecure.status));
  }

  console.log("\n2) Cadastro e senha");
  const weak = await call("/api/auth/register", { method: "POST", body: { firstName: "Teste", lastName: "Fraca", email: `seg-fraca-${stamp}@example.com`, password: "12345678", role: "ALUNO", acceptLegal: true } });
  check("Senha fraca é recusada", weak.status === 422, `${weak.status} ${weak.data?.error || ""}`);

  const noTerms = await call("/api/auth/register", { method: "POST", body: { firstName: "Teste", lastName: "Sem aceite", email: `seg-semaceite-${stamp}@example.com`, password: PASSWORD, role: "ALUNO" } });
  check("Cadastro sem aceitar os Termos é recusado", noTerms.status === 422, `${noTerms.status} ${noTerms.data?.error || ""}`);

  const a = await register("aluno-a", "ALUNO"); accounts.push(a);
  const b = await register("aluno-b", "ALUNO"); accounts.push(b);
  const p = await register("personal", "PERSONAL_TRAINER"); accounts.push(p);
  check("Contas de teste criadas", !!(a.cookie && b.cookie && p.cookie));

  console.log("\n3) Sem login não entra");
  const anon = await call("/api/dashboard");
  check("Painel sem login = 401", anon.status === 401, String(anon.status));
  const anonAssess = await call(`/api/assessments?athleteUserId=${a.id}`);
  check("Avaliação sem login = 401", anonAssess.status === 401, String(anonAssess.status));

  console.log("\n4) Aluno A não lê nada do aluno B");
  for (const path of ["/api/assessments", "/api/evolution", "/api/routines/latest", "/api/routines/history", "/api/plans/latest", "/api/timeline"]) {
    const r = await call(`${path}?athleteUserId=${b.id}`, { cookie: a.cookie });
    check(`A -> ${path} de B bloqueado`, r.status === 403, String(r.status));
  }
  const writeOther = await call("/api/assessments", { method: "POST", cookie: a.cookie, body: { athleteUserId: b.id } });
  check("A não grava avaliação em B", [403, 422].includes(writeOther.status) && writeOther.status !== 201, String(writeOther.status));
  const chat = await call(`/api/messages/${crypto.randomUUID()}`, { cookie: a.cookie });
  check("A não abre conversa de outros", chat.status === 404, String(chat.status));
  const ev = await call(`/api/events/${crypto.randomUUID()}`, { cookie: a.cookie });
  check("A não abre evento de outros", ev.status === 404, String(ev.status));

  console.log("\n5) Personal sem vínculo não lê aluno");
  for (const path of ["/api/assessments", "/api/plans/latest", "/api/timeline"]) {
    const r = await call(`${path}?athleteUserId=${a.id}`, { cookie: p.cookie });
    check(`Personal -> ${path} do aluno A bloqueado`, r.status === 403, String(r.status));
  }
  const intake = await call("/api/intake", { method: "POST", cookie: p.cookie, body: { athleteUserId: a.id, kind: "ASSESSMENT" } });
  check("Personal sem vínculo não pede avaliação", intake.status === 403, String(intake.status));

  console.log("\n6) Área do administrador");
  const adminUsers = await call("/api/admin/users", { cookie: a.cookie });
  check("Aluno não vê lista de usuários", adminUsers.status === 403, String(adminUsers.status));
  const adminResets = await call("/api/admin/password-resets", { cookie: p.cookie });
  check("Personal não vê recuperações de senha", adminResets.status === 403, String(adminResets.status));

  console.log("\n7) Pedido vindo de outro site (CSRF)");
  const csrf = await call("/api/profile/account", { method: "PUT", cookie: a.cookie, origin: "https://site-malicioso.example", body: { firstName: "X", lastName: "Y" } });
  check("Origem de outro site = 403", csrf.status === 403, String(csrf.status));
  const csrf2 = await call("/api/profile/account", { method: "PUT", cookie: a.cookie, headers: { "sec-fetch-site": "cross-site" }, body: { firstName: "X", lastName: "Y" } });
  check("Navegador avisando cross-site = 403", csrf2.status === 403, String(csrf2.status));

  console.log("\n8) Foto com endereço perigoso");
  const photo = await call("/api/profile/account", { method: "PUT", cookie: a.cookie, body: { firstName: "Teste", lastName: "Seg", photoUrl: "javascript:alert(1)" } });
  check("Foto javascript: recusada", photo.status === 422, String(photo.status));

  console.log("\n9) Bloqueio após senhas erradas");
  let last = 0;
  for (let i = 0; i < 6; i++) {
    const r = await call("/api/auth/login", { method: "POST", body: { email: b.email, password: "senha-errada-123" } });
    last = r.status;
  }
  check("6ª tentativa errada bloqueada (429)", last === 429, String(last));
  const right = await call("/api/auth/login", { method: "POST", body: { email: b.email, password: PASSWORD } });
  check("Senha certa também espera o bloqueio acabar", right.status === 429, String(right.status));

  console.log("\n10) Privacidade (LGPD)");
  const me = await call("/api/auth/me", { cookie: a.cookie });
  check("Termos aceitos no cadastro", me.data?.user?.legalPending === false, JSON.stringify(me.data?.user?.legalPending));
  const priv = await call("/api/privacy", { cookie: a.cookie });
  check("Sem autorização de saúde no início", priv.status === 200 && priv.data?.consents?.HEALTH_DATA === null, String(priv.status));
  const selfAssess = await call("/api/assessments", { method: "POST", cookie: a.cookie, body: { athleteUserId: a.id } });
  check("Avaliação bloqueada sem autorização de saúde", [403, 409].includes(selfAssess.status), String(selfAssess.status));
  const okHealth = await call("/api/privacy/consents", { method: "POST", cookie: a.cookie, body: { type: "HEALTH_DATA", accepted: true } });
  check("Autorizar dados de saúde", okHealth.status === 200 && !!okHealth.data?.consents?.HEALTH_DATA, String(okHealth.status));
  const revoke = await call("/api/privacy/consents", { method: "POST", cookie: a.cookie, body: { type: "HEALTH_DATA", accepted: false } });
  check("Retirar autorização", revoke.status === 200 && revoke.data?.consents?.HEALTH_DATA === null, String(revoke.status));
  const exp = await call("/api/account/export", { cookie: a.cookie });
  check("Baixar meus dados", exp.status === 200 && exp.data?.account?.email === a.email && !("password_hash" in (exp.data?.account || {})), String(exp.status));
  const expOther = await call(`/api/account/export?userId=${b.id}`, { cookie: a.cookie });
  check("Baixar dados traz só os meus", expOther.data?.account?.id === a.id, String(expOther.data?.account?.id));

  console.log("\n11) Sair de todos os aparelhos");
  const second = await call("/api/auth/login", { method: "POST", body: { email: a.email, password: PASSWORD } });
  const all = await call("/api/auth/logout-all", { method: "POST", cookie: second.cookie });
  check("Sair de todos responde OK", all.status === 200, String(all.status));
  const oldSession = await call("/api/dashboard", { cookie: a.cookie });
  check("Sessão antiga encerrada", oldSession.status === 401, String(oldSession.status));
  const again = await call("/api/auth/login", { method: "POST", body: { email: a.email, password: PASSWORD } });
  if (again.cookie) a.cookie = again.cookie;
} catch (err) {
  failed++;
  console.log(`\nERRO: ${err.message}`);
} finally {
  console.log("\nLimpando contas de teste…");
  for (const acc of accounts) {
    const r = await call("/api/account/delete", { method: "POST", cookie: acc.cookie, body: { password: PASSWORD } });
    console.log(`  ${acc.email}: ${r.status === 200 ? "excluída" : `não excluída (${r.status})`}`);
  }
  if (accounts[0]) {
    const gone = await call("/api/auth/login", { method: "POST", body: { email: accounts[0].email, password: PASSWORD } });
    check("Conta excluída não entra mais", gone.status === 401 || gone.status === 429, String(gone.status));
  }
  console.log(`\nResultado: ${passed} OK, ${failed} com problema.\n`);
  process.exit(failed ? 1 : 0);
}
