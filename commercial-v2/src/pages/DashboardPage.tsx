import { useEffect, useState } from "react";
import { Button, Card, Empty, Shell } from "../components";
import { get, post } from "../lib/api";
import { useUnreadMessages } from "../lib/messages";
import { formatEventDate, localNowKey, usePendingEvents } from "../lib/events";
import { navigate } from "../lib/router";
import { useAuth } from "../lib/auth";
import { useAppMode } from "../lib/app-mode";
import { promptInstallApp } from "../lib/pwa-install";
import { enableTrainingNotifications, trainingNotificationPermission } from "../lib/training-notifications";
import { enableRequestNotifications } from "../lib/request-notifications";
import { athleteStatus } from "../lib/athlete-status";
import { HealthConsentGate } from "./PrivacyPages";

const dayName=(n:number)=>["","Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"][n]||"Hoje";
const fmt=(iso?:string)=>{
  if(!iso)return "—";
  const [y,m,d]=iso.slice(0,10).split("-");
  return `${d}/${m}/${y}`;
};

export function DashboardPage() {
  const { user } = useAuth();
  const [data,setData]=useState<any>(null);

  const trainer=!!user?.roles.includes("PERSONAL_TRAINER");
  const athlete=!!user?.roles.includes("ALUNO");
  const admin=!!user?.roles.includes("ADMIN_MASTER");
  const {mode}=useAppMode(trainer,athlete);

  useEffect(()=>{
    let active=true;
    const refreshDashboard=()=>{if(document.visibilityState!=="visible")return;Promise.all([get("/api/dashboard"),athlete?get("/api/intake").catch(()=>({requests:[]})):Promise.resolve({requests:[]})]).then(([next,intake])=>{if(active)setData({...next,intakeRequests:intake.requests})}).catch(console.error)};
    refreshDashboard();
    const timer=window.setInterval(refreshDashboard,60000);
    window.addEventListener("focus",refreshDashboard);document.addEventListener("visibilitychange",refreshDashboard);
    return ()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",refreshDashboard);document.removeEventListener("visibilitychange",refreshDashboard)};
  },[]);
  if(!data)return <Shell title="Início"><div className="skeleton tall"/></Shell>;

  if(!admin&&trainer&&athlete&&mode==="athlete"){
    return <Shell title="Início"><AthleteHome data={data} firstName={user?.firstName||"Atleta"}/></Shell>;
  }

  if(!admin&&trainer){
    return <Shell title="Início"><TrainerHome data={data} firstName={user?.firstName||"Personal"}/></Shell>;
  }

  if(!admin&&athlete){
    return <Shell title="Início"><AthleteHome data={data} firstName={user?.firstName||"Atleta"}/></Shell>;
  }

  if(admin){
    return <Shell title="Início"><div className="stack">
      <div className="admin-home-hero"><div className="eyebrow">ADMIN MASTER</div><h1>Visão da plataforma</h1><p>Usuários, profissionais e vínculos em um único painel.</p></div>
      <div className="metric-grid admin-home-metrics">
        <Metric value={data.adminMetrics?.users||0} label="usuários ativos"/>
        <Metric value={data.adminMetrics?.athletes||0} label="perfis de atleta"/>
        <Metric value={data.adminMetrics?.trainers||0} label="perfis de Personal"/>
        <Metric value={data.adminMetrics?.activeLinks||0} label="vínculos ativos"/>
        <Metric value={data.adminMetrics?.activePlans||0} label="planos ativos"/>
        <Metric value={data.adminMetrics?.pendingLinks||0} label="solicitações pendentes"/>
        <Metric value={data.adminMetrics?.suspended||0} label="contas suspensas"/>
        <Metric value={data.adminMetrics?.closed||0} label="contas encerradas"/>
      </div>
      <Button onClick={()=>navigate("/app/admin")}>Abrir administração</Button>
    </div></Shell>;
  }

  return <Shell title="Início"><Card><Empty title="Conta sem área ativa" text="Nenhum papel de acesso foi encontrado para esta conta."/></Card></Shell>;
}

