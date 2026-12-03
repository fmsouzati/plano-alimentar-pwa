import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Button, Card, Empty, Field, Pill, Shell } from "../components";
import { get, post } from "../lib/api";
import { useAuth } from "../lib/auth";

const DAY_SHORT=["","SEG","TER","QUA","QUI","SEX","SÁB","DOM"];
const DAY_LONG=["","Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
const CALENDAR_ORDER=[7,1,2,3,4,5,6];

export function PlanPage(){
  const {user}=useAuth();
  const params=new URLSearchParams(window.location.search);
  const athleteId=params.get("athlete");
  const readOnly=params.get("readonly")==="1";
  const requestedWeek=Math.max(1,Number(params.get("week")||1));
  const focusDay=Number(params.get("day")||0);
  const requestedModality=params.get("modality")||"";
  const requestedSessionType=params.get("session")||"";

  const viewingAnotherAthlete=!!athleteId&&athleteId!==user?.id;
  const canApprove=!!user?.roles.includes("PERSONAL_TRAINER")||!!user?.roles.includes("ADMIN_MASTER");

  const [plan,setPlan]=useState<any>(null);
  const [durationWeeks,setDurationWeeks]=useState(12);
  const [objective,setObjective]=useState("");
  const [week,setWeek]=useState(requestedWeek);
  const [activeTab,setActiveTab]=useState(requestedModality||"Semana");
  const [activeSessionKey,setActiveSessionKey]=useState("");
  const [message,setMessage]=useState("");
  const [savingSession,setSavingSession]=useState("");

  async function load(){
    const query=athleteId?`?athleteUserId=${encodeURIComponent(athleteId)}`:"";
    const d=await get<any>(`/api/plans/latest${query}`);
    setPlan(d.plan);
  }

  useEffect(()=>{void load()},[]);

  async function generate(){
    try{
      setMessage("Gerando um novo treino…");
      const data=await post<any>("/api/plans/generate",{
        athleteUserId:athleteId||undefined,
        durationWeeks,
        objectiveText:objective
      });
      setPlan({
        id:data.planId,
        current_version_id:data.versionId,
        content:data.plan,
        version_status:data.status,
        version_number:data.versionNumber,
        title:"Meu plano de treino"
      });
      setWeek(1);
      setActiveTab("Semana");
      setMessage("Treino gerado. Revise a semana e as modalidades.");
    }catch(err){setMessage((err as Error).message)}
  }

  async function approve(){
    if(!plan?.id)return;
    try{
      await post(`/api/plans/${plan.id}/approve`,{});
      setMessage("Plano aprovado e liberado para o atleta.");
      await load();
    }catch(err){setMessage((err as Error).message)}
  }

  async function saveRevision(){
    if(!plan?.id||!plan?.content)return;
    try{
      await post(`/api/plans/${plan.id}/revise`,{content:plan.content});
      setMessage("Ajustes salvos no plano.");
      await load();
    }catch(err){setMessage((err as Error).message)}
  }

  const content=plan?.content;
  const selected=content?.weeks?.find((w:any)=>Number(w.weekNumber)===week);
  const sessionItems=(selected?.sessions||[]).map((s:any,index:number)=>({s,index,key:sessionKey(s,index)}));
  const modalities=Array.from(new Set(
    sessionItems
      .map(({s}:any)=>s.modality)
      .filter((m:string)=>m&&m!=="Descanso")
  )) as string[];

  const phase=content?.phases?.find((p:any)=>week>=Number(p.startWeek)&&week<=Number(p.endWeek));
  const cycleStart=sundayOf(plan?.start_date||String(plan?.created_at||new Date().toISOString()).slice(0,10));
  const weekStart=addDays(cycleStart,(week-1)*7);
  const weekEnd=addDays(weekStart,6);
  const todayIso=localTodayIso();
  const todayDay=isoDayFromIso(todayIso);
  const isCurrentWeek=todayIso>=weekStart&&todayIso<=weekEnd;

  const ownPlan=!viewingAnotherAthlete;
  const draftEditable=!!content&&!readOnly&&plan?.version_status!=="PUBLISHED";
  const sessionCustomizable=!!content&&!readOnly&&ownPlan;
  const summary=useMemo(()=>cleanSummary(content?.summary||""),[content]);

  useEffect(()=>{
    if(!selected)return;

    let desiredModality=requestedModality;
    let candidate:any=null;

    if(focusDay){
      candidate=sessionItems.find(({s}:any)=>
        Number(s.dayOfWeek)===focusDay &&
        (!desiredModality||s.modality===desiredModality) &&
        (!requestedSessionType||s.sessionType===requestedSessionType)
      ) || sessionItems.find(({s}:any)=>Number(s.dayOfWeek)===focusDay&&s.modality!=="Descanso");

      if(candidate)desiredModality=candidate.s.modality;
    }

    if(!candidate&&desiredModality&&isCurrentWeek){
      candidate=sessionItems.find(({s}:any)=>
        s.modality===desiredModality &&
        Number(s.dayOfWeek)===todayDay &&
        (!requestedSessionType||s.sessionType===requestedSessionType)
      );
    }

    if(!candidate&&desiredModality){
      const modalitySessions=sessionItems.filter(({s}:any)=>s.modality===desiredModality);
      candidate=modalitySessions.find(({s}:any)=>
        Number(s.dayOfWeek)>todayDay &&
        (!requestedSessionType||s.sessionType===requestedSessionType)
      ) || modalitySessions.find(({s}:any)=>
        !requestedSessionType||s.sessionType===requestedSessionType
      );
    }

    if(desiredModality&&modalities.includes(desiredModality)){
      setActiveTab(desiredModality);
      const fallback=candidate||sessionItems.find(({s}:any)=>s.modality===desiredModality);
      if(fallback)setActiveSessionKey(fallback.key);
      return;
    }

    if(activeTab!=="Semana"&&!modalities.includes(activeTab)){
      setActiveTab("Semana");
      setActiveSessionKey("");
    }
  },[week,selected?.weekNumber,requestedModality,requestedSessionType,focusDay,isCurrentWeek,todayDay]);

  function updateSession(sessionIndex:number,updater:(session:any)=>any){
    setPlan((current:any)=>{
      const clone=structuredClone(current);
      const target=clone.content.weeks.find((w:any)=>Number(w.weekNumber)===week);
      target.sessions[sessionIndex]=updater(target.sessions[sessionIndex]);
      return clone;
    });
  }

  function currentSession(sessionIndex:number){
    return plan?.content?.weeks?.find((w:any)=>Number(w.weekNumber)===week)?.sessions?.[sessionIndex];
  }

  function sessionOrderInDay(sessionIndex:number){
    const sessions=selected?.sessions||[];
    const target=sessions[sessionIndex];
    if(!target)return 1;
    return sessions.slice(0,sessionIndex+1).filter((s:any)=>Number(s.dayOfWeek)===Number(target.dayOfWeek)).length;
  }

  async function persistPublishedSession(sessionIndex:number,nextSession:any){
    if(!plan?.id||plan?.version_status!=="PUBLISHED"||viewingAnotherAthlete)return;
    const key=`${week}-${sessionIndex}`;
    setSavingSession(key);
    try{
      await post(`/api/plans/${plan.id}/session-override`,{
        weekNumber:week,
        dayOfWeek:nextSession.dayOfWeek,
        sessionOrder:sessionOrderInDay(sessionIndex),
        session:nextSession,
      });
      setMessage("Ajuste salvo para esta sessão.");
    }catch(err){
      setMessage((err as Error).message);
    }finally{
      setSavingSession("");
    }
  }

  function mutateSession(sessionIndex:number,updater:(session:any)=>any){
    const current=currentSession(sessionIndex);
    if(!current)return;
    const next=updater(structuredClone(current));
    updateSession(sessionIndex,()=>next);
    void persistPublishedSession(sessionIndex,next);
  }

  function removeExercise(sessionIndex:number,exerciseIndex:number){
    mutateSession(sessionIndex,s=>({...s,exercises:(s.exercises||[]).filter((_:any,i:number)=>i!==exerciseIndex)}));
  }

  function addExercise(sessionIndex:number,exercise:any){
    mutateSession(sessionIndex,s=>({...s,exercises:[...(s.exercises||[]),exercise]}));
  }

  function reorderExercise(sessionIndex:number,from:number,to:number){
    if(from===to)return;
    mutateSession(sessionIndex,s=>{
      const exercises=[...(s.exercises||[])];
      const [moved]=exercises.splice(from,1);
      exercises.splice(to,0,moved);
      return {...s,exercises};
    });
  }

  function openSession(item:any){
    setActiveTab(item.s.modality);
    setActiveSessionKey(item.key);
  }

  const modalityItems=activeTab==="Semana"
    ? []
    : sessionItems.filter(({s}:any)=>s.modality===activeTab);

  const selectedItem=
    modalityItems.find((item:any)=>item.key===activeSessionKey)
    || (isCurrentWeek?modalityItems.find((item:any)=>Number(item.s.dayOfWeek)===todayDay):null)
    || modalityItems.find((item:any)=>Number(item.s.dayOfWeek)>todayDay)
    || modalityItems[0];

  return <Shell title={viewingAnotherAthlete?"Plano do aluno":"Treino"}>
    <div className="stack">
      <div className="training-page-heading">
        <div>
          <div className="eyebrow">{viewingAnotherAthlete?"VISÃO DO PERSONAL":"MEU TREINO"}</div>
          <h1>{plan?.title||"Monte seu primeiro plano"}</h1>
          {content&&<p className="muted">{summary}</p>}
        </div>
      </div>

      {message&&<div className="info-box">{message}</div>}

      {!content
        ? <Card>
            <Empty title="Nenhum plano criado" text={viewingAnotherAthlete?"O atleta ainda não gerou um treino.":"Preencha avaliação e rotina antes de gerar o primeiro ciclo."}/>
            {!viewingAnotherAthlete&&<div className="stack top-space">
              <div className="form-grid">
                <Field label="Duração do ciclo">
                  <select value={durationWeeks} onChange={e=>setDurationWeeks(Number(e.target.value))}>
                    <option value={4}>4 semanas</option>
                    <option value={8}>8 semanas</option>
                    <option value={12}>12 semanas</option>
                    <option value={16}>16 semanas</option>
                  </select>
                </Field>
                <Field label="Objetivo em suas palavras">
                  <input value={objective} onChange={e=>setObjective(e.target.value)} placeholder="Ex.: criar constância, correr 21 km, ganhar massa…"/>
                </Field>
              </div>
              <Button onClick={generate}>✦ Gerar meu treino</Button>
            </div>}
          </Card>
        : <>
          <Card className="training-cycle-card">
            <div className="training-cycle-top">
              <button onClick={()=>setWeek(w=>Math.max(1,w-1))} aria-label="Semana anterior">‹</button>
              <div>
                <div className="eyebrow">{phase?.name||"CICLO ATUAL"}</div>
                <strong>Semana {week} de {content.durationWeeks}</strong>
                <small>{fmtDate(weekStart)} a {fmtDate(weekEnd)}</small>
              </div>
              <button onClick={()=>setWeek(w=>Math.min(content.durationWeeks,w+1))} aria-label="Próxima semana">›</button>
            </div>
            {phase?.focus&&<p>{phase.focus}</p>}
          </Card>

          <div className="training-primary-tabs">
            <button className={activeTab==="Semana"?"active":""} onClick={()=>setActiveTab("Semana")}>Semana</button>
            {modalities.map(modality=><button key={modality} className={activeTab===modality?"active":""} onClick={()=>{
              setActiveTab(modality);
              const modalitySessions=sessionItems.filter(({s}:any)=>s.modality===modality);
              const first=
                (isCurrentWeek?modalitySessions.find(({s}:any)=>Number(s.dayOfWeek)===todayDay):null)
                || modalitySessions.find(({s}:any)=>Number(s.dayOfWeek)>todayDay)
                || modalitySessions[0];
              if(first)setActiveSessionKey(first.key);
            }}>{modalityIcon(modality)} {modality}</button>)}
          </div>

          {activeTab==="Semana"
            ? <WeekOverview
                week={week}
                weekStart={weekStart}
                phase={phase}
                sessions={sessionItems}
                todayIso={todayIso}
                onOpenSession={openSession}
              />
            : <ModalityView
                modality={activeTab}
                items={modalityItems}
                selectedItem={selectedItem}
                week={week}
                weekStart={weekStart}
                canChange={sessionCustomizable||draftEditable}
                savingSession={savingSession}
                planId={plan.id}
                todayIso={todayIso}
                onSelect={(item:any)=>setActiveSessionKey(item.key)}
                onRemove={(sessionIndex:number,exerciseIndex:number)=>removeExercise(sessionIndex,exerciseIndex)}
                onReorder={(sessionIndex:number,from:number,to:number)=>reorderExercise(sessionIndex,from,to)}
                onAdd={(sessionIndex:number,exercise:any)=>addExercise(sessionIndex,exercise)}
              />}

          {readOnly&&<div className="info-box">Você está revisando a solicitação. Aceite o vínculo para fazer alterações profissionais.</div>}

          {draftEditable&&viewingAnotherAthlete&&<Card>
            <div className="actions">
              <Button variant="secondary" onClick={saveRevision}>Salvar ajustes do plano</Button>
              {canApprove&&<Button onClick={approve}>Aprovar e liberar plano</Button>}
            </div>
          </Card>}

          {!viewingAnotherAthlete&&<details className="new-cycle-details">
            <summary>Criar um novo ciclo</summary>
            <Card>
              <div className="form-grid">
                <Field label="Duração">
                  <select value={durationWeeks} onChange={e=>setDurationWeeks(Number(e.target.value))}>
                    <option value={4}>4 semanas</option>
                    <option value={8}>8 semanas</option>
                    <option value={12}>12 semanas</option>
                    <option value={16}>16 semanas</option>
                  </select>
                </Field>
                <Field label="Novo objetivo">
                  <input value={objective} onChange={e=>setObjective(e.target.value)} placeholder="Ex.: preparar uma prova, ganhar força…"/>
                </Field>
              </div>
              <Button onClick={generate}>✦ Gerar novo ciclo</Button>
            </Card>
          </details>}
        </>}
    </div>
  </Shell>;
}

function WeekOverview({weekStart,phase,sessions,todayIso,onOpenSession}:{week:number;weekStart:string;phase:any;sessions:any[];todayIso:string;onOpenSession:(item:any)=>void}){
  return <div className="stack">
    <Card>
      <div className="section-title">
        <div><div className="eyebrow">CALENDÁRIO DA SEMANA</div><h2>{phase?.name||"Semana atual"}</h2></div>
      </div>
      <div className="training-week-calendar">
        {CALENDAR_ORDER.map(dayNumber=>{
          const date=dayDate(weekStart,dayNumber);
          const isToday=date===todayIso;
          const daySessions=sessions.filter(({s}:any)=>Number(s.dayOfWeek)===dayNumber);
          const actionable=daySessions.find(({s}:any)=>s.modality!=="Descanso")||daySessions[0];
          return <button key={dayNumber} className={`training-calendar-day ${actionable?"has-session":""} ${isToday?"today":""}`} onClick={()=>actionable&&onOpenSession(actionable)}>
            <span>{DAY_SHORT[dayNumber]}</span>
            <strong>{fmtShortDate(date)}</strong>
            {isToday&&<span className="today-mini-badge">Hoje</span>}
            <div className="training-calendar-icons">
              {daySessions.length?daySessions.map(({s}:any,i:number)=><span key={i} title={`${s.modality} • ${s.sessionType}`}>{modalityIcon(s.modality)}</span>):<span>○</span>}
            </div>
            <small>{daySessions.length?daySessions.map(({s}:any)=>compactSession(s)).join(" + "):"Livre"}</small>
          </button>;
        })}
      </div>
    </Card>

    <Card>
      <div className="eyebrow">SESSÕES DA SEMANA</div>
      <div className="training-week-list">
        {sessions.length?sessions.map((item:any)=>{
          const {s}=item;
          const date=dayDate(weekStart,s.dayOfWeek);
          const isToday=date===todayIso;
          return <button key={item.key} className={`training-week-row ${isToday?"today":""}`} onClick={()=>onOpenSession(item)}>
            <span className="training-week-row-icon">{modalityIcon(s.modality)}</span>
            <div className="grow">
              <div className="training-row-title"><strong>{DAY_LONG[s.dayOfWeek]} • {s.sessionType}</strong>{isToday&&<Pill active>Hoje</Pill>}</div>
              <small>{fmtDate(date)} • {s.modality}</small>
            </div>
            <span>›</span>
          </button>;
        }):<Empty title="Semana sem sessões" text="Não há treinos programados nesta semana."/>}
      </div>
    </Card>
  </div>;
}

function ModalityView({modality,items,selectedItem,week,weekStart,todayIso,canChange,savingSession,planId,onSelect,onRemove,onReorder,onAdd}:any){
  if(!items.length)return <Card><Empty title={`Sem ${modality} nesta semana`} text="Escolha outra modalidade ou avance para a próxima semana."/></Card>;

  return <div className="stack">
    <div className={`modality-session-tabs ${modality==="Corrida"?"running-session-cards":""}`}>
      {items.map((item:any)=>{
        const date=dayDate(weekStart,item.s.dayOfWeek);
        const isToday=date===todayIso;
        const isActive=selectedItem?.key===item.key;
        if(modality==="Corrida"){
          return <button key={item.key} className={`running-session-tab ${isActive?"active":""} ${isToday?"today":""}`} onClick={()=>onSelect(item)}>
            <div className="running-tab-head"><span>{DAY_LONG[item.s.dayOfWeek]}</span><strong>{fmtShortDate(date)}</strong></div>
            <div className="running-tab-icon">{modalityIcon(modality)}</div>
            <h3>{runningCardTitle(item.s)}</h3>
            <p>{runningCardDetail(item.s)}</p>
            <span className="running-kind">{runningTags(item.s.sessionType)[1]||"Corrida"}</span>
            {isToday&&<span className="running-today-badge">Treino de hoje</span>}
          </button>;
        }
        return <button key={item.key} className={`${isActive?"active":""} ${isToday?"today":""}`} onClick={()=>onSelect(item)}>
          <span>{modalityIcon(modality)}</span>
          <strong>{sessionTabLabel(item.s)}</strong>
          <small>{DAY_SHORT[item.s.dayOfWeek]} • {fmtShortDate(date)}{isToday?" • Hoje":""}</small>
        </button>;
      })}
    </div>

    {selectedItem&&<SessionDetail
      item={selectedItem}
      modality={modality}
      week={week}
      weekStart={weekStart}
      canChange={canChange}
      saving={savingSession===`${week}-${selectedItem.index}`}
      planId={planId}
      onRemove={(exerciseIndex:number)=>onRemove(selectedItem.index,exerciseIndex)}
      onReorder={(from:number,to:number)=>onReorder(selectedItem.index,from,to)}
      onAdd={(exercise:any)=>onAdd(selectedItem.index,exercise)}
    />}
  </div>;
}

function SessionDetail({item,modality,week,weekStart,canChange,saving,planId,onRemove,onReorder,onAdd}:any){
  const session=item.s;
  const date=dayDate(weekStart,session.dayOfWeek);

  if(modality==="Musculação"){
    return <StrengthSession
      session={session}
      date={date}
      timerKey={`rest-timer:${planId}:${week}:${session.dayOfWeek}:${item.index}`}
      canChange={canChange}
      saving={saving}
      onRemove={onRemove}
      onReorder={onReorder}
      onAdd={onAdd}
    />;
  }

  if(modality==="Corrida"){
    return <RunningSession session={session} date={date}/>;
  }

  if(modality==="HYROX"){
    return <HyroxSession session={session} date={date}/>;
  }

  return <GenericSportSession session={session} date={date}/>;
}

function StrengthSession({session,date,timerKey,canChange,saving,onRemove,onReorder,onAdd}:any){
  return <Card className="session-focus-card">
    <SessionHeader session={session} date={date}/>
    <RestTimer storageKey={timerKey}/>

    {session.exercises?.length
      ? <ExerciseList exercises={session.exercises} canChange={canChange} onRemove={onRemove} onReorder={onReorder}/>
      : <Empty title="Sem exercícios cadastrados" text="Esta sessão ainda não possui exercícios."/>}

    {canChange&&<ExerciseAdder onAdd={onAdd}/>}
    {saving&&<small className="session-saving">Salvando ajuste desta sessão…</small>}
  </Card>;
}

function RunningSession({session,date}:{session:any;date:string}){
  const exercise=session.exercises?.[0]||{};
  const distance=extractDistance(session)||runningFallbackDistance(session.sessionType);
  const target=extractTarget(session,exercise);
  const tags=runningTags(session.sessionType);

  return <div className="stack">
    <Card className="session-focus-card">
      <SessionHeader session={session} date={date}/>
      <div className="sport-metrics-grid">
        <SportMetric label="Distância" value={distance}/>
        <SportMetric label="Duração" value={exercise.durationMinutes?`${exercise.durationMinutes} min`:"Conforme sessão"}/>
        <SportMetric label="Velocidade / ritmo" value={target}/>
      </div>
      <div className="sport-tag-row">{tags.map(tag=><Pill key={tag}>{tag}</Pill>)}</div>
    </Card>

    <Card>
      <div className="eyebrow">PREPARAÇÃO ANTES DE CORRER</div>
      <h2>Entre no treino progressivamente</h2>
      <ol className="session-guidance">
        <li>Mobilidade de tornozelo: 10 repetições por lado.</li>
        <li>Caminhada nos calcanhares: 2 × 20–30 s.</li>
        <li>Panturrilha leve: 1–2 × 12–15.</li>
        <li>Marcha/skipping leve: 30–60 s.</li>
        <li>Caminhada ou trote fácil: 3–5 min.</li>
        <li>Nos tiros: 2–4 acelerações progressivas de 15–20 s, se estiver sem dor relevante.</li>
      </ol>
    </Card>

    <Card>
      <div className="eyebrow">COMO AJUSTAR A CARGA</div>
      <h2>Use a resposta do corpo como referência</h2>
      <ul className="session-guidance load-guidance">
        <li><strong>Verde:</strong> desconforto leve e estável, sem mudar a passada: monitore e mantenha a sessão planejada.</li>
        <li><strong>Amarelo:</strong> desconforto aumentando durante ou depois do treino, ou mais perceptível no dia seguinte: reduza impacto, volume ou intensidade.</li>
        <li><strong>Vermelho:</strong> alteração da passada, inchaço, perda de força, articulação travando/falhando ou piora importante: interrompa o impacto e procure avaliação.</li>
      </ul>
    </Card>
  </div>;
}

function HyroxSession({session,date}:{session:any;date:string}){
  const exercises=session.exercises||[];
  return <div className="stack">
    <Card className="session-focus-card">
      <SessionHeader session={session} date={date}/>
      <div className="sport-metrics-grid">
        <SportMetric label="Formato" value={session.sessionType}/>
        <SportMetric label="Duração" value={totalDuration(exercises)}/>
        <SportMetric label="Foco" value={hyroxFocus(session.sessionType)}/>
      </div>
    </Card>

    <Card>
      <div className="eyebrow">ESTRUTURA DA SESSÃO</div>
      <h2>{session.sessionType}</h2>
      <div className="station-grid">
        {exercises.length?exercises.map((e:any,i:number)=><div className="station-card" key={`${e.name}-${i}`}>
          <strong>{e.name}</strong>
          <small>{[e.sets&&e.sets!=="1"?`${e.sets} séries`:"",e.reps&&e.reps!=="—"?e.reps:"",e.durationMinutes?`${e.durationMinutes} min`:""].filter(Boolean).join(" • ")}</small>
          {e.notes&&<p>{e.notes}</p>}
        </div>):<Empty title="Estrutura ainda não detalhada" text="A sessão HYROX aparecerá aqui com corrida, estações e blocos específicos quando definidos no plano."/>}
      </div>
    </Card>
  </div>;
}

function GenericSportSession({session,date}:{session:any;date:string}){
  return <div className="stack">
    <Card className="session-focus-card">
      <SessionHeader session={session} date={date}/>
      <div className="sport-metrics-grid">
        <SportMetric label="Modalidade" value={session.modality}/>
        <SportMetric label="Tipo" value={session.sessionType}/>
        <SportMetric label="Duração" value={totalDuration(session.exercises||[])}/>
      </div>
    </Card>
    <Card>
      <div className="eyebrow">DETALHES DO TREINO</div>
      <div className="generic-session-list">
        {(session.exercises||[]).map((e:any,i:number)=><div key={`${e.name}-${i}`}>
          <strong>{e.name}</strong>
          <small>{[e.sets&&e.sets!=="1"?`${e.sets} séries`:"",e.reps&&e.reps!=="—"?e.reps:"",e.durationMinutes?`${e.durationMinutes} min`:""].filter(Boolean).join(" • ")}</small>
          {e.notes&&<p>{e.notes}</p>}
        </div>)}
      </div>
    </Card>
  </div>;
}

function SessionHeader({session,date}:{session:any;date:string}){
  return <div className="session-detail-head">
    <div>
      <div className="eyebrow">{DAY_LONG[session.dayOfWeek]} • {fmtDate(date)}</div>
      <h2>{session.title||`${session.modality} • ${session.sessionType}`}</h2>
      <p>{cleanSessionDetails(session.details)}</p>
    </div>
    <Pill>{session.sessionType}</Pill>
  </div>;
}

function RestTimer({storageKey}:{storageKey:string}){
  type TimerState={valueAtReference:number;referenceAt:number|null;running:boolean;preset:number};
  const initial=():TimerState=>{
    try{
      const raw=localStorage.getItem(storageKey);
      if(raw)return JSON.parse(raw);
    }catch{}
    return {valueAtReference:90,referenceAt:null,running:false,preset:90};
  };

  const [state,setState]=useState<TimerState>(initial);
  const [clock,setClock]=useState(Date.now());

  useEffect(()=>{
    localStorage.setItem(storageKey,JSON.stringify(state));
  },[state,storageKey]);

  useEffect(()=>{
    if(!state.running)return;
    const id=window.setInterval(()=>setClock(Date.now()),250);
    return ()=>window.clearInterval(id);
  },[state.running]);

  function currentValue(base=state){
    if(!base.running||!base.referenceAt)return base.valueAtReference;
    return base.valueAtReference-Math.floor((Date.now()-base.referenceAt)/1000);
  }

  const value=state.running?state.valueAtReference-Math.floor((clock-(state.referenceAt||clock))/1000):state.valueAtReference;

  function preset(seconds:number){
    setClock(Date.now());
    setState({valueAtReference:seconds,referenceAt:Date.now(),running:true,preset:seconds});
  }
  function pause(){
    setState(s=>({ ...s,valueAtReference:currentValue(s),referenceAt:null,running:false }));
  }
  function play(){
    setClock(Date.now());
    setState(s=>({...s,referenceAt:Date.now(),running:true}));
  }
  function reset(){
    setState(s=>({valueAtReference:s.preset,referenceAt:null,running:false,preset:s.preset}));
  }
  function add30(){
    setClock(Date.now());
    setState(s=>{
      const next=currentValue(s)+30;
      return {...s,valueAtReference:next,referenceAt:s.running?Date.now():null};
    });
  }

  return <div className="rest-timer">
    <div>
      <small>Timer de descanso</small>
      <strong className={value<0?"negative":""}>{formatTimer(value)}</strong>
    </div>
    <div className="timer-presets">
      {[60,90,120].map(v=><button key={v} onClick={()=>preset(v)}>{v}s</button>)}
    </div>
    <div className="timer-actions">
      <button onClick={state.running?pause:play}>{state.running?"Parar":"▶ Play"}</button>
      <button onClick={reset}>Reiniciar</button>
      <button onClick={add30}>+30s</button>
    </div>
  </div>;
}

function ExerciseList({exercises,canChange,onRemove,onReorder}:{exercises:any[];canChange:boolean;onRemove:(index:number)=>void;onReorder:(from:number,to:number)=>void}){
  const drag=useRef<{from:number;current:number}|null>(null);

  function pointerDown(e:ReactPointerEvent<HTMLButtonElement>,index:number){
    if(!canChange)return;
    drag.current={from:index,current:index};
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.classList.add("is-reordering");
  }

  function pointerMove(e:ReactPointerEvent<HTMLButtonElement>){
    if(!drag.current)return;
    const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-exercise-index]");
    if(!el)return;
    const target=Number(el.dataset.exerciseIndex);
    if(Number.isNaN(target)||target===drag.current.current)return;
    onReorder(drag.current.current,target);
    drag.current.current=target;
  }

  function pointerUp(){
    drag.current=null;
    document.body.classList.remove("is-reordering");
  }

  return <div className={`exercise-table ${canChange?"reorderable":""}`}>
    <div className="exercise-table-header">
      {canChange&&<span/>}<span>Exercício</span><span>Séries × reps</span><span>Descanso / duração</span>{canChange&&<span/>}
    </div>
    {exercises.map((e:any,j:number)=><div className={`exercise-row ${canChange?"editable-row draggable-row":""}`} key={`${e.name}-${j}`} data-exercise-index={j}>
      {canChange&&<button className="drag-handle" aria-label={`Reordenar ${e.name}`} onPointerDown={ev=>pointerDown(ev,j)} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>⋮⋮</button>}
      <div><strong>{e.name}</strong><small>{e.notes}</small></div>
      <span>{e.sets} × {e.reps}</span>
      <span>{e.restSeconds?`${e.restSeconds}s`:e.durationMinutes?`${e.durationMinutes} min`:"—"}</span>
      {canChange&&<button className="remove-exercise" onClick={()=>onRemove(j)} aria-label={`Remover ${e.name}`}>×</button>}
    </div>)}
  </div>;
}

