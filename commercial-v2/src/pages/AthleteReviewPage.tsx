import { useEffect, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import { get, post, put } from "../lib/api";
import { navigate } from "../lib/router";
import { HealthConsentMissingNotice } from "./PrivacyPages";

export function AthleteReviewPage(){
  const params=new URLSearchParams(window.location.search);
  const athleteId=params.get("athlete");
  const relationshipId=params.get("relationship");
  const [assessments,setAssessments]=useState<any[]>([]);
  const [healthConsent,setHealthConsent]=useState(true);
  const [requests,setRequests]=useState<any[]>([]);
  const [plan,setPlan]=useState<any>(null);
  const [evolution,setEvolution]=useState<any>({assessments:[],timeline:[]});
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");
  const [renaming,setRenaming]=useState(false);
  const [titleDraft,setTitleDraft]=useState("");
  const [relationshipActionLoading,setRelationshipActionLoading]=useState<"accept"|"reject"|null>(null);

  useEffect(()=>{
    if(!athleteId){setLoading(false);return}
    let active=true;
    const refresh=()=>Promise.all([
      get<any>(`/api/assessments?athleteUserId=${encodeURIComponent(athleteId)}`),
      
      get<any>(`/api/plans/latest?athleteUserId=${encodeURIComponent(athleteId)}`),
      get<any>(`/api/evolution?athleteUserId=${encodeURIComponent(athleteId)}`),
      get<any>(`/api/intake?athleteUserId=${encodeURIComponent(athleteId)}`)
    ]).then(([assessmentData,planData,evolutionData,intake])=>{
      if(!active)return;
      setRequests(intake.requests||[]);
      setAssessments(assessmentData.assessments||[]);
      setHealthConsent(assessmentData.healthConsent!==false);
      setPlan(planData.plan||null);
      setEvolution(evolutionData||{assessments:[],timeline:[]});
    }).catch(err=>{if(active)setMessage(err.message)}).finally(()=>{if(active)setLoading(false)});
    void refresh();const timer=window.setInterval(refresh,60000);window.addEventListener("focus",refresh);return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",refresh)};
  },[athleteId]);

  async function relationshipAction(action:"accept"|"reject"){
    if(!relationshipId||!athleteId||relationshipActionLoading)return;
    if(action==="reject"&&!window.confirm("Recusar esta solicitação de acompanhamento?"))return;
    try{
      setRelationshipActionLoading(action);
      setMessage(action==="accept"?"Aceitando acompanhamento…":"Recusando solicitação…");
      await post(`/api/relationships/${relationshipId}/${action}`,{});
      window.location.href=action==="accept"
        ? `/app/athlete?athlete=${encodeURIComponent(athleteId)}`
        : "/app/trainer";
    }catch(err){
      setMessage((err as Error).message);
      setRelationshipActionLoading(null);
    }
  }

  if(loading)return <Shell title="Aluno"><div className="skeleton tall"/></Shell>;
  if(!athleteId)return <Shell title="Aluno"><Card><Empty title="Aluno não informado" text="Volte para sua carteira e selecione um aluno."/></Card></Shell>;

  const latest=assessments.at(-1);
  const athleteName=[evolution.athlete?.firstName,evolution.athlete?.lastName].filter(Boolean).join(" ");
  async function saveTitle(){const title=titleDraft.trim();if(!plan||!title)return;try{await put(`/api/plans/${encodeURIComponent(plan.id)}/title`,{title});setPlan({...plan,title});setRenaming(false)}catch(err){setMessage((err as Error).message)}}
  const reportedRoutine=requests.find(q=>q.kind==="ROUTINE"&&q.status==="SUBMITTED");
  const pending=(kind:string)=>requests.some(q=>q.kind===kind&&q.status==="PENDING");
  const fullAssessment=assessments.filter(a=>a.assessment_scope==="FULL").at(-1);
  const assessmentReceived=!!fullAssessment&&!pending("ASSESSMENT");
  const routineReceived=!!reportedRoutine&&!pending("ROUTINE");
  const readyToPrescribe=assessmentReceived&&routineReceived&&!plan;
  const openPlan=()=>navigate(`/app/${plan?"plan":"manual-plan"}?athlete=${encodeURIComponent(athleteId)}`);
  const openAssessment=()=>fullAssessment&&navigate(`/app/assessment?athlete=${encodeURIComponent(athleteId)}&record=${encodeURIComponent(fullAssessment.id)}`);
  const openRoutine=()=>navigate(`/app/intake?athlete=${encodeURIComponent(athleteId)}&kind=ROUTINE&view=1`);
  const requestAgain=(kind:"ASSESSMENT"|"ROUTINE")=>navigate(`/app/intake?athlete=${encodeURIComponent(athleteId)}&kind=${kind}`);

  const canWrite=!relationshipId;
  const planModalities=Array.from(new Set(
    (plan?.content?.weeks||[])
      .flatMap((week:any)=>week.sessions||[])
      .map((session:any)=>session.modality)
      .filter(Boolean)
  )) as string[];

  return <Shell title="Aluno"><div className="stack professional-athlete-workspace">
    <div className="athlete-workspace-head">
      <div className="eyebrow">ACOMPANHAMENTO DO ALUNO</div>
      <h1 className="athlete-workspace-name">{athleteName||"Aluno"}</h1>
      {canWrite&&athleteId&&<AthleteChatButton athleteId={athleteId}/>}
    </div>

    {message&&<div className={message==="Solicitação enviada ao aluno."?"info-box":"error-box"} role="alert">{message}</div>}
    {!healthConsent&&<HealthConsentMissingNotice/>}

    {relationshipId&&<Card className="professional-pending-card">
      <div className="eyebrow">SOLICITAÇÃO DE VÍNCULO</div>
      <h2>Revise o contexto antes de aceitar</h2>
      <p className="muted">Enquanto o vínculo estiver pendente, os dados ficam somente para leitura.</p>
      <div className="actions">
        <Button variant="secondary" disabled={!!relationshipActionLoading} onClick={()=>relationshipAction("reject")}>
          {relationshipActionLoading==="reject"?"Recusando…":"Recusar"}
        </Button>
        <Button disabled={!!relationshipActionLoading} onClick={()=>relationshipAction("accept")}>
          {relationshipActionLoading==="accept"?"Aceitando…":"Aceitar acompanhamento"}
        </Button>
      </div>
    </Card>}

    {canWrite&&readyToPrescribe&&<Card className="next-step-card"><div className="eyebrow">PRÓXIMO PASSO</div><h2>✓ Avaliação e rotina recebidas</h2><p>O aluno já enviou tudo. Agora é com você: monte a prescrição do treino.</p><Button onClick={openPlan}>Prescrever treino</Button></Card>}
    {canWrite&&!plan&&(pending("ASSESSMENT")||pending("ROUTINE"))&&<div className="info-box">Aguardando o aluno preencher {[pending("ASSESSMENT")&&"a avaliação",pending("ROUTINE")&&"a rotina"].filter(Boolean).join(" e ")}. Você recebe aqui assim que ele enviar.</div>}

    <div className="professional-action-grid">
      <button disabled={!canWrite||pending("ASSESSMENT")} className={assessmentReceived?"is-done":""} onClick={()=>assessmentReceived?openAssessment():requestAgain("ASSESSMENT")}>
        <span>{assessmentReceived?"✅":"🩺"}</span><strong>{pending("ASSESSMENT")?"Avaliação solicitada":assessmentReceived?"Avaliação recebida":"Solicitar avaliação"}</strong><small>{pending("ASSESSMENT")?"Aguardando o aluno":assessmentReceived?"Toque para ver":"Anamnese, medidas e objetivos"}</small>
      </button>
      <button disabled={!canWrite||pending("ROUTINE")} className={routineReceived?"is-done":""} onClick={()=>routineReceived?openRoutine():requestAgain("ROUTINE")}>
        <span>{routineReceived?"✅":"🗓️"}</span><strong>{pending("ROUTINE")?"Rotina solicitada":routineReceived?"Rotina recebida":"Solicitar rotina"}</strong><small>{pending("ROUTINE")?"Aguardando o aluno":routineReceived?"Toque para ver":"Semana, modalidades e disponibilidade"}</small>
      </button>
      <button disabled={!canWrite} className={readyToPrescribe?"is-next":""} onClick={openPlan}>
        <span>🏋️</span><strong>{plan?"Treino":"Prescrever treino"}</strong><small>{plan?"Revisar e publicar prescrição":"Montar o ciclo e os exercícios"}</small>
      </button>
      <button onClick={()=>navigate(`/app/evolution?athlete=${encodeURIComponent(athleteId)}`)}>
        <span>📈</span><strong>Evolução</strong><small>Gráficos e histórico de avaliações</small>
      </button>
    </div>

    <Card><button className="intake-link" disabled={!latest||!canWrite||latest.assessment_scope!=="FULL"||latest.source!=="PLATFORM"} onClick={()=>navigate(`/app/assessment?athlete=${encodeURIComponent(athleteId)}&record=${encodeURIComponent(latest.id)}`)}><div className="eyebrow">AVALIAÇÃO</div><h2>{latest?formatDate(latest.assessment_date):pending("ASSESSMENT")?"Aguardando respostas":"Ainda não registrada"}</h2>{latest&&<><small>{latest.answers?.reportedByAthlete?"Informada pelo aluno":"Registrada no histórico"}</small><div className="metric-grid professional-summary-metrics"><Metric label="Peso" value={`${latest.weight_kg??"—"} kg`}/><Metric label="Altura" value={`${latest.height_cm??"—"} cm`}/><Metric label="Gordura" value={`${latest.body_fat_pct??"—"}%`}/><Metric label="Massa magra" value={`${latest.estimated_fat_free_mass_kg??"—"} kg`}/></div><small className="card-link-hint">Ver avaliação completa ›</small></>}</button>{canWrite&&assessmentReceived&&<button className="auth-link compact request-again" onClick={()=>requestAgain("ASSESSMENT")}>Pedir reavaliação ao aluno</button>}{canWrite&&assessments.filter(a=>a.id!==latest?.id&&a.assessment_scope==="FULL"&&a.source==="PLATFORM").map(a=><button key={a.id} className="intake-link" onClick={()=>navigate(`/app/assessment?athlete=${encodeURIComponent(athleteId)}&record=${encodeURIComponent(a.id)}`)}>{assessmentLabel(a.assessment_type)} • {formatDate(a.assessment_date)}</button>)}</Card>
    <Card><button className="intake-link" disabled={!reportedRoutine} onClick={()=>navigate(`/app/intake?athlete=${encodeURIComponent(athleteId)}&kind=ROUTINE&view=1`)}><div className="eyebrow">ROTINA</div><h2>{reportedRoutine?(reportedRoutine.response?.reportedBy==="PERSONAL_TRAINER"?"Rotina registrada pelo Personal":"Rotina informada pelo aluno"):pending("ROUTINE")?"Aguardando respostas":"Ainda não informada"}</h2>{reportedRoutine&&<small>{reportedRoutine.response?.durationWeeks} semanas desejadas • Ver semana ›</small>}</button>{canWrite&&routineReceived&&<button className="auth-link compact request-again" onClick={()=>requestAgain("ROUTINE")}>Pedir rotina atualizada</button>}</Card>
    <Card className={`plan-summary-card ${canWrite?"clickable-card":""}`}>
      <div className="plan-summary-top">
        <div className="eyebrow">TREINO</div>
        {plan&&<Pill active={plan.version_status==="PUBLISHED"}>{planLabel(plan.version_status)}</Pill>}
      </div>
      {plan&&renaming
        ? <div className="plan-rename"><input autoFocus maxLength={80} value={titleDraft} onChange={e=>setTitleDraft(e.target.value)} placeholder="Ex.: Projeto 21K • Hipertrofia" onKeyDown={e=>{if(e.key==="Enter")void saveTitle();if(e.key==="Escape")setRenaming(false)}}/><div className="plan-rename-actions"><Button variant="secondary" onClick={()=>setRenaming(false)}>Cancelar</Button><Button onClick={()=>void saveTitle()}>Salvar nome</Button></div></div>
        : <div className="plan-summary-title" role={canWrite?"button":undefined} onClick={()=>canWrite&&openPlan()}><h2>{plan?.title||"Ainda não prescrito"}</h2>{plan&&canWrite&&<button type="button" className="plan-rename-btn" onClick={e=>{e.stopPropagation();setTitleDraft(plan.title||"");setRenaming(true)}}>✎ Renomear ciclo</button>}</div>}
      {plan
        ? <div className="professional-plan-preview" role={canWrite?"button":undefined} onClick={e=>{if(canWrite&&!(e.target as HTMLElement).closest("button,input"))openPlan()}}>
            <div className="plan-summary-facts">
              <div><strong>{plan?.content?.durationWeeks||plan?.content?.weeks?.length||"—"}</strong><small>semanas</small></div>
              <div><strong>v{plan?.version_number||"—"}</strong><small>versão</small></div>
              <div><strong>{planLabel(plan.version_status)}</strong><small>status</small></div>
            </div>
            {planModalities.length>0&&<div className="review-chips">{planModalities.map(m=><span key={m} className="review-chip">{m}</span>)}</div>}
            <div className="plan-summary-week">{weekByDay(plan.content?.weeks?.[0]?.sessions||[]).map(d=><div className={`plan-summary-row ${d.rest?"rest":""}`} key={d.dayOfWeek}><strong>{day(d.dayOfWeek)}</strong><span className="plan-summary-mods">{d.rest?"😴 Descanso":d.modalities.join(" + ")}</span>{d.exercises>0&&<small>{d.exercises} ex.</small>}</div>)}</div>
            {!relationshipId&&<Button onClick={()=>navigate(`/app/plan?athlete=${encodeURIComponent(athleteId)}`)}>Abrir prescrição</Button>}
          </div>
        : <div role={canWrite?"button":undefined} onClick={()=>canWrite&&openPlan()}><Empty title="Sem treino" text={relationshipId?"Este aluno ainda não tem treino.":readyToPrescribe?"Toque aqui para prescrever o primeiro treino do aluno.":"Depois da avaliação e da rotina, crie o primeiro ciclo do aluno."}/></div>}
    </Card>

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">EVOLUÇÃO</div><h2>Composição corporal</h2></div>
        <Pill>{evolution.assessments?.length||0} avaliações</Pill>
      </div>
      {evolution.assessments?.length
        ? <EvolutionBars assessments={evolution.assessments} latest={latest}/>
        : <Empty title="Sem histórico de evolução" text="A evolução aparece depois das avaliações do aluno."/>}
      <Button variant="secondary" onClick={()=>navigate(`/app/evolution?athlete=${encodeURIComponent(athleteId)}`)}>Ver evolução completa</Button>
    </Card>
  </div></Shell>;
}

function Metric({label,value}:{label:string;value:string}){return <div className="metric-card"><strong>{value}</strong><span>{label}</span></div>}
function Context({label,value}:{label:string;value:string}){return <div className="professional-context-item"><span>{label}</span><strong>{value}</strong></div>}
const day=(n:number)=>["","SEG","TER","QUA","QUI","SEX","SÁB","DOM"][n]||String(n);
function assessmentLabel(value:string){return value==="INITIAL"?"Inicial":value==="REASSESSMENT"?"Reavaliação":value;}
function planLabel(value:string){return value==="PUBLISHED"?"Ativo":value==="UNDER_REVIEW"?"Em revisão":"Rascunho";}
function formatDate(value:string){if(!value)return "—";const [y,m,d]=value.slice(0,10).split("-");return `${d}/${m}/${y}`;}

function num(v:any){const n=Number(v);return Number.isFinite(n)&&n>0?n:null}
function fmtKg(v:number|null){return v===null?"—":`${String(Math.round(v*10)/10).replace(".",",")} kg`}
function EvolutionBars({assessments,latest}:{assessments:any[];latest:any}){
  const list=(assessments||[]).filter((a:any)=>num(a.weight_kg));
  const last=list.at(-1)||latest;const prev=list.length>1?list.at(-2):null;
  const rows:[string,string,string][]= [["Peso atual","weight_kg","weight"],["Massa magra","estimated_fat_free_mass_kg","lean"],["Massa de gordura","estimated_body_fat_kg","fat"]];
  const max=Math.max(...rows.map(([,k])=>num(last?.[k])||0),1);
  return <div className="evo-bars">{rows.map(([label,key,tone])=>{const v=num(last?.[key]);const p=prev?num(prev[key]):null;const d=v!==null&&p!==null?Math.round((v-p)*10)/10:null;return <div className="evo-bar-row" key={key}>
    <div className="evo-bar-label"><span>{label}</span><strong>{fmtKg(v)}</strong></div>
    <div className="evo-bar-track"><span className={`evo-bar ${tone}`} style={{width:`${v?Math.max(6,(v/max)*100):0}%`}}/>{p!==null&&<i className="evo-bar-prev" style={{left:`${Math.min(100,(p/max)*100)}%`}} title="Avaliação anterior"/>}</div>
    {d!==null&&d!==0&&<small className={`evo-delta ${(tone==="fat"?d<0:d>0)?"good":"bad"}`}>{d>0?"+":""}{String(d).replace(".",",")} kg desde a avaliação anterior</small>}
  </div>})}{list.length>1&&<small className="evo-legend">A marca fina mostra a avaliação anterior.</small>}</div>;
}

// Um dia por linha, na ordem do calendário (domingo primeiro), com as modalidades do dia juntas.
function weekByDay(sessions:any[]){
  const order=[7,1,2,3,4,5,6];
  return order.map(d=>{
    const list=sessions.filter((s:any)=>Number(s.dayOfWeek)===d);
    const training=list.filter((s:any)=>s.modality!=="Descanso");
    return {dayOfWeek:d,rest:!training.length,modalities:Array.from(new Set(training.map((s:any)=>String(s.modality)))) as string[],exercises:training.reduce((n:number,s:any)=>n+(Array.isArray(s.exercises)?s.exercises.length:0),0)};
  });
}

function AthleteChatButton({athleteId}:{athleteId:string}){
  const [thread,setThread]=useState<{relationshipId:string;unread:number}|null>(null);
  useEffect(()=>{let active=true;get<{threads:any[]}>("/api/messages").then(d=>{if(!active)return;const t=(d.threads||[]).find(x=>x.myRole==="TRAINER"&&x.otherUserId===athleteId);if(t)setThread({relationshipId:t.relationshipId,unread:t.unread})}).catch(()=>{});return()=>{active=false}},[athleteId]);
  if(!thread)return null;
  return <button type="button" className="msg-open-button" onClick={()=>navigate(`/app/messages?r=${encodeURIComponent(thread.relationshipId)}`)}>💬 Mensagens{thread.unread>0&&<span className="msg-badge">{thread.unread}</span>}</button>;
}