function AthleteHome({data,firstName}:{data:any;firstName:string}){
  const cycle=data.cycle;
  const [continuityNotice,setContinuityNotice]=useState<any>(data.continuityNotice||null);
  const [relationshipNotice,setRelationshipNotice]=useState<any>(data.relationshipDecisionNotice||null);
  const [trainingPermission,setTrainingPermission]=useState(()=>trainingNotificationPermission());
  const [trainingMessage,setTrainingMessage]=useState("");

  async function closeContinuityNotice(){
    if(!continuityNotice?.id)return;
    await post(`/api/notifications/${continuityNotice.id}/read`,{});
    setContinuityNotice(null);
  }

  async function findAnotherTrainer(){
    await closeContinuityNotice();
    navigate("/app/directory");
  }

  async function closeRelationshipNotice(){
    if(!relationshipNotice?.id)return;
    await post(`/api/notifications/${relationshipNotice.id}/read`,{});
    setRelationshipNotice(null);
  }

  async function handleRelationshipNoticeAction(){
    const rejected=relationshipNotice?.notification_type==="TRAINER_LINK_REJECTED";
    await closeRelationshipNotice();
    navigate(rejected?"/app/directory":"/app");
  }

  async function enableRequestAlerts(){
    const message=await enableRequestNotifications();
    setTrainingMessage(message);
    setTrainingPermission(trainingNotificationPermission());
  }

  async function enableTrainingReminder(){
    const message=await enableTrainingNotifications();
    setTrainingMessage(message);
    setTrainingPermission(trainingNotificationPermission());
  }

  const todayLabel=(()=>{
    if(!cycle)return "Aguardando prescrição";
    const sessions=cycle.todaySessions||[];
    if(!sessions.length)return "Recuperação / sem sessão programada";
    return sessions.map((session:any)=>session.title||`${session.modality} • ${session.sessionType}`).join(" + ");
  })();

  function openToday(){
    if(!cycle)return;
    const target=cycle.todaySessions?.find((session:any)=>session.modality!=="Descanso")||cycle.todaySessions?.[0];
    const params=new URLSearchParams({week:String(cycle.currentWeek),day:String(cycle.todayDayOfWeek)});
    if(target?.modality)params.set("modality",target.modality);
    if(target?.sessionType)params.set("session",target.sessionType);
    navigate(`/app/plan?${params.toString()}`);
  }

  return <div className="stack athlete-home-clean">
    <section className="athlete-home-hero athlete-home-reference">
      {cycle&&<div className="athlete-home-kicker">{`CICLO ATUAL • ${cycle.durationWeeks} SEMANAS`}</div>}
      <h1>Atleta <span>{firstName}</span></h1>
      {cycle&&<p>Treino, alimentação e evolução no mesmo lugar.</p>}
      {cycle&&<CycleProgress cycle={cycle}/>} 
    </section>

    <AthleteEventsCard/>

    {continuityNotice&&<Card className="trainer-exit-notice">
      <div className="trainer-exit-icon">↗</div>
      <div className="grow">
        <div className="eyebrow">ACOMPANHAMENTO</div>
        <h2>{continuityNotice.title}</h2>
        <p>{continuityNotice.body}</p>
        <div className="actions">
          <Button variant="secondary" onClick={()=>void closeContinuityNotice()}>Entendi</Button>
          <Button onClick={()=>void findAnotherTrainer()}>Encontrar outro Personal</Button>
        </div>
      </div>
    </Card>}

    {relationshipNotice&&<Card className={`relationship-decision-notice ${relationshipNotice.notification_type==="TRAINER_LINK_REJECTED"?"rejected":"accepted"}`}>
      <div className="grow">
        <div className="eyebrow">ACOMPANHAMENTO</div>
        <h2>{relationshipNotice.title}</h2>
        <p>{relationshipNotice.body}</p>
        <div className="actions">
          <Button variant="secondary" onClick={()=>void closeRelationshipNotice()}>Entendi</Button>
          <Button onClick={()=>void handleRelationshipNoticeAction()}>
            {relationshipNotice.notification_type==="TRAINER_LINK_REJECTED"?"Encontrar outro Personal":"Ver acompanhamento"}
          </Button>
        </div>
      </div>
    </Card>}

    {cycle
      ? <>
          <AthleteShortcuts cycle={cycle}/>
          <button className="today-training-card" onClick={openToday}>
            <div className="today-training-date">
              <small>Hoje</small>
              <strong>{todayLabel}</strong>
            </div>
            <span className="today-training-arrow">›</span>
          </button>
          {trainingPermission!=="granted"&&trainingPermission!=="unsupported"&&<button className="training-reminder-activate" onClick={()=>void enableTrainingReminder()}>
            🔔 Ativar lembrete diário do treino
          </button>}
          {trainingMessage&&<small className="training-reminder-message">{trainingMessage}</small>}
        </>
      : (data.intakeRequests||[]).length
        ? <><HealthConsentGate compact/><Card className="athlete-awaiting-plan has-requests">
            <div className="eyebrow">SEU PERSONAL PEDIU</div>
            <h2>{(data.intakeRequests||[]).length>1?"Preencha para receber seu próximo treino":"Falta pouco para receber seu próximo treino"}</h2>
            <p className="muted">{data.relationship?.trainer_name||"Seu Personal"} precisa destas informações para montar a prescrição do seu próximo treino.</p>
            <div className="intake-pending-list">{(data.intakeRequests||[]).map((q:any)=><button key={q.id} className="card intake-link intake-pending" onClick={()=>navigate(`/app/intake?request=${encodeURIComponent(q.id)}&kind=${q.kind}`)}><strong>{q.kind==="ASSESSMENT"?"Preencher avaliação":"Preencher rotina da semana"}</strong><small>{q.kind==="ASSESSMENT"?"Saúde, objetivos e medidas":"Seus horários e treinos da semana"} ›</small></button>)}</div>
          </Card></>
        : <Card className="athlete-awaiting-plan">
            <div className="eyebrow">PRÓXIMO PASSO</div>
            {data.relationship?.status==="PENDING"
              ? <><h2>Aguardando {data.relationship.trainer_name||"o Personal"} aceitar</h2><p className="muted">Assim que o Personal aceitar o acompanhamento, ele poderá pedir sua avaliação e rotina para montar a prescrição do seu próximo treino.</p></>
              : data.relationship
              ? <><h2>Seu próximo ciclo de treino está sendo preparado</h2><p className="muted">{data.relationship.trainer_name||"Seu Personal"} está montando o seu próximo ciclo de treino. Normalmente fica pronto em menos de 24 horas, e você recebe um aviso aqui quando estiver liberado.</p></>
              : <><h2>Escolha seu Personal</h2><p className="muted">Escolha um Personal para receber a prescrição do seu treino.</p><Button onClick={()=>navigate("/app/directory")}>Encontrar Personal</Button></>}
          </Card>}

    {!cycle&&trainingPermission!=="granted"&&trainingPermission!=="unsupported"&&<div className="request-alerts-activate"><button className="training-reminder-activate" onClick={()=>void enableRequestAlerts()}>🔔 Avisar no celular quando meu Personal pedir algo ou mandar mensagem</button>{trainingMessage&&<small className="training-reminder-message">{trainingMessage}</small>}</div>}
    <Card className="section-gap compact-followup">
      <div className="section-title"><h2>Personal Trainer</h2></div>
      {data.relationship
        ? <button type="button" className="relationship relationship-card-link" aria-label={`Ver perfil de ${data.relationship.trainer_name}`} onClick={()=>navigate(`/app/directory?trainer=${encodeURIComponent(data.relationship.trainer_user_id)}`)}>
            <span className="linked-trainer-avatar" aria-hidden="true">{data.relationship.trainer_photo?<img src={data.relationship.trainer_photo} alt=""/>:String(data.relationship.trainer_name||"PT").split(/\s+/).slice(0,2).map((n:string)=>n[0]).join("").toUpperCase()}</span>
            <span className="relationship-info">
              <strong>{data.relationship.trainer_name}</strong>
              <small>{data.relationship.status==="PENDING"?"Solicitação aguardando análise":"Personal responsável"}</small>
              {data.relationship.status!=="PENDING"&&data.relationship.trainer_phone&&<small className="relationship-phone">📞 {formatPhone(data.relationship.trainer_phone)}</small>}
            </span>
            <span className="relationship-chevron" aria-hidden="true">›</span>
          </button>
        : null}
      {data.relationship&&data.relationship.status!=="PENDING"&&<ChatWithTrainer relationshipId={data.relationship.id} name={data.relationship.trainer_name}/>}
      {!data.relationship&&<Empty title="Sem Personal vinculado" text="Conecte-se a um profissional para receber novas avaliações e prescrições." action={<Button onClick={()=>navigate("/app/directory")}>Encontrar Personal</Button>}/>} 
    </Card>
  </div>;
}

