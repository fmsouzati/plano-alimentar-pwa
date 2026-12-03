import { useEffect, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import { get } from "../lib/api";
import { navigate } from "../lib/router";
import { useAuth } from "../lib/auth";
import { useAppMode } from "../lib/app-mode";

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

  useEffect(()=>{get("/api/dashboard").then(setData).catch(console.error)},[]);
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
  const onboardingPending=!data.latestAssessment || !data.latestRoutine || !data.latestPlan;
  const cycle=data.cycle;

  const todayLabel=(()=>{
    if(!cycle)return "Seu plano ainda não começou";
    const sessions=cycle.todaySessions||[];
    if(!sessions.length)return "Recuperação / sem sessão programada";
    return sessions.map((s:any)=>s.title||`${s.modality} • ${s.sessionType}`).join(" + ");
  })();

  function openToday(){
    if(!cycle)return navigate("/app/plan");
    const target=cycle.todaySessions?.find((s:any)=>s.modality!=="Descanso")||cycle.todaySessions?.[0];
    const params=new URLSearchParams({week:String(cycle.currentWeek),day:String(cycle.todayDayOfWeek)});
    if(target?.modality)params.set("modality",target.modality);
    if(target?.sessionType)params.set("session",target.sessionType);
    navigate(`/app/plan?${params.toString()}`);
  }

  return <div className="stack">
    <section className="athlete-home-hero">
      <div className="athlete-home-kicker">{cycle ? `${cycle.durationWeeks} semanas • ${cycle.phase?.name||"Ciclo atual"}` : "Seu ciclo de treino"}</div>
      <h1>{cycle?.identityTitle||"Atleta"} <span>{firstName}</span></h1>
      <p>{cycle?.modalities?.length?`${cycle.modalities.join(", ")} e recuperação organizados no mesmo plano.`:"Avaliação, rotina, treino e evolução no mesmo lugar."}</p>
      {cycle&&<CycleProgress cycle={cycle}/>}
    </section>

    {onboardingPending&&<div className="stack section-gap">
      <div className="section-title"><h2>Próximos passos</h2></div>
      <Card>
        <Task done={!!data.latestAssessment} title="Anamnese e avaliação" text={data.latestAssessment?"Avaliação registrada.":"Conte histórico, objetivos, cuidados e medidas."} action={()=>navigate("/app/assessment")}/>
        <Task done={!!data.latestRoutine} title="Rotina esportiva" text={data.latestRoutine?`Sua rotina está salva.`:"Defina modalidades, dias e tipos de treino."} action={()=>navigate("/app/routine")}/>
        <Task done={!!data.latestPlan} title="Plano de treino" text={data.latestPlan?data.latestPlan.title:"Gere seu primeiro ciclo."} action={()=>navigate("/app/plan")}/>
      </Card>
    </div>}

    {!onboardingPending&&<>
      <AthleteShortcuts cycle={cycle}/>
      <button className="today-training-card" onClick={openToday}>
        <div className="today-training-date">
          <small>Hoje • {dayName(cycle?.todayDayOfWeek||0)}</small>
          <strong>{todayLabel}</strong>
          {cycle?.phase?.focus&&<span>{cycle.phase.focus}</span>}
        </div>
        <span className="today-training-arrow">›</span>
      </button>
      <WeekStrip cycle={cycle}/>
    </>}

    <Card className="section-gap">
      <div className="section-title"><h2>Acompanhamento</h2>{data.relationship&&<Pill active>{relationshipLabel(data.relationship.status)}</Pill>}</div>
      {data.relationship
        ? <div className="relationship"><div><strong>{data.relationship.trainer_name}</strong><small>Seu Personal • código {data.relationship.trainer_code}</small></div><Button variant="secondary" onClick={()=>navigate("/app/directory")}>Ver perfil</Button></div>
        : <Empty title="Você está sem Personal" text="Pode continuar por conta própria ou buscar um profissional na plataforma." action={<Button onClick={()=>navigate("/app/directory")}>Encontrar Personal</Button>}/>}
    </Card>
  </div>;
}

