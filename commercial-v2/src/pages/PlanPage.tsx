import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Button, Card, Empty, Field, Pill, Shell } from "../components";
import { get, post, put } from "../lib/api";
import { navigate } from "../lib/router";
import { useAuth } from "../lib/auth";
import { cyclePhases } from "../lib/cycle-phases";
import { MUSCLE_GROUPS, REP_OPTIONS, REST_OPTIONS, SET_OPTIONS, restLabel } from "../lib/exercise-library";

const DAY_SHORT=["","SEG","TER","QUA","QUI","SEX","SÁB","DOM"];
const DAY_LONG=["","Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
const CALENDAR_ORDER=[7,1,2,3,4,5,6];
const calendarPos=(day:number)=>Number(day)===7?0:Number(day);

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
  const [loadingPlan,setLoadingPlan]=useState(true);
  const [durationWeeks,setDurationWeeks]=useState(12);
  const [objective,setObjective]=useState("");
  const [week,setWeek]=useState(requestedWeek);
  const [activeTab,setActiveTab]=useState(requestedModality||"Semana");
  const [activeSessionKey,setActiveSessionKey]=useState("");
  const [message,setMessage]=useState("");
  const [savingSession,setSavingSession]=useState("");
  const [versions,setVersions]=useState<any[]>([]);
  const [restoringVersion,setRestoringVersion]=useState("");
  const [dirty,setDirty]=useState(false);
  const [saveState,setSaveState]=useState<""|"saving"|"saved"|"error">("");
  const latestPlan=useRef<any>(null);
  const pendingSave=useRef(false);
  const [athleteName,setAthleteName]=useState("");

  useEffect(()=>{
    if(!athleteId||!viewingAnotherAthlete)return;
    get<any>(`/api/evolution?athleteUserId=${encodeURIComponent(athleteId)}`)
      .then(d=>setAthleteName([d.athlete?.firstName,d.athlete?.lastName].filter(Boolean).join(" ")))
      .catch(()=>{});
  },[athleteId]);

  async function load(){
    const query=athleteId?`?athleteUserId=${encodeURIComponent(athleteId)}`:"";
    try{
      const d=await get<any>(`/api/plans/latest${query}`);
      setPlan(d.plan);
      if(d.plan?.id&&athleteId){
        try{
          const history=await get<any>(`/api/plans/${d.plan.id}/versions`);
          setVersions(history.versions||[]);
        }catch{setVersions([])}
      }else{
        setVersions([]);
      }
    }catch(err){setMessage((err as Error).message)}finally{
      setLoadingPlan(false);
    }
  }

  useEffect(()=>{void load()},[]);

  function generate(){if(athleteId)navigate(`/app/manual-plan?athlete=${encodeURIComponent(athleteId)}`)}

  async function approve(){
    if(!plan?.id)return;
    try{
      if(dirty||pendingSave.current)await autosave();
      await post(`/api/plans/${plan.id}/approve`,{});
      setMessage("Plano aprovado e liberado para o atleta.");
      await load();
    }catch(err){setMessage((err as Error).message)}
  }

  // Salvamento automático: cada ajuste do Personal é gravado sozinho, sem botão "salvar".
  async function autosave(){
    const current=latestPlan.current;
    if(!current?.id||!current?.content)return;
    pendingSave.current=false;
    setSaveState("saving");
    try{
      const result=await put<any>(`/api/plans/${current.id}/content`,{content:current.content});
      setPlan((p:any)=>p?{...p,version_status:result.status,current_version_id:result.versionId,version_number:result.versionNumber}:p);
      setDirty(false);
      setSaveState("saved");
    }catch(err){
      pendingSave.current=true;
      setSaveState("error");
      setMessage((err as Error).message);
    }
  }

  useEffect(()=>{latestPlan.current=plan},[plan]);
  useEffect(()=>{
    if(!dirty)return;
    pendingSave.current=true;
    const timer=window.setTimeout(()=>{void autosave()},700);
    return ()=>window.clearTimeout(timer);
  },[plan?.content,dirty]);
  // Ao sair da tela com algo pendente, grava antes.
  useEffect(()=>()=>{if(pendingSave.current)void autosave()},[]);

  async function restoreVersion(version:any){
    if(!plan?.id||restoringVersion)return;
    if(!window.confirm(`Restaurar a versão ${version.version_number} para revisão? A versão atual continuará preservada.`))return;
    try{
      setRestoringVersion(version.id);
      setMessage(`Restaurando versão ${version.version_number}…`);
      await post(`/api/plans/${plan.id}/versions/${version.id}/restore`,{});
      await load();
      setMessage(`Versão ${version.version_number} restaurada. Revise e clique em Aprovar e liberar.`);
    }catch(err){setMessage((err as Error).message)}
    finally{setRestoringVersion("")}
  }

  const content=plan?.content;
  const selected=content?.weeks?.find((w:any)=>Number(w.weekNumber)===week);
  const sessionItems=(selected?.sessions||[]).map((s:any,index:number)=>({s,index,key:sessionKey(s,index)}))
    .sort((a:any,b:any)=>calendarPos(a.s.dayOfWeek)-calendarPos(b.s.dayOfWeek)||a.index-b.index)
    .map((item:any,_:number,all:any[])=>{
      const sameDay=all.filter((x:any)=>Number(x.s.dayOfWeek)===Number(item.s.dayOfWeek)&&x.s.modality===item.s.modality&&x.s.modality!=="Descanso");
      const dayTotal=all.filter((x:any)=>Number(x.s.dayOfWeek)===Number(item.s.dayOfWeek)&&x.s.modality!=="Descanso").length;
      return {...item,dayOrder:sameDay.indexOf(item)+1,dayCount:sameDay.length,dayTotal};
    });
  const modalities=Array.from(new Set(
    sessionItems
      .map(({s}:any)=>s.modality)
      .filter((m:string)=>m&&m!=="Descanso")
  )) as string[];

  const phases=content?cyclePhases(content):[];
  const phase=phases.find((p:any)=>week>=Number(p.startWeek)&&week<=Number(p.endWeek));
  const cycleStart=sundayOf(plan?.start_date||String(plan?.created_at||new Date().toISOString()).slice(0,10));
  const weekStart=addDays(cycleStart,(week-1)*7);
  const weekEnd=addDays(weekStart,6);
  const todayIso=localTodayIso();
  const todayDay=isoDayFromIso(todayIso);
  const isCurrentWeek=todayIso>=weekStart&&todayIso<=weekEnd;

  const ownPlan=!viewingAnotherAthlete;
  const professionalEditable=!!content&&viewingAnotherAthlete&&!readOnly&&canApprove;
  const sessionCustomizable=!!content&&!readOnly&&ownPlan;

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

  if(loadingPlan)return <Shell title={viewingAnotherAthlete?"Plano do aluno":"Treino"}><div className="training-loading"><div className="loader"/><strong>Abrindo seu treino…</strong><small>Carregando o ciclo atual</small></div></Shell>;

  function updateSession(sessionIndex:number,updater:(session:any)=>any){
    setPlan((current:any)=>{
      const clone=structuredClone(current);
      const target=clone.content.weeks.find((w:any)=>Number(w.weekNumber)===week);
      const before=target.sessions[sessionIndex];
      const next=updater(before);
      target.sessions[sessionIndex]=next;
      if(viewingAnotherAthlete){
        // Prescrição do Personal: o mesmo treino vale desta semana em diante.
        for(const w of clone.content.weeks){
          if(Number(w.weekNumber)<=week)continue;
          const same=w.sessions?.[sessionIndex];
          if(same&&Number(same.dayOfWeek)===Number(before.dayOfWeek)&&same.modality===before.modality&&same.sessionType===before.sessionType){
            w.sessions[sessionIndex]={...structuredClone(next),dayOfWeek:same.dayOfWeek};
          }
        }
      }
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
      const savedMessage="Ajuste salvo para esta sessão.";
      setMessage(savedMessage);
      window.setTimeout(()=>setMessage(current=>current===savedMessage?"":current),1800);
    }catch(err){
      setMessage((err as Error).message);
    }finally{
      setSavingSession("");
    }
  }

  function mutateSession(sessionIndex:number,updater:(session:any)=>any){
    const current=currentSession(sessionIndex);
    if(!current)return;
    if(viewingAnotherAthlete)setDirty(true);
    const next=updater(structuredClone(current));
    updateSession(sessionIndex,()=>next);
    void persistPublishedSession(sessionIndex,next);
  }

  function removeExercise(sessionIndex:number,exerciseIndex:number){
    const exercise=currentSession(sessionIndex)?.exercises?.[exerciseIndex];
    const label=exercise?.name?`"${exercise.name}"`:"este exercício";
    if(!window.confirm(`Remover ${label} deste treino?`))return;
    mutateSession(sessionIndex,s=>({...s,exercises:(s.exercises||[]).filter((_:any,i:number)=>i!==exerciseIndex)}));
  }

  // Personal: transformar o dia em descanso, voltar a treinar ou remover um treino repetido,
  // desta semana em diante.
  function changeDayFromWeek(sessionIndex:number,mode:"rest"|"train"|"remove"){
    const before=currentSession(sessionIndex);
    if(!before)return;
    const dayLabel=DAY_LONG[before.dayOfWeek]?.toLowerCase();
    if(mode==="rest"&&!window.confirm(`Deixar ${dayLabel} como dia de descanso desta semana em diante? Os exercícios deste dia saem da ficha.`))return;
    if(mode==="remove"&&!window.confirm(`Remover este treino de ${dayLabel} desta semana em diante?`))return;
    setDirty(true);
    setPlan((current:any)=>{
      const clone=structuredClone(current);
      for(const w of clone.content.weeks){
        if(Number(w.weekNumber)<week)continue;
        const list:any[]=w.sessions||[];
        if(mode==="remove"){
          const same=list[sessionIndex];
          const isCurrent=Number(w.weekNumber)===week;
          if(same&&(isCurrent||(Number(same.dayOfWeek)===Number(before.dayOfWeek)&&same.modality===before.modality&&same.sessionType===before.sessionType)))list.splice(sessionIndex,1);
          continue;
        }
        const first=list.findIndex((x:any)=>Number(x.dayOfWeek)===Number(before.dayOfWeek));
        const dayList=list.filter((x:any)=>Number(x.dayOfWeek)===Number(before.dayOfWeek));
        const kept=list.filter((x:any)=>Number(x.dayOfWeek)!==Number(before.dayOfWeek));
        // Ao virar descanso, guardamos a ficha do dia para "Virar treino" trazer de volta.
        const previous=dayList.flatMap((x:any)=>x.modality==="Descanso"?(x.previousSessions||[]):[x]);
        const replacement=mode==="rest"
          ?[{dayOfWeek:before.dayOfWeek,modality:"Descanso",sessionType:"Descanso",title:"Descanso",details:"Dia de descanso",exercises:[],previousSessions:previous}]
          :(previous.length?previous.map((x:any)=>structuredClone(x)):[{dayOfWeek:before.dayOfWeek,modality:"Musculação",sessionType:"ABC",title:"Musculação • ABC",details:"",exercises:[]}]);
        kept.splice(first<0?kept.length:Math.min(first,kept.length),0,...replacement);
        w.sessions=kept;
      }
      return clone;
    });
    if(mode==="rest"||mode==="remove"){setActiveTab("Semana");setActiveSessionKey("")}
    if(mode==="train"){setActiveTab("Musculação");setActiveSessionKey("")}
    setMessage(mode==="rest"?`${DAY_LONG[before.dayOfWeek]} ficou como descanso.`:mode==="train"?`${DAY_LONG[before.dayOfWeek]} voltou a ter treino${before.previousSessions?.some((x:any)=>x.exercises?.length)?", com a ficha que estava antes":". Adicione os exercícios"}.`:"Treino removido.");
  }

  // Aluno: marcar o dia como descanso (só esta semana) e desfazer.
  function athleteSetRest(sessionIndex:number){
    const s=currentSession(sessionIndex);
    if(!s)return;
    mutateSession(sessionIndex,x=>({dayOfWeek:x.dayOfWeek,modality:"Descanso",sessionType:"Descanso",title:"Descanso",details:"Descanso definido pelo aluno",exercises:[],previousSession:x}));
    setActiveTab("Semana");setActiveSessionKey("");
    setMessage(`${DAY_LONG[s.dayOfWeek]} ficou como descanso nesta semana.`);
  }
  function athleteMakeTrain(sessionIndex:number){
    const s=currentSession(sessionIndex);
    if(!s?.previousSession){setMessage("Este descanso foi definido pelo seu Personal.");return}
    mutateSession(sessionIndex,x=>structuredClone(x.previousSession));
    setMessage(`${DAY_LONG[s.dayOfWeek]} voltou a ter treino.`);
  }

  function addExercise(sessionIndex:number,exercise:any){
    mutateSession(sessionIndex,s=>({...s,exercises:[...(s.exercises||[]),exercise]}));
  }

  function reorderExercise(sessionIndex:number,from:number,to:number){
    if(from===to)return;
    if(viewingAnotherAthlete)setDirty(true);
    updateSession(sessionIndex,s=>{
      const exercises=[...(s.exercises||[])];
      const [moved]=exercises.splice(from,1);
      exercises.splice(to,0,moved);
      return {...s,exercises};
    });
  }

  function commitExerciseOrder(sessionIndex:number){
    const session=currentSession(sessionIndex);
    if(!session)return;
    void persistPublishedSession(sessionIndex,structuredClone(session));
  }

  function openSession(item:any){
    if(item.s.modality==="Descanso")return;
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
      <div className={`training-page-heading ${viewingAnotherAthlete?"professional":"athlete"}`}>
        <div>
          {viewingAnotherAthlete&&<div className="eyebrow">PRESCRIÇÃO DO ALUNO</div>}
          <h1 className="training-plan-title">{viewingAnotherAthlete?(athleteName||"Aluno"):"Treinos"}</h1>
          {!viewingAnotherAthlete&&content&&<p className="training-plan-subtitle">Full Body + corrida • meta 21,1 km</p>}
        </div>
      </div>

      {message&&<div className="info-box">{message}</div>}

      {!content
        ? <Card>
            {viewingAnotherAthlete
              ? <>
                  <Empty title="Nenhum treino prescrito" text="Defina o ciclo depois de registrar a avaliação e a rotina do aluno."/>
                  {!readOnly&&<div className="stack top-space">
                    <div className="form-grid">
                      <Field label="Duração do ciclo"><select value={durationWeeks} onChange={e=>setDurationWeeks(Number(e.target.value))}><option value={4}>4 semanas</option><option value={8}>8 semanas</option><option value={12}>12 semanas</option><option value={16}>16 semanas</option></select></Field>
                      <Field label="Objetivo"><input value={objective} onChange={e=>setObjective(e.target.value)} placeholder="Ex.: meia maratona, força, hipertrofia…"/></Field>
                    </div>
                    <Button onClick={generate}>Montar rascunho do treino</Button>
                  </div>}
                </>
              : <Empty title="Aguardando prescrição" text="Seu Personal cria e libera o treino. Quando houver um ciclo ativo, ele aparecerá aqui."/>}
          </Card>
        : <>
          <Card className="training-cycle-card">
            <div className="training-cycle-top">
              <button onClick={()=>setWeek(w=>Math.max(1,w-1))} aria-label="Semana anterior">‹</button>
              <div>
                {viewingAnotherAthlete&&<span className="training-cycle-name">{displayPlanTitle(plan?.title)||"Ciclo de treinamento"}</span>}
                <strong>Semana {week}/{content.durationWeeks} • {phase?.name||"Ciclo atual"}</strong>
                <small>{fmtDate(weekStart)} a {fmtDate(weekEnd)}</small>
              </div>
              <button onClick={()=>setWeek(w=>Math.min(content.durationWeeks,w+1))} aria-label="Próxima semana">›</button>
            </div>
          </Card>

          {professionalEditable&&<Card className="professional-plan-actions">
            <div className="plan-status-line">
              <Pill active={plan?.version_status==="PUBLISHED"&&!dirty}>{plan?.version_status==="PUBLISHED"&&!dirty?"✓ Liberado para o aluno":"Ajustes ainda não liberados"}</Pill>
              <small className={`plan-save-state ${saveState}`}>{dirty||saveState==="saving"?"Salvando…":saveState==="error"?"Não foi possível salvar. Tente de novo.":saveState==="saved"?"✓ Salvo automaticamente":""}</small>
            </div>
            <p className="muted">{plan?.version_status==="PUBLISHED"&&!dirty?"Seus ajustes são salvos sozinhos e só chegam ao aluno quando você liberar de novo.":"Tudo o que você muda é salvo sozinho. O aluno só vê depois que você liberar."}</p>
            {(dirty||plan?.version_status!=="PUBLISHED")&&canApprove&&<div className="plan-action-row">
              <Button onClick={approve}>Aprovar e liberar</Button>
            </div>}

            {versions.length>1&&<details className="plan-version-history">
              <summary>Histórico de versões</summary>
              <div className="version-list">
                {versions.map((version:any)=><div className="version-row" key={version.id}>
                  <div className="grow">
                    <strong>Versão {version.version_number}{version.id===plan.current_version_id?" • Atual":""}</strong>
                    <small>{planVersionLabel(version.status)} • {formatVersionDate(version.created_at)}</small>
                  </div>
                  {version.id!==plan.current_version_id&&<Button variant="secondary" disabled={!!restoringVersion} onClick={()=>void restoreVersion(version)}>
                    {restoringVersion===version.id?"Restaurando…":"Restaurar"}
                  </Button>}
                </div>)}
              </div>
            </details>}
          </Card>}

          <div className={`training-primary-tabs ${modalities.length+1>4?"many-tabs":""}`}>
            <button className={activeTab==="Semana"?"active":""} onClick={()=>setActiveTab("Semana")}>Semana</button>
            {modalities.map(modality=><button key={modality} className={activeTab===modality?"active":""} onClick={()=>{
              setActiveTab(modality);
              const modalitySessions=sessionItems.filter(({s}:any)=>s.modality===modality);
              const first=
                (isCurrentWeek?modalitySessions.find(({s}:any)=>Number(s.dayOfWeek)===todayDay):null)
                || modalitySessions.find(({s}:any)=>Number(s.dayOfWeek)>todayDay)
                || modalitySessions[0];
              if(first)setActiveSessionKey(first.key);
            }}>{tabLabel(modality)}</button>)}
          </div>

          {activeTab==="Semana"
            ? <WeekOverview
                week={week}
                weekStart={weekStart}
                sessions={sessionItems}
                todayIso={todayIso}
                onOpenSession={openSession}
                professional={professionalEditable}
                onMakeTrain={professionalEditable?(index:number)=>changeDayFromWeek(index,"train"):sessionCustomizable?(index:number)=>athleteMakeTrain(index):undefined}
              />
            : <ModalityView
                modality={activeTab}
                items={modalityItems}
                selectedItem={selectedItem}
                week={week}
                weekStart={weekStart}
                canChange={sessionCustomizable||professionalEditable}
                canAdd={professionalEditable}
                savingSession={savingSession}
                planId={plan.id}
                todayIso={todayIso}
                onSelect={(item:any)=>setActiveSessionKey(item.key)}
                onRemove={(sessionIndex:number,exerciseIndex:number)=>removeExercise(sessionIndex,exerciseIndex)}
                onReorder={(sessionIndex:number,from:number,to:number)=>reorderExercise(sessionIndex,from,to)}
                onReorderCommit={(sessionIndex:number)=>commitExerciseOrder(sessionIndex)}
                onAdd={(sessionIndex:number,exercise:any)=>addExercise(sessionIndex,exercise)}
                onSetRest={professionalEditable?(sessionIndex:number)=>changeDayFromWeek(sessionIndex,"rest"):sessionCustomizable?(sessionIndex:number)=>athleteSetRest(sessionIndex):undefined}
                onRemoveSession={professionalEditable?(sessionIndex:number)=>changeDayFromWeek(sessionIndex,"remove"):undefined}
              />}

          {readOnly&&<div className="info-box">Você está revisando a solicitação. Aceite o vínculo para fazer alterações profissionais.</div>}


          {viewingAnotherAthlete&&!readOnly&&<details className="new-cycle-details">
            <summary>Criar novo ciclo para o aluno</summary>
            <Card>
              <div className="form-grid"><Field label="Duração"><select value={durationWeeks} onChange={e=>setDurationWeeks(Number(e.target.value))}><option value={4}>4 semanas</option><option value={8}>8 semanas</option><option value={12}>12 semanas</option><option value={16}>16 semanas</option></select></Field><Field label="Objetivo"><input value={objective} onChange={e=>setObjective(e.target.value)} placeholder="Ex.: meia maratona, força, hipertrofia…"/></Field></div>
              <Button onClick={generate}>Montar novo ciclo</Button>
            </Card>
          </details>}
        </>}
    </div>
  </Shell>;
}

// Rola o calendário para que o dia de hoje seja o primeiro visível.
function useScrollToToday(deps:any[]){
  const ref=useRef<HTMLDivElement|null>(null);
  useEffect(()=>{
    const el=ref.current;
    const today=el?.querySelector<HTMLElement>('[data-today="1"]');
    if(el&&today)el.scrollLeft+=today.getBoundingClientRect().left-el.getBoundingClientRect().left-2;
  },deps);
  return ref;
}

function WeekOverview({weekStart,sessions,todayIso,onOpenSession,onMakeTrain,professional}:{week:number;weekStart:string;sessions:any[];todayIso:string;onOpenSession:(item:any)=>void;onMakeTrain?:(index:number)=>void;professional?:boolean}){
  const calendarRef=useScrollToToday([weekStart,todayIso]);
  return <div className="stack">
    <Card>
      <div className="eyebrow">CALENDÁRIO DA SEMANA</div>
      <div className="training-week-calendar" ref={calendarRef}>
        {CALENDAR_ORDER.map(dayNumber=>{
          const date=dayDate(weekStart,dayNumber);
          const isToday=date===todayIso;
          const daySessions=sessions.filter(({s}:any)=>Number(s.dayOfWeek)===dayNumber);
          const actionable=daySessions.find(({s}:any)=>s.modality!=="Descanso")||daySessions[0];
          return <button key={dayNumber} data-today={isToday?"1":undefined} className={`training-calendar-day ${actionable?"has-session":""} ${isToday?"today":""}`} onClick={()=>actionable&&onOpenSession(actionable)}>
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
        {sessions.length?CALENDAR_ORDER.map((dayNumber:number)=>{
          const dayItems=sessions.filter((x:any)=>Number(x.s.dayOfWeek)===dayNumber);
          if(!dayItems.length)return null;
          const training=dayItems.filter((x:any)=>x.s.modality!=="Descanso");
          const date=dayDate(weekStart,dayNumber);
          const isToday=date===todayIso;
          if(!training.length)return <div key={dayNumber} className={`training-week-row rest ${isToday?"today":""}`}>
            <span className="training-week-row-icon">😴</span>
            <div className="grow">
              <div className="training-row-title"><strong>{DAY_LONG[dayNumber]} • Descanso</strong>{isToday&&<Pill active>Hoje</Pill>}</div>
              <small>{fmtDate(date)} • Dia de recuperação</small>
            </div>
            {onMakeTrain&&(professional||dayItems[0].s.previousSession)&&<button type="button" className="rest-to-train" onClick={()=>onMakeTrain(dayItems[0].index)}>Virar treino</button>}
          </div>;
          const mods=Array.from(new Set(training.map((x:any)=>x.s.modality))) as string[];
          const title=<div className="training-row-title"><strong>{DAY_LONG[dayNumber]} • {mods.join(" + ")}</strong>{isToday&&<Pill active>Hoje</Pill>}</div>;
          if(training.length===1)return <button key={dayNumber} className={`training-week-row ${isToday?"today":""}`} onClick={()=>onOpenSession(training[0])}>
            <span className="training-week-row-icon">{modalityIcon(training[0].s.modality)}</span>
            <div className="grow">{title}<small>{fmtDate(date)} • {training[0].s.sessionType}</small></div>
            <span>›</span>
          </button>;
          return <div key={dayNumber} className={`training-week-row multi ${isToday?"today":""}`}>
            <span className="training-week-row-icon">{modalityIcon(training[0].s.modality)}</span>
            <div className="grow">{title}<small>{fmtDate(date)} • {training.length} treinos</small>
              <div className="training-day-chips">{training.map((x:any)=><button type="button" key={x.key} onClick={()=>onOpenSession(x)}>{modalityIcon(x.s.modality)} {x.s.modality==="Musculação"?x.s.sessionType:x.s.modality}{x.dayCount>1&&x.s.modality==="Musculação"?` • treino ${x.dayOrder}`:""} ›</button>)}</div>
            </div>
          </div>;
        }):<Empty title="Semana sem sessões" text="Não há treinos programados nesta semana."/>}
      </div>
    </Card>
  </div>;
}

function ModalityView({modality,items,selectedItem,week,weekStart,todayIso,canChange,canAdd,savingSession,planId,onSelect,onRemove,onReorder,onReorderCommit,onAdd,onSetRest,onRemoveSession}:any){
  const stripRef=useScrollToToday([weekStart,todayIso,modality]);
  if(!items.length)return <Card><Empty title={`Sem ${modality} nesta semana`} text="Escolha outra modalidade ou avance para a próxima semana."/></Card>;

  return <div className={`stack modality-view modality-${String(modality).toLowerCase().replace(/[^a-z0-9]+/g,"-")}`}>
    <div className="modality-day-strip" ref={stripRef}>
      {CALENDAR_ORDER.map((dayNumber:number)=>{
        const dayItems=items.filter((x:any)=>Number(x.s.dayOfWeek)===dayNumber);
        if(!dayItems.length)return null;
        const date=dayDate(weekStart,dayNumber);
        const isToday=date===todayIso;
        const hasActive=dayItems.some((x:any)=>x.key===selectedItem?.key);
        return <div key={dayNumber} data-today={isToday?"1":undefined} className={`modality-day-card ${hasActive?"active":""} ${isToday?"today":""}`}>
          <div className="modality-day-head">
            <span>{DAY_SHORT[dayNumber]}</span>
            <strong>{fmtShortDate(date)}</strong>
            {isToday&&<em>Hoje</em>}
          </div>
          <div className={`modality-day-sessions ${dayItems.length>1?"multi":""}`}>
            {dayItems.map((item:any)=><button type="button" key={item.key} className={selectedItem?.key===item.key?"active":""} onClick={()=>onSelect(item)}>
              <span className="modality-day-icon">{modalityIcon(modality)}</span>
              <strong>{modality==="Corrida"?runningCardTitle(item.s):sessionTabLabel(item.s)}</strong>
              <small>{dayItems.length>1?`Treino ${item.dayOrder} • `:""}{modality==="Corrida"?(runningCardDetail(item.s)||"Corrida"):`${item.s.exercises?.length||0} exercícios`}</small>
            </button>)}
          </div>
        </div>;
      })}
    </div>

    {selectedItem&&<SessionDetail
      item={selectedItem}
      modality={modality}
      week={week}
      weekStart={weekStart}
      canChange={canChange}
      canAdd={canAdd}
      saving={savingSession===`${week}-${selectedItem.index}`}
      planId={planId}
      onRemove={(exerciseIndex:number)=>onRemove(selectedItem.index,exerciseIndex)}
      onReorder={(from:number,to:number)=>onReorder(selectedItem.index,from,to)}
      onReorderCommit={()=>onReorderCommit(selectedItem.index)}
      onAdd={(exercise:any)=>onAdd(selectedItem.index,exercise)}
      onSetRest={onSetRest?()=>onSetRest(selectedItem.index):undefined}
      onRemoveSession={onRemoveSession&&selectedItem.dayTotal>1?()=>onRemoveSession(selectedItem.index):undefined}
      dayLabel={selectedItem.dayCount>1?`Treino ${selectedItem.dayOrder} de ${selectedItem.dayCount} neste dia`:""}
    />}
  </div>;
}

function SessionDetail({item,modality,week,weekStart,canChange,canAdd,saving,planId,onRemove,onReorder,onReorderCommit,onAdd,onSetRest,onRemoveSession,dayLabel}:any){
  const session=item.s;
  const date=dayDate(weekStart,session.dayOfWeek);

  if(modality==="Musculação"){
    return <StrengthSession
      session={session}
      date={date}
      timerKey={`rest-timer:${planId}:${week}:${session.dayOfWeek}:${item.index}`}
      canChange={canChange}
      canAdd={canAdd}
      saving={saving}
      onRemove={onRemove}
      onReorder={onReorder}
      onReorderCommit={onReorderCommit}
      onAdd={onAdd}
      onSetRest={onSetRest}
      onRemoveSession={onRemoveSession}
      dayLabel={dayLabel}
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

function StrengthSession({session,date,timerKey,canChange,canAdd,saving,onRemove,onReorder,onReorderCommit,onAdd,onSetRest,onRemoveSession,dayLabel}:any){
  const [editing,setEditing]=useState(false);

  return <div className="stack strength-execution-view">
    <RestTimer key={timerKey} storageKey={timerKey} sessionLabel={session.sessionType}/>
    <Card className={`strength-sheet ${editing?"editing":""}`}>
      <div className="strength-sheet-head">
        <div className="strength-sheet-title">
          <div className="eyebrow">{DAY_LONG[session.dayOfWeek]} • {fmtDate(date)}</div>
          <h2>🔵 {session.sessionType}</h2>
          {dayLabel&&<small className="strength-day-label">{dayLabel}</small>}
        </div>
        {canChange&&<button
          type="button"
          className={`exercise-edit-button ${editing?"editing":""}`}
          aria-pressed={editing}
          onClick={()=>setEditing(value=>!value)}
        >{editing?"✓ Concluir edição":"✎ Editar ficha"}</button>}
      </div>

      {session.exercises?.length
        ? <ExerciseList
            exercises={session.exercises}
            canChange={canChange}
            editing={editing}
            onRemove={onRemove}
            onReorder={onReorder}
            onReorderCommit={onReorderCommit}
          />
        : <Empty title="Sem exercícios cadastrados" text="Esta sessão ainda não possui exercícios."/>}

      {canAdd&&editing&&<ExerciseAdder onAdd={onAdd}/>}
      {!canAdd&&canChange&&onSetRest&&!session.exercises?.length&&<div className="day-kind-row athlete">
        <p className="muted">Sem exercícios para hoje? Marque o dia como descanso e ele aparece assim na sua semana.</p>
        <Button onClick={onSetRest}>😴 Definir como descanso</Button>
      </div>}
      {canAdd&&editing&&(onSetRest||onRemoveSession)&&<div className="day-kind-row">
        <span className="field-label">Este dia</span>
        <div className="day-kind-actions">
          {onSetRest&&<Button variant="secondary" onClick={onSetRest}>😴 Virar descanso</Button>}
          {onRemoveSession&&<Button variant="secondary" onClick={onRemoveSession}>Remover este treino</Button>}
        </div>
      </div>}
      {saving&&<small className="session-saving">Salvando…</small>}
    </Card>
  </div>;
}

function RunningSession({session,date}:{session:any;date:string}){
  return <div className="stack running-reference-view">
    <Card className="pre-run-card">
      <h2>🏃 Protocolo pré-corrida • 6–8 min</h2>
      <ol className="session-guidance">
        <li>Mobilidade de tornozelo: 10 repetições por lado.</li>
        <li>Caminhada nos calcanhares: 2 × 20–30 s.</li>
        <li>Panturrilha leve: 1–2 × 12–15.</li>
        <li>Marcha/skipping leve: 30–60 s.</li>
        <li>Caminhada/trote fácil: 3–5 min.</li>
        <li>Nos tiros: 2–4 acelerações progressivas de 15–20 s, somente se estiver sem dor relevante.</li>
      </ol>
    </Card>
    <Card className="load-monitor-card">
      <h2>⚠️ Monitoramento de carga e dor</h2>
      <ul className="session-guidance load-guidance">
        <li><strong>Verde:</strong> dor leve e estável, sem mudar a passada: monitorar e manter a sessão.</li>
        <li><strong>Amarelo:</strong> dor aumentando durante/depois ou mais perceptível no dia seguinte: reduzir impacto, volume ou intensidade.</li>
        <li><strong>Vermelho:</strong> alteração da passada, inchaço, perda de força ou piora importante: interromper o impacto e buscar avaliação.</li>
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
    <Card className="generic-detail-card">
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

function SessionHeader({session,date,showDetails=true}:{session:any;date:string;showDetails?:boolean}){
  return <div className="session-detail-head">
    <div>
      <div className="eyebrow">{DAY_LONG[session.dayOfWeek]} • {fmtDate(date)}</div>
      <h2>{session.title||`${session.modality} • ${session.sessionType}`}</h2>
      {showDetails&&cleanSessionDetails(session.details)&&<p>{cleanSessionDetails(session.details)}</p>}
    </div>
    <Pill>{session.sessionType}</Pill>
  </div>;
}

function RestTimer({storageKey,sessionLabel}:{storageKey:string;sessionLabel:string}){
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

  return <div className="rest-timer pwa-style">
    <div className="rest-timer-top">
      <span className="rest-timer-title">⏱ Descanso • {sessionLabel}</span>
      <span className="rest-timer-status">{state.running?"Rodando":value===state.preset?"Pronto":"Pausado"}</span>
    </div>
    <div className="rest-timer-main">
      <strong className={`rest-display ${value<0?"negative":""}`}>{formatTimer(value)}</strong>
      <div className="rest-timer-controls">
        <div className="timer-presets">
          {[60,90,120].map(v=><button key={v} className={state.preset===v?"active":""} onClick={()=>preset(v)}>{v}s</button>)}
        </div>
        <div className="timer-actions">
          <button className="primary" onClick={state.running?pause:play}>{state.running?"Parar":"▶ Play"}</button>
          <button onClick={reset}>Reiniciar</button>
          <button className="add" onClick={add30}>+30s</button>
        </div>
      </div>
    </div>
  </div>;
}

function ExerciseList({exercises,canChange,editing,onRemove,onReorder,onReorderCommit}:{exercises:any[];canChange:boolean;editing:boolean;onRemove:(index:number)=>void;onReorder:(from:number,to:number)=>void;onReorderCommit:()=>void}){
  const drag=useRef<{from:number;current:number}|null>(null);

  function pointerDown(e:ReactPointerEvent<HTMLButtonElement>,index:number){
    if(!canChange||!editing)return;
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
    const hadDrag=!!drag.current;
    drag.current=null;
    document.body.classList.remove("is-reordering");
    if(hadDrag)onReorderCommit();
  }

  return <div className={`exercise-sheet-table ${editing?"editing":"viewing"}`}>
    {editing&&<div className="exercise-sheet-edit-hint">⠿ Arraste pelo puxador para reordenar esta sessão.</div>}
    <div className="exercise-sheet-header">
      {editing&&<span/>}
      <span>Exercício</span>
      <span>Séries × reps</span>
      <span>Descanso</span>
      {editing&&<span/>}
    </div>
    {exercises.map((exercise:any,index:number)=><div className="exercise-sheet-row" key={`${exercise.name}-${index}`} data-exercise-index={index}>
      {editing&&<button
        className="playlist-grip visible"
        aria-label={`Arrastar ${exercise.name}`}
        title="Arraste para reordenar"
        onPointerDown={event=>pointerDown(event,index)}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerUp}
      >⠿</button>}
      <div className="exercise-name-cell"><strong>{exercise.name}</strong>{exercise.notes&&editing&&<small>{exercise.notes}</small>}</div>
      <span>{exercise.sets} séries × {exercise.reps}</span>
      <span>{exercise.restSeconds?`⏱ ${restLabel(Number(exercise.restSeconds))}`:exercise.durationMinutes?`${exercise.durationMinutes} min`:"—"}</span>
      {editing&&<button className="remove-exercise compact-remove" onClick={()=>onRemove(index)} aria-label={`Remover ${exercise.name}`}>×</button>}
    </div>)}
  </div>;
}

function ExerciseAdder({onAdd}:{onAdd:(exercise:any)=>void}){
  const [open,setOpen]=useState(false);
  const [step,setStep]=useState<"group"|"exercise"|"dose">("group");
  const [group,setGroup]=useState("");
  const [name,setName]=useState("");
  const [custom,setCustom]=useState(false);
  const [sets,setSets]=useState("");
  const [reps,setReps]=useState("");
  const [rest,setRest]=useState(0);

  function reset(){setOpen(false);setStep("group");setGroup("");setName("");setCustom(false);setSets("");setReps("");setRest(0)}
  const lib=MUSCLE_GROUPS.find(g=>g.group===group);

  if(!open)return <button className="add-exercise-button" onClick={()=>setOpen(true)}>+ Adicionar exercício</button>;

  const ready=!!name.trim()&&!!sets&&!!reps&&!!rest;
  return <div className="exercise-adder exercise-composer">
    <div className="exercise-composer-steps"><span className={step==="group"?"active":"done"}>1 Grupo</span><span className={step==="exercise"?"active":step==="dose"?"done":""}>2 Exercício</span><span className={step==="dose"?"active":""}>3 Séries</span><button type="button" className="plan-icon-btn" onClick={reset}>Fechar</button></div>
    {step==="group"&&<div className="exercise-group-grid">{MUSCLE_GROUPS.map(g=><button type="button" key={g.group} onClick={()=>{setGroup(g.group);setStep("exercise")}}><span>{g.icon}</span>{g.group}</button>)}</div>}
    {step==="exercise"&&<><button type="button" className="exercise-back" onClick={()=>setStep("group")}>‹ Trocar grupo ({group})</button>
      <div className="exercise-pick-list">{lib?.exercises.map(x=><button type="button" key={x.name} onClick={()=>{setName(x.name);setCustom(false);setSets(x.sets||"");setReps(x.reps||"");setRest(x.restSeconds||0);setStep("dose")}}><span>{x.name}</span>{x.fromOriginal&&<small>Referência: {x.sets} séries de {x.reps} • descanso {restLabel(x.restSeconds||60)}</small>}</button>)}
      <button type="button" className="custom" onClick={()=>{setName("");setCustom(true);setStep("dose")}}>+ Outro exercício (digitar)</button></div></>}
    {step==="dose"&&<>
      <button type="button" className="exercise-back" onClick={()=>setStep("exercise")}>‹ Trocar exercício</button>
      {custom?<Field label="Nome do exercício"><input value={name} onChange={e=>setName(e.target.value)} placeholder="Ex.: Hack squat" autoFocus/></Field>:<h4 className="exercise-chosen">{name}</h4>}
      <div className="dose-row"><span className="field-label">Quantas séries?</span><div className="chip-list">{SET_OPTIONS.map(v=><button type="button" key={v} className={`chip-button ${sets===v?"active":""}`} onClick={()=>setSets(v)}>{v} séries</button>)}</div></div>
      <div className="dose-row"><span className="field-label">Quantas repetições por série?</span><div className="chip-list">{REP_OPTIONS.map(v=><button type="button" key={v} className={`chip-button ${reps===v?"active":""}`} onClick={()=>setReps(v)}>{v} reps</button>)}</div><input className="dose-input wide" value={reps} maxLength={40} onChange={e=>setReps(e.target.value)} placeholder="Outro valor (ex.: 20 ou até a falha)"/></div>
      <div className="dose-row"><span className="field-label">Descanso entre as séries</span><div className="chip-list">{REST_OPTIONS.map(v=><button type="button" key={v} className={`chip-button ${rest===v?"active":""}`} onClick={()=>setRest(v)}>{restLabel(v)}</button>)}</div></div>
      <div className={`dose-summary ${ready?"ok":""}`}>{ready?<>Vai ficar: <strong>{sets} séries de {reps} repetições</strong>, descanso de <strong>{restLabel(rest)}</strong>.</>:"Escolha séries, repetições e descanso."}</div>
      <div className="exercise-adder-actions">
        <Button variant="secondary" onClick={reset}>Cancelar</Button>
        <Button disabled={!ready} onClick={()=>{
          onAdd({name:name.trim(),muscleGroup:group,sets,reps,durationMinutes:0,restSeconds:rest,notes:""});
          reset();
        }}>Adicionar exercício</Button>
      </div>
    </>}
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
function tabLabel(modality:string){return modality==="Musculação"?"Musculação":modality;}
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
function displayPlanTitle(value?:string){
  if(!value)return "";
  if(/Projeto\s+21K/i.test(value))return "Projeto Meia Maratona · 21,1 km";
  return value.replace(/Projeto Meia Maratona\s*[-•·]?\s*21,1\s*km/i,"Projeto Meia Maratona · 21,1 km").replace(/\b21K\b/gi,"21 km");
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

function planVersionLabel(value:string){return ({PUBLISHED:"Publicado",UNDER_REVIEW:"Em revisão",DRAFT:"Rascunho",DRAFT_AI:"Rascunho IA",ARCHIVED:"Arquivado"} as Record<string,string>)[value]||value}
function formatVersionDate(value:string){if(!value)return "—";const date=new Date(value.includes("T")?value:`${value.replace(" ","T")}Z`);return Number.isNaN(date.getTime())?value:new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric"}).format(date)}