function TrainerHome({data,firstName}:{data:any;firstName:string}){
  const unread=useUnreadMessages();
  const pending=data.pendingRelationships?.results||[];
  const active=data.activeAthletes?.results||[];

  return <div className="stack trainer-work-home">
    <section className="trainer-home-hero">
      <div>
        <div className="athlete-home-kicker">ÁREA DO PERSONAL</div>
        <h1>Olá, <span>{firstName}</span></h1>
        <p>Avalie, organize a rotina e prescreva o treino dos seus alunos.</p>
      </div>
      <Button onClick={()=>navigate("/app/trainer")}>Abrir alunos</Button>
    </section>

    <div className="trainer-home-shortcuts professional-shortcuts">
      <Shortcut icon="👥" tone="food" title="Meus alunos" text={`${active.length} ativo${active.length===1?"":"s"}`} onClick={()=>navigate("/app/trainer")}/>
      <Shortcut icon="📨" tone="guide" title="Solicitações" text={`${pending.length} pendente${pending.length===1?"":"s"}`} onClick={()=>navigate("/app/trainer?action=requests")}/>
      <Shortcut icon="📅" tone="progress" title="Eventos" text="Criar e ver presença" onClick={()=>navigate("/app/events")}/>
      <Shortcut icon="💬" tone="messages" title="Mensagens" text={unread?`${unread} nova${unread===1?"":"s"}`:"Conversas com alunos"} badge={unread} onClick={()=>navigate("/app/messages")}/>
    </div>

    <Card>
      <div className="section-title">
        <div><h2>Alunos</h2></div>
        <Button variant="secondary" onClick={()=>navigate("/app/trainer")}>Ver todos</Button>
      </div>
      {pending.length>0&&<div className="trainer-home-alert"><strong>{pending.length} solicitação{pending.length===1?"":"ões"} aguardando análise</strong><button onClick={()=>navigate("/app/trainer")}>Revisar</button></div>}
      {active.length
        ? <div className="trainer-home-athletes">{active.slice(0,4).map((athlete:any)=><div className="trainer-home-athlete" key={athlete.athlete_user_id}>
            <div className="avatar">{athlete.photo_url?<img src={athlete.photo_url} alt=""/>:<span>{`${athlete.first_name?.[0]||""}${athlete.last_name?.[0]||""}`}</span>}</div>
            <div className="grow"><strong>{athlete.first_name} {athlete.last_name}</strong><small>{athlete.latest_assessment_date?`Avaliação: ${fmt(athlete.latest_assessment_date)}`:"Sem avaliação profissional"}</small>{(()=>{const st=athleteStatus(athlete);return <small className={`athlete-status-tag ${st.tone}`}>{st.label}</small>})()}</div>
            <Button variant="secondary" onClick={()=>navigate(`/app/athlete?athlete=${athlete.athlete_user_id}`)}>Abrir</Button>
          </div>)}</div>
        : <Empty title="Nenhum aluno ativo" text="Aceite um vínculo para iniciar o acompanhamento."/>}
    </Card>
  </div>;
}