function TrainerHome({data,firstName}:{data:any;firstName:string}){
  const cycle=data.cycle;
  const pending=data.pendingRelationships?.results||[];
  const active=data.activeAthletes?.results||[];

  return <div className="stack">
    <section className="trainer-home-hero">
      <div>
        <div className="athlete-home-kicker">VISÃO DO PERSONAL</div>
        <h1>Olá, <span>{firstName}</span></h1>
        <p>Gerencie seus alunos sem deixar seu próprio treino de lado.</p>
      </div>
      <Button onClick={()=>navigate("/app/trainer")}>Abrir alunos</Button>
      {cycle&&<CycleProgress cycle={cycle}/>}
    </section>

    <div className="trainer-home-shortcuts">
      <Shortcut icon="👥" tone="students" title="Meus alunos" text={`${active.length} ativo${active.length===1?"":"s"} • ${pending.length} pendente${pending.length===1?"":"s"}`} onClick={()=>navigate("/app/trainer")}/>
      <Shortcut icon="🏋️" tone="training" title="Meu treino" text={cycle?`Semana ${cycle.currentWeek} de ${cycle.durationWeeks}`:"Monte seu próprio plano"} onClick={()=>navigate("/app/plan")}/>
      <Shortcut icon="🍽️" tone="food" title="Minha alimentação" text="Rotina alimentar e hidratação" onClick={()=>navigate("/app/nutrition")}/>
      <Shortcut icon="📈" tone="progress" title="Minha evolução" text="Avaliações e histórico pessoal" onClick={()=>navigate("/app/evolution")}/>
      <Shortcut icon="🩺" tone="assessment" title="Minha avaliação" text="Anamnese e reavaliações" onClick={()=>navigate("/app/assessment")}/>
      <Shortcut icon="⚙️" tone="profile" title="Perfil profissional" text="Foto, modalidades e credenciais" onClick={()=>navigate("/app/profile")}/>
    </div>

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">CARTEIRA</div><h2>Seus alunos</h2></div>
        <Button variant="secondary" onClick={()=>navigate("/app/trainer")}>Ver todos</Button>
      </div>

      {pending.length>0&&<div className="trainer-home-alert">
        <strong>{pending.length} solicitação{pending.length===1?"":"ões"} aguardando sua análise</strong>
        <button onClick={()=>navigate("/app/trainer")}>Revisar agora</button>
      </div>}

      {active.length
        ? <div className="trainer-home-athletes">{active.slice(0,4).map((a:any)=><div className="trainer-home-athlete" key={a.athlete_user_id}>
            <div className="avatar">{a.photo_url?<img src={a.photo_url} alt=""/>:<span>{`${a.first_name?.[0]||""}${a.last_name?.[0]||""}`}</span>}</div>
            <div className="grow">
              <strong>{a.first_name} {a.last_name}</strong>
              <small>{a.latest_assessment_date?`Última avaliação: ${fmt(a.latest_assessment_date)}`:"Avaliação ainda não registrada"}</small>
              <small>{a.plan_status==="ACTIVE"?"Plano ativo":"Plano em preparação"}</small>
            </div>
            <Button variant="secondary" onClick={()=>navigate(`/app/athlete?athlete=${a.athlete_user_id}`)}>Abrir</Button>
          </div>)}</div>
        : <Empty title="Nenhum aluno ativo" text="Quando você aceitar um vínculo, o aluno aparece aqui."/>}
    </Card>

    {!cycle&&<Card>
      <div className="section-title"><div><div className="eyebrow">VOCÊ TAMBÉM É ATLETA</div><h2>Quer montar seu próprio treino?</h2></div></div>
      <p className="muted">Seu perfil profissional continua separado da sua rotina pessoal. Você pode usar o mesmo app para treinar e acompanhar seus alunos.</p>
      <Button onClick={()=>navigate("/app/assessment")}>Começar minha avaliação</Button>
    </Card>}
  </div>;
}

function AthleteShortcuts({cycle}:{cycle:any}){
  return <div className="athlete-shortcuts section-gap">
    <Shortcut icon="🍽️" tone="food" title="Plano Alimentar" text="Refeições, macros e rotina alimentar" onClick={()=>navigate("/app/nutrition")}/>
    <Shortcut icon="🏋️" tone="training" title="Treinos" text="Semana, musculação e outras modalidades" onClick={()=>navigate(`/app/plan?week=${cycle?.currentWeek||1}`)}/>
    <Shortcut icon="🏃" tone="run" title="Corridas" text="Sessões de corrida do ciclo atual" onClick={()=>navigate(`/app/plan?week=${cycle?.currentWeek||1}&modality=Corrida`)}/>
    <Shortcut icon="🌿" tone="guide" title="Guia Flexível 80/20" text="Estratégias e substituições práticas" onClick={()=>navigate("/app/guide")}/>
    <Shortcut icon="💧" tone="water" title="Hidratação" text="Meta diária e lembretes" onClick={()=>navigate("/app/hydration")}/>
    <Shortcut icon="📈" tone="progress" title="Progresso" text="Avaliações, histórico e evolução" onClick={()=>navigate("/app/evolution")}/>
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
function relationshipLabel(status:string){return ({ACTIVE:"Ativo",PENDING:"Aguardando Personal",TRANSITION:"Em transição"} as Record<string,string>)[status]||status;}
function Shortcut({icon,tone,title,text,onClick}:{icon:string;tone:string;title:string;text:string;onClick:()=>void}){return <button className={`athlete-shortcut ${tone}`} onClick={onClick}><span className="shortcut-icon">{icon}</span><strong>{title}</strong><small>{text}</small></button>;}
function Task({done,title,text,action}:{done:boolean;title:string;text:string;action:()=>void}){return <div className="task-row"><div className={`task-icon ${done?"done":""}`}>{done?"✓":"○"}</div><div className="grow"><strong>{title}</strong><small>{text}</small></div><Button variant="secondary" onClick={action}>{done?"Ver":"Preencher"}</Button></div>;}
function Metric({value,label}:{value:number;label:string}){return <div className="metric-card"><strong>{value}</strong><span>{label}</span></div>;}
