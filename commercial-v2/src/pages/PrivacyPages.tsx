import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Button, Card } from "../components";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";
import { useAuth } from "../lib/auth";
import { HEALTH_CONSENT_TEXT, HEALTH_NOTICE, LEGAL_VERSIONS, PrivacyPolicy, TermsOfUse } from "../lib/legal";

// Iteração 46: telas de privacidade (LGPD).

type Consent = { version: string; acceptedAt: string; current: boolean } | null;
type PrivacyState = { versions: typeof LEGAL_VERSIONS; consents: Record<"TERMS" | "PRIVACY" | "HEALTH_DATA", Consent> };

/** Página pública: /privacidade ou /termos (abre com ou sem login). */
export function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const back = () => (window.history.length > 1 ? window.history.back() : navigate("/login"));
  return <div className="legal-page">
    <div className="legal-top">
      <button type="button" className="auth-back-button" onClick={back}>‹ Voltar</button>
      <button type="button" className="auth-link compact" onClick={() => navigate(kind === "privacy" ? "/termos" : "/privacidade")}>
        {kind === "privacy" ? "Ver Termos de Uso" : "Ver Política de Privacidade"}
      </button>
    </div>
    <Card className="legal-card">{kind === "privacy" ? <PrivacyPolicy/> : <TermsOfUse/>}</Card>
  </div>;
}

export function LegalLinks() {
  return <span className="legal-links">
    <a href="/termos" onClick={e => { e.preventDefault(); navigate("/termos"); }}>Termos de Uso</a>
    {" · "}
    <a href="/privacidade" onClick={e => { e.preventDefault(); navigate("/privacidade"); }}>Política de Privacidade</a>
  </span>;
}

/** Quem já tinha conta aceita a versão atual dos Termos e da Política antes de continuar. */
export function LegalGatePage() {
  const { refresh, logout } = useAuth();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function accept() {
    if (!checked) { setMessage("Marque a caixa para continuar."); return; }
    setBusy(true); setMessage("");
    try { await post("/api/privacy/consents", { types: ["TERMS", "PRIVACY"], accepted: true }); await refresh(); }
    catch (err) { setMessage((err as Error).message); setBusy(false); }
  }
  return <div className="legal-page">
    <Card className="legal-card legal-gate">
      <div className="eyebrow">ATUALIZAÇÃO</div>
      <h1>Termos de Uso e Privacidade</h1>
      <p className="muted">Atualizamos os Termos de Uso e a Política de Privacidade do Duke Personal. Leia e aceite para continuar usando o app.</p>
      <p className="health-notice">{HEALTH_NOTICE}</p>
      <label className="consent-check">
        <input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)}/>
        <span>Li e aceito os <LegalLinks/>.</span>
      </label>
      {message && <div className="error-box">{message}</div>}
      <Button type="button" disabled={busy} onClick={() => void accept()}>{busy ? "Salvando…" : "Aceitar e continuar"}</Button>
      <Button type="button" variant="secondary" disabled={busy} onClick={async () => { await logout(); navigate("/login"); }}>Agora não (sair)</Button>
    </Card>
  </div>;
}

function usePrivacyState() {
  const [state, setState] = useState<PrivacyState | null>(null);
  const reload = () => get<PrivacyState>("/api/privacy").then(setState).catch(() => setState(null));
  useEffect(() => { void reload(); }, []);
  return { state, setState, reload };
}

/** Pedido de autorização dos dados de saúde. Mostra os filhos só depois de autorizado. */
export function HealthConsentGate({ children, compact = false, skip = false }: { children?: ReactNode; compact?: boolean; skip?: boolean }) {
  if (skip) return <>{children}</>;
  return <HealthConsentGateInner compact={compact}>{children}</HealthConsentGateInner>;
}