function AthleteShortcuts({cycle}:{cycle:any}){
  const unread=useUnreadMessages();
  return <div className="athlete-shortcuts section-gap">
    <Shortcut icon="🍽️" tone="food" title="Plano Alimentar" text="Refeições e macros" onClick={()=>navigate("/app/nutrition")}/>
    <Shortcut icon="🏋️" tone="training" title="Treinos" text="Ficha e sessões da semana" onClick={()=>navigate(`/app/plan?week=${cycle?.currentWeek||1}`)}/>
    <Shortcut icon="💬" tone="messages" title="Mensagens" text={unread?`${unread} nova${unread===1?"":"s"} do seu Personal`:"Fale com o seu Personal"} badge={unread} onClick={()=>navigate("/app/messages")}/>
    <Shortcut icon="📈" tone="progress" title="Evolução" text="Histórico e medidas" onClick={()=>navigate("/app/evolution")}/>
    <Shortcut icon="🌿" tone="guide" title="Guia Flexível 80/20" text="Substituições práticas" onClick={()=>navigate("/app/guide")}/>
    <Shortcut icon="📅" tone="training" title="Eventos" text="Convites do seu Personal" onClick={()=>navigate("/app/events")}/>
  </div>;
}

function CycleProgress({cycle}:{cycle:any}){
  return <div className="cycle-home-progress">
    <div className="cycle-home-progress-top"><strong>Semana {cycle.currentWeek} de {cycle.durationWeeks}</strong><span>{String(cycle.progressPct).replace(".",",")}%</span></div>
    <div className="cycle-home-progress-bar"><div style={{width:`${cycle.progressPct}%`}}/></div>
    <div className="cycle-home-period">{fmt(cycle.weekStart)} a {fmt(cycle.weekEnd)}</div>
  </div>;
}

