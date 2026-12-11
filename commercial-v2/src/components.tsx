import { useEffect, useState } from "react";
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

export function Shell({ children }: { children: ReactNode; title: string }) {
  const { user } = useAuth();
  const isTrainer=!!user?.roles.includes("PERSONAL_TRAINER");
  const isAthlete=!!user?.roles.includes("ALUNO");
  const isAdmin=!!user?.roles.includes("ADMIN_MASTER");
  const dualRole=isTrainer&&isAthlete&&!isAdmin;
  const {mode,setMode}=useAppMode(isTrainer,isAthlete);
  const path=window.location.pathname;
  const showBack=path!=="/app";
  const [typing,setTyping]=useState(false);
  useEffect(()=>{
    const isField=(t:EventTarget|null)=>t instanceof HTMLElement&&(t.tagName==="TEXTAREA"||(t.tagName==="INPUT"&&!["checkbox","radio","button","submit","range","file"].includes((t as HTMLInputElement).type))||t.tagName==="SELECT"||t.isContentEditable);
    const on=(e:FocusEvent)=>{if(isField(e.target))setTyping(true)};
    // No iPhone o teclado desloca a janela inteira; ao fechar, voltamos ao enquadramento normal.
    const off=()=>window.setTimeout(()=>{const still=isField(document.activeElement);setTyping(still);if(!still&&(window.scrollY||window.scrollX))window.scrollTo(0,0)},60);
    document.addEventListener("focusin",on);document.addEventListener("focusout",off);
    return()=>{document.removeEventListener("focusin",on);document.removeEventListener("focusout",off)};
  },[]);
  const inConversation=path==="/app/messages"&&new URLSearchParams(window.location.search).has("r");

  type NavItem={href:string;label:string;icon:string;badge?:number};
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
      {href:"/app/events",label:"Eventos",icon:"📅"}
    ];
  }else if(isAthlete){
    links=[
      {href:"/app",label:"Início",icon:"🏠"},
      {href:"/app/plan",label:"Treino",icon:"🏋️"},
      {href:"/app/nutrition",label:"Alimentação",icon:"🍽️"}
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
    if(!query)return true;
    return new URLSearchParams(window.location.search).toString()===query;
  }

  return <div className="app-shell">
    <header className="topbar">
      <div className="topbar-left">
        {showBack&&<button className="back-button" onClick={goBack} aria-label="Voltar">‹</button>}
        </div>
      <button className="brand" onClick={() => navigate("/app")}>Duke Personal</button>
      <div className="topbar-actions">
        {dualRole&&<div className="context-switch">
          <button className={mode==="athlete"?"active":""} onClick={()=>switchContext("athlete")}>Meu treino</button>
          <button className={mode==="trainer"?"active":""} onClick={()=>switchContext("trainer")}>Meus alunos</button>
        </div>}
        <button className="profile-bubble" onClick={()=>navigate("/app/profile")} aria-label="Abrir meu perfil">
          {user?.photoUrl ? <img src={user.photoUrl} alt=""/> : <span>{`${user?.firstName?.[0]||""}${user?.lastName?.[0]||""}`.toUpperCase()}</span>}
        </button>
      </div>
    </header>
    <main className="page">{children}</main>
    {!inConversation&&!typing&&<nav className={`bottom-nav nav-${links.length}`}>
      {links.map(item=><button key={item.href} className={active(item.href)?"active":""} onClick={()=>navigate(item.href)}>
        <span className="bottom-nav-icon">{item.icon}{!!item.badge&&<span className="nav-badge" aria-label={`${item.badge} mensagens novas`}>{item.badge>99?"99+":item.badge}</span>}</span><span>{item.label}</span>
      </button>)}
    </nav>}
  </div>;
}
