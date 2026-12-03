import type { ButtonHTMLAttributes, ReactNode } from "react";
import { navigate } from "./lib/router";
import { useAuth } from "./lib/auth";
import { useAppMode } from "./lib/app-mode";

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" }) {
  return <button className={`btn btn-${variant} ${className}`} {...props}>{children}</button>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}

export function Field({
  label, unit, children, hint
}: { label: string; unit?: string; children: ReactNode; hint?: string }) {
  return <label className="field">
    <span className="field-label">{label}</span>
    <div className="field-control">{children}{unit && <span className="field-unit">{unit}</span>}</div>
    {hint && <small>{hint}</small>}
  </label>;
}

export function Pill({ children, active = false }: { children: ReactNode; active?: boolean }) {
  return <span className={`pill ${active ? "pill-active" : ""}`}>{children}</span>;
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="empty">
    <div className="empty-icon">○</div>
    <strong>{title}</strong>
    <p>{text}</p>
    {action}
  </div>;
}

export function Shell({ children, title }: { children: ReactNode; title: string }) {
  const { user, logout } = useAuth();
  const isTrainer=!!user?.roles.includes("PERSONAL_TRAINER");
  const isAthlete=!!user?.roles.includes("ALUNO");
  const isAdmin=!!user?.roles.includes("ADMIN_MASTER");
  const dualRole=isTrainer&&isAthlete&&!isAdmin;
  const {mode,setMode}=useAppMode(isTrainer,isAthlete);

  const links: Array<[string, string]> = [["/app", "Início"]];

  if (isAdmin) {
    links.push(["/app/admin", "Admin"],["/app/profile", "Perfil"]);
  } else if (dualRole && mode==="athlete") {
    links.push(
      ["/app/assessment", "Avaliação"],
      ["/app/routine", "Rotina"],
      ["/app/plan", "Treino"],
      ["/app/evolution", "Evolução"],
      ["/app/directory", "Personais"]
    );
  } else if (isTrainer) {
    links.push(
      ["/app/trainer", "Alunos"],
      ["/app/plan", "Treino"],
      ["/app/evolution", "Evolução"],
      ["/app/profile", "Perfil"]
    );
  } else if (isAthlete) {
    links.push(
      ["/app/assessment", "Avaliação"],
      ["/app/routine", "Rotina"],
      ["/app/plan", "Treino"],
      ["/app/evolution", "Evolução"],
      ["/app/directory", "Personais"]
    );
  } else {
    links.push(["/app/profile", "Perfil"]);
  }

  function switchContext(next:"athlete"|"trainer"){
    setMode(next);
    if(window.location.pathname!=="/app")navigate("/app");
  }

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => navigate("/app")}>ATLETA</button>
      <div className="topbar-title">{title}</div>
      <div className="topbar-actions">
        {dualRole&&<div className="context-switch">
          <button className={mode==="athlete"?"active":""} onClick={()=>switchContext("athlete")}>Meu treino</button>
          <button className={mode==="trainer"?"active":""} onClick={()=>switchContext("trainer")}>Meus alunos</button>
        </div>}
        <button className="profile-bubble" onClick={() => navigate("/app/profile")} aria-label="Abrir perfil">
          {user?.photoUrl ? <img src={user.photoUrl} alt=""/> : <span>{`${user?.firstName?.[0]||""}${user?.lastName?.[0]||""}`.toUpperCase()}</span>}
        </button>
        <button className="text-button" onClick={async () => { await logout(); navigate("/login"); }}>Sair</button>
      </div>
    </header>
    <main className="page">{children}</main>
    <nav className="bottom-nav">
      {links.slice(0, 6).map(([href, label]) =>
        <button key={href} className={window.location.pathname === href ? "active" : ""} onClick={() => navigate(href)}>{label}</button>
      )}
    </nav>
  </div>;
}
