import { useState } from "react";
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
  const path=window.location.pathname;
  const showBack=path!=="/app";
  const [profileMenuOpen,setProfileMenuOpen]=useState(false);

  type NavItem={href:string;label:string;icon:string};
  let links:NavItem[]=[];

  if(isAdmin){
    links=[
      {href:"/app",label:"Início",icon:"🏠"},
      {href:"/app/admin",label:"Admin",icon:"🛠️"},
      {href:"/app/profile",label:"Perfil",icon:"👤"}
    ];
  }else if(isTrainer&&(!dualRole||mode==="trainer")){
    links=[
      {href:"/app",label:"Início",icon:"🏠"},
      {href:"/app/trainer",label:"Alunos",icon:"👥"},
      {href:"/app/trainer?action=prescribe",label:"Prescrever",icon:"✨"},
      {href:"/app/profile",label:"Perfil",icon:"👤"}
    ];
  }else if(isAthlete){
    links=[
      {href:"/app",label:"Início",icon:"🏠"},
      {href:"/app/plan",label:"Treino",icon:"🏋️"},
      {href:"/app/nutrition",label:"Alimentação",icon:"🍽️"},
      {href:"/app/evolution",label:"Evolução",icon:"📈"}
    ];
  }else{
    links=[{href:"/app",label:"Início",icon:"🏠"},{href:"/app/profile",label:"Perfil",icon:"👤"}];
  }

  function switchContext(next:"athlete"|"trainer"){
    setMode(next);
    if(window.location.pathname!=="/app")navigate("/app");
  }

  function goBack(){
    if(window.history.length>1){window.history.back();return}
    navigate("/app");
  }

  function active(href:string){
    const [target,query]=href.split("?");
    if(path!==target)return false;
    if(!query)return !window.location.search || target!=="/app/trainer";
    return new URLSearchParams(window.location.search).toString()===query;
  }

  return <div className="app-shell">
    <header className="topbar">
      <div className="topbar-left">
        {showBack&&<button className="back-button" onClick={goBack} aria-label="Voltar">‹</button>}
        <button className="brand" onClick={() => navigate("/app")}>ATLETA</button>
      </div>
      <div className="topbar-title">{title}</div>
      <div className="topbar-actions">
        {dualRole&&<div className="context-switch">
          <button className={mode==="athlete"?"active":""} onClick={()=>switchContext("athlete")}>Meu treino</button>
          <button className={mode==="trainer"?"active":""} onClick={()=>switchContext("trainer")}>Meus alunos</button>
        </div>}
        <div className="profile-menu-wrap">
          <button className="profile-bubble" onClick={()=>setProfileMenuOpen(value=>!value)} aria-label="Abrir menu do perfil" aria-expanded={profileMenuOpen}>
            {user?.photoUrl ? <img src={user.photoUrl} alt=""/> : <span>{`${user?.firstName?.[0]||""}${user?.lastName?.[0]||""}`.toUpperCase()}</span>}
          </button>
          {profileMenuOpen&&<div className="profile-menu">
            <button onClick={()=>{setProfileMenuOpen(false);navigate("/app/profile")}}>👤 Perfil</button>
            <button className="profile-menu-logout" onClick={async()=>{
              setProfileMenuOpen(false);
              await logout();
              window.history.replaceState({},"","/login");
              navigate("/login");
            }}>↪ Sair</button>
          </div>}
        </div>
        <button className="text-button" onClick={async () => { await logout(); window.history.replaceState({},"","/login"); navigate("/login"); }}>Sair</button>
      </div>
    </header>
    <main className="page">{children}</main>
    <nav className={`bottom-nav nav-${links.length}`}>
      {links.map(item=><button key={item.href} className={active(item.href)?"active":""} onClick={()=>navigate(item.href)}>
        <span className="bottom-nav-icon">{item.icon}</span><span>{item.label}</span>
      </button>)}
    </nav>
  </div>;
}