function HealthConsentGateInner({ children, compact }: { children?: ReactNode; compact: boolean }) {
  const { state, setState } = usePrivacyState();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  if (!state) return compact ? null : <div className="skeleton tall"/>;
  if (state.consents.HEALTH_DATA) return <>{children}</>;
  async function authorize() {
    setBusy(true); setMessage("");
    try { const r = await post<PrivacyState>("/api/privacy/consents", { type: "HEALTH_DATA", accepted: true }); setState({ ...state!, consents: r.consents }); }
    catch (err) { setMessage((err as Error).message); }
    finally { setBusy(false); }
  }
  return <Card className="health-consent-card">
    <div className="eyebrow">🔒 SEUS DADOS DE SAÚDE</div>
    <h2>{compact ? "Autorize o uso dos seus dados de saúde" : "Antes da avaliação, sua autorização"}</h2>
    <p>{HEALTH_CONSENT_TEXT}</p>
    <p className="muted small">{HEALTH_NOTICE}</p>
    {message && <div className="error-box">{message}</div>}
    <Button type="button" disabled={busy} onClick={() => void authorize()}>{busy ? "Salvando…" : "Autorizo"}</Button>
    <small className="muted">Leia a <a href="/privacidade" onClick={e => { e.preventDefault(); navigate("/privacidade"); }}>Política de Privacidade</a>.</small>
  </Card>;
}

/** Aviso para o Personal quando o aluno ainda não autorizou os dados de saúde. */
export function HealthConsentMissingNotice() {
  return <Card className="health-consent-card missing">
    <div className="eyebrow">🔒 DADOS DE SAÚDE</div>
    <h2>O aluno ainda não autorizou</h2>
    <p className="muted">Pela LGPD, a avaliação (anamnese, dores, medidas) só aparece para você depois que o aluno autoriza no app dele. Peça para ele abrir <strong>Perfil &gt; Privacidade &gt; Autorizar</strong>, ou abrir a avaliação que você pediu.</p>
  </Card>;
}

/** Cartão "Privacidade" no Perfil: documentos, autorização de saúde, baixar dados. */
export function PrivacyCard({ isAthlete }: { isAthlete: boolean }) {
  const { state, setState } = usePrivacyState();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const health = state?.consents.HEALTH_DATA || null;

  async function toggleHealth(accepted: boolean) {
    if (!accepted && !window.confirm("Retirar a autorização? Seu Personal deixa de ver sua avaliação e você não consegue enviar uma nova até autorizar de novo.")) return;
    setBusy(true); setMessage("");
    try { const r = await post<PrivacyState>("/api/privacy/consents", { type: "HEALTH_DATA", accepted }); if (state) setState({ ...state, consents: r.consents }); setMessage(accepted ? "Autorização registrada." : "Autorização retirada."); }
    catch (err) { setMessage((err as Error).message); }
    finally { setBusy(false); }
  }

  async function download() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/account/export", { credentials: "same-origin" });
      if (!response.ok) { const data = await response.json().catch(() => null); throw new Error(data?.error || "Não foi possível gerar o arquivo."); }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `duke-personal-meus-dados-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMessage("Arquivo com seus dados baixado.");
    } catch (err) { setMessage((err as Error).message); }
    finally { setBusy(false); }
  }

  const when = (value?: string) => value ? new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`).toLocaleDateString("pt-BR") : "";

  return <Card className="account-action-card privacy-card">
    <div className="eyebrow">PRIVACIDADE</div>
    <p className="muted small">Termos e Política aceitos {state?.consents.TERMS ? `em ${when(state.consents.TERMS.acceptedAt)}` : ""}. <LegalLinks/></p>
    {isAthlete && <div className="privacy-health">
      <strong>Dados de saúde da avaliação</strong>
      <small className="muted">{health ? `Autorizado em ${when(health.acceptedAt)}. Seu Personal pode ver sua avaliação.` : "Não autorizado. Seu Personal não vê sua avaliação."}</small>
      {state && (health
        ? <Button type="button" variant="secondary" disabled={busy} onClick={() => void toggleHealth(false)}>Retirar autorização</Button>
        : <Button type="button" variant="secondary" disabled={busy} onClick={() => void toggleHealth(true)}>Autorizar</Button>)}
    </div>}
    <Button type="button" variant="secondary" disabled={busy} onClick={() => void download()}>⬇ Baixar meus dados</Button>
    <small className="muted">Um arquivo com tudo o que o app guarda sobre você: cadastro, avaliações, rotina, treinos, mensagens e autorizações.</small>
    {message && <div className={/registrada|retirada|baixado/.test(message) ? "success-box" : "error-box"}>{message}</div>}
  </Card>;
}