function ExerciseAdder({onAdd}:{onAdd:(exercise:any)=>void}){
  const [open,setOpen]=useState(false);
  const [name,setName]=useState("");
  const [sets,setSets]=useState("3");
  const [reps,setReps]=useState("8–12");
  const [rest,setRest]=useState("90");

  if(!open)return <button className="add-exercise-button" onClick={()=>setOpen(true)}>+ Adicionar exercício</button>;

  return <div className="exercise-adder">
    <input value={name} onChange={e=>setName(e.target.value)} placeholder="Ex.: Hack"/>
    <input value={sets} onChange={e=>setSets(e.target.value)} placeholder="Séries"/>
    <input value={reps} onChange={e=>setReps(e.target.value)} placeholder="Reps"/>
    <input value={rest} onChange={e=>setRest(e.target.value)} inputMode="numeric" placeholder="Descanso (s)"/>
    <div className="exercise-adder-actions">
      <Button variant="secondary" onClick={()=>setOpen(false)}>Cancelar</Button>
      <Button onClick={()=>{
        if(!name.trim())return;
        onAdd({name:name.trim(),sets:sets||"3",reps:reps||"8–12",durationMinutes:0,restSeconds:Number(rest)||0,notes:"Adicionado para esta sessão."});
        setName("");setOpen(false);
      }}>Adicionar</Button>
    </div>
  </div>;
}