function WeekStrip({cycle}:{cycle:any}){
  if(!cycle?.weekSessions?.length)return null;
  return <Card className="home-week-card">
    <div className="section-title"><div><div className="eyebrow">SUA SEMANA</div><h2>Semana {cycle.currentWeek}</h2></div><Button variant="secondary" onClick={()=>navigate(`/app/plan?week=${cycle.currentWeek}`)}>Ver completa</Button></div>
    <div className="home-week-strip">{[7,1,2,3,4,5,6].map(d=>{
      const sessions=cycle.weekSessions.filter((s:any)=>Number(s.dayOfWeek)===d);
      const isToday=Number(cycle.todayDayOfWeek)===d;
      const target=sessions.find((s:any)=>s.modality!=="Descanso")||sessions[0];
      const go=()=>{
        if(!target)return navigate(`/app/plan?week=${cycle.currentWeek}`);
        const p=new URLSearchParams({week:String(cycle.currentWeek),day:String(d)});
        if(target.modality)p.set("modality",target.modality);
        if(target.sessionType)p.set("session",target.sessionType);
        navigate(`/app/plan?${p.toString()}`);
      };
      return <button key={d} className={`home-day ${isToday?"today":""}`} onClick={go}>
        <span>{["","SEG","TER","QUA","QUI","SEX","SÁB","DOM"][d]}</span>
        <strong>{sessions.length?sessions.map((s:any)=>shortSession(s)).join(" + "):"Livre"}</strong>
      </button>;
    })}</div>
  </Card>;
}

function shortSession(session:any){
  if(session.modality==="Musculação")return String(session.sessionType||"Musculação").replace("Full Body ","FB ");
  if(session.modality==="Corrida")return session.sessionType||"Corrida";
  if(session.modality==="Descanso")return "Descanso";
  return session.modality||session.sessionType||"Treino";
}
function Shortcut({icon,tone,title,text,onClick,badge=0}:{icon:string;tone:string;title:string;text:string;onClick:()=>void;badge?:number}){return <button className={`athlete-shortcut ${tone}`} onClick={onClick}><span className="shortcut-icon">{icon}{badge>0&&<span className="nav-badge shortcut-badge">{badge>99?"99+":badge}</span>}</span><strong>{title}</strong><small>{text}</small></button>;}
function Task({done,title,text,action}:{done:boolean;title:string;text:string;action:()=>void}){return <div className="task-row"><div className={`task-icon ${done?"done":""}`}>{done?"✓":"○"}</div><div className="grow"><strong>{title}</strong><small>{text}</small></div><Button variant="secondary" onClick={action}>{done?"Ver":"Preencher"}</Button></div>;}
function Metric({value,label}:{value:number;label:string}){return <div className="metric-card"><strong>{value}</strong><span>{label}</span></div>;}

function formatPhone(raw:string){
  let d=String(raw||"").replace(/\D/g,"");
  if(d.length>11&&d.startsWith("55"))d=d.slice(2);
  if(d.length===11)return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
  if(d.length===10)return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;
  return raw;
}

function ChatWithTrainer({relationshipId,name}:{relationshipId:string;name:string}){
  const unread=useUnreadMessages();
  const first=String(name||"seu Personal").split(/\s+/)[0];
  return <button type="button" className="msg-open-button wide" onClick={()=>navigate(`/app/messages?r=${encodeURIComponent(relationshipId)}`)}>💬 Conversar com {first}{unread>0&&<span className="msg-badge">{unread}</span>}</button>;
}

function AthleteEventsCard(){
  const pendingCount=usePendingEvents();
  const [events,setEvents]=useState<any[]|null>(null);
  useEffect(()=>{let active=true;get<any>("/api/events").then(d=>{if(active)setEvents(d.invited||[])}).catch(()=>active&&setEvents([]));return()=>{active=false}},[pendingCount]);
  if(!events)return null;
  const now=localNowKey();
  const upcoming=events.filter((e:any)=>!e.canceled&&(e.endsAt||e.startsAt)>=now);
  if(!upcoming.length)return null;
  const pending=upcoming.filter((e:any)=>e.myStatus==="PENDING");
  const next=pending[0]||upcoming[0];
  return <button type="button" className={`card athlete-events-card ${pending.length?"pending":""}`} onClick={()=>navigate(pending.length===1||upcoming.length===1?`/app/events?id=${encodeURIComponent(next.id)}`:"/app/events")}>
    <span className="athlete-events-icon" aria-hidden="true">📅</span>
    <span className="athlete-events-info">
      <span className="eyebrow">{pending.length?`${pending.length} CONVITE${pending.length>1?"S":""} PARA RESPONDER`:"PRÓXIMO EVENTO"}</span>
      <strong>{next.title}</strong>
      <small>{formatEventDate(next.startsAt,next.endsAt)}{next.location?` • 📍 ${next.location}`:""}</small>
      <small className="athlete-events-status">{next.myStatus==="GOING"?"✅ Você vai":next.myStatus==="NOT_GOING"?"❌ Você não vai":"Toque para responder: vou ou não vou"}</small>
    </span>
    <span className="relationship-chevron" aria-hidden="true">›</span>
  </button>;
}