function SportMetric({label,value}:{label:string;value:string}){
  return <div className="sport-metric"><small>{label}</small><strong>{value||"—"}</strong></div>;
}

function localTodayIso(){
  const parts=new Intl.DateTimeFormat("en-US",{
    timeZone:"America/Sao_Paulo",
    year:"numeric",
    month:"2-digit",
    day:"2-digit"
  }).formatToParts(new Date());
  const part=(type:string)=>parts.find(x=>x.type===type)?.value||"";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
function isoDayFromIso(iso:string){
  const day=new Date(`${iso}T12:00:00Z`).getUTCDay();
  return day===0?7:day;
}
function runningCardTitle(session:any){
  if(/tiro|interval|qualidade|veloc/i.test(session.sessionType))return "Tiros / qualidade";
  if(/longão/i.test(session.sessionType))return "Longão";
  if(/ritmo|tempo/i.test(session.sessionType))return "Rodagem / ritmo";
  if(/rodagem/i.test(session.sessionType))return "Rodagem";
  return session.sessionType||"Corrida";
}
function runningCardDetail(session:any){
  const exercise=session.exercises?.[0];
  return extractDistance(session)
    || exercise?.name
    || cleanSessionDetails(session.details)
    || "Sessão de corrida";
}

function sessionKey(session:any,index:number){
  return `${session.dayOfWeek}:${index}:${session.modality}:${session.sessionType}`;
}
function sessionTabLabel(session:any){
  if(session.modality==="Musculação")return session.sessionType;
  return session.sessionType||session.modality;
}
function modalityIcon(modality:string){
  const icons:Record<string,string>={
    "Musculação":"🏋️",
    "Corrida":"🏃",
    "HYROX":"🔥",
    "Futebol":"⚽",
    "Vôlei":"🏐",
    "Natação":"🏊",
    "Ciclismo":"🚴",
    "Triatlo":"🏊‍♂️",
    "Funcional":"⚡",
    "Calistenia":"🤸",
    "Lutas":"🥊",
    "Pilates":"🧘",
    "Descanso":"😴",
  };
  return icons[modality]||"🏅";
}
function compactSession(session:any){
  if(session.modality==="Musculação")return session.sessionType.replace("Full Body ","FB ");
  if(session.modality==="Descanso")return "Descanso";
  return session.sessionType||session.modality;
}
function sundayOf(dateText:string){
  const d=new Date(`${dateText.slice(0,10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate()-d.getUTCDay());
  return d.toISOString().slice(0,10);
}
function addDays(dateText:string,days:number){
  const d=new Date(`${dateText.slice(0,10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
function dayDate(weekStart:string,dayOfWeek:number){
  return addDays(weekStart,dayOfWeek===7?0:dayOfWeek);
}
function fmtDate(iso:string){
  const [y,m,d]=iso.slice(0,10).split("-");
  return `${d}/${m}/${y}`;
}
function fmtShortDate(iso:string){
  const [,m,d]=iso.slice(0,10).split("-");
  return `${d}/${m}`;
}
function cleanSummary(value:string){
  return value
    .replace(/^Rascunho de /i,"Plano de ")
    .replace(/\bconstancia\b/gi,"constância")
    .replace(/\bsaude\b/gi,"saúde")
    .replace(/\bmusculo\b/gi,"músculo")
    .replace(/\bmusculos\b/gi,"músculos");
}
function cleanSessionDetails(value:string){
  return String(value||"")
    .replace(/Rascunho automático;?\s*/gi,"")
    .replace(/ajustar conforme execução e reavaliação\.?/gi,"Ajuste a execução conforme sua resposta ao treino.");
}
function extractDistance(session:any){
  const text=`${session.details||""} ${(session.exercises||[]).map((e:any)=>`${e.name} ${e.notes}`).join(" ")}`;
  if(/tiro|interval|veloc/i.test(session.sessionType||"")){
    const interval=text.match(/(\d+(?:[–-]\d+)?\s*[×x]\s*\d+(?:[.,]\d+)?\s*(?:m|km))/i);
    if(interval)return interval[1].replace(/x/i,"×").replace(".",",");
  }
  const range=text.match(/(\d+(?:[.,]\d+)?(?:[–-]\d+(?:[.,]\d+)?)?)\s*km/i);
  return range?`${range[1].replaceAll(".",",")} km`:"";
}
function runningFallbackDistance(type:string){
  if(/longão/i.test(type))return "Longa distância";
  if(/tiro|interval/i.test(type))return "Blocos intervalados";
  if(/rodagem/i.test(type))return "Conforme o ciclo";
  return "Conforme sessão";
}
function extractTarget(session:any,exercise:any){
  const text=`${exercise?.reps||""} ${exercise?.notes||""} ${session.details||""}`;
  const pace=text.match(/(\d+:\d{2}\s*\/?\s*km)/i);
  if(pace)return pace[1];
  if(/leve|rodagem|longão|regener/i.test(session.sessionType))return "Z2 / confortável";
  if(/tiro|interval|veloc/i.test(session.sessionType))return "Forte controlado";
  if(/ritmo|tempo/i.test(session.sessionType))return "Ritmo sustentado";
  return "Conforme avaliação";
}
function runningTags(type:string){
  if(/tiro|interval|veloc/i.test(type))return ["Corrida","Velocidade","Potência"];
  if(/longão/i.test(type))return ["Corrida","Resistência","Endurance"];
  if(/ritmo|tempo/i.test(type))return ["Corrida","Ritmo","Resistência"];
  return ["Corrida","Base aeróbia","Resistência"];
}
function totalDuration(exercises:any[]){
  const total=exercises.reduce((sum,e)=>sum+Number(e.durationMinutes||0),0);
  return total?`${total} min`:"Conforme sessão";
}
function hyroxFocus(type:string){
  if(/estaç/i.test(type))return "Técnica";
  if(/força/i.test(type))return "Força específica";
  if(/simulado/i.test(type))return "Performance";
  if(/corrida/i.test(type))return "Corrida em fadiga";
  return "Híbrido";
}
function formatTimer(seconds:number){
  const negative=seconds<0;
  const abs=Math.abs(seconds);
  const min=Math.floor(abs/60);
  const sec=abs%60;
  return `${negative?"-":""}${String(min).padStart(2,"0")}:${String(sec).padStart(2,"0")}`;
}
