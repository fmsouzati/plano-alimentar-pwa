import { useEffect, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";

export function AthleteReviewPage(){
  const params=new URLSearchParams(window.location.search);
  const athleteId=params.get("athlete");
  const relationshipId=params.get("relationship");
  const [assessments,setAssessments]=useState<any[]>([]);
  const [requests,setRequests]=useState<any[]>([]);
  const [plan,setPlan]=useState<any>(null);
  const [evolution,setEvolution]=useState<any>({assessments:[],timeline:[]});
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");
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
  const reportedRoutine=requests.find(q=>q.kind==="ROUTINE"&&q.status==="SUBMITTED");
  const pending=(kind:string)=>requests.some(q=>q.kind===kind&&q.status==="PENDING");

  const canWrite=!relationshipId;
  const planModalities=Array.from(new Set(
    (plan?.content?.weeks||[])
      .flatMap((week:any)=>week.sessions||[])
      .map((session:any)=>session.modality)
      .filter(Boolean)
  )) as string[];

  return <Shell title="Aluno"><div className="stack professional-athlete-workspace">
    <div>
      <div className="eyebrow">WORKSPACE DO PERSONAL</div>
      <h1>Acompanhamento do aluno</h1>
      <p className="muted">{relationshipId?"Revise o contexto atual do atleta antes de aceitar o acompanhamento.":"Avaliação, rotina, treino e evolução em um único lugar."}</p>
    </div>

    {message&&<div className={message==="Solicitação enviada ao atleta."?"info-box":"error-box"} role="alert">{message}</div>}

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

    <div className="professional-action-grid">
      <button disabled={!canWrite||pending("ASSESSMENT")} onClick={()=>navigate(`/app/intake?athlete=${encodeURIComponent(athleteId)}&kind=ASSESSMENT`)}>
        <span>🩺</span><strong>{pending("ASSESSMENT")?"Avaliação solicitada":latest?"Reavaliar":"Avaliar"}</strong><small>Anamnese, medidas e objetivos</small>
      </button>
      <button disabled={!canWrite||pending("ROUTINE")} onClick={()=>navigate(`/app/intake?athlete=${encodeURIComponent(athleteId)}&kind=ROUTINE`)}>
        <span>🗓️</span><strong>{pending("ROUTINE")?"Rotina solicitada":"Solicitar rotina"}</strong><small>Semana, modalidades e disponibilidade</small>
      </button>
      <button disabled={!canWrite} onClick={()=>navigate(`/app/${plan?"plan":"manual-plan"}?athlete=${encodeURIComponent(athleteId)}`)}>
        <span>🏋️</span><strong>Treino</strong><small>Criar, revisar e publicar prescrição</small>
      </button>
      <button onClick={()=>navigate(`/app/evolution?athlete=${encodeURIComponent(athleteId)}`)}>
        <span>📈</span><strong>Evolução</strong><small>Gráficos e histórico de avaliações</small>
      </button>
    </div>

    <Card><button className="intake-link" disabled={!latest||!canWrite||latest.assessment_scope!=="FULL"||latest.source!=="PLATFORM"} onClick={()=>navigate(`/app/assessment?athlete=${encodeURIComponent(athleteId)}&record=${encodeURIComponent(latest.id)}`)}><div className="eyebrow">AVALIAÇÃO</div><h2>{latest?formatDate(latest.assessment_date):pending("ASSESSMENT")?"Aguardando respostas":"Ainda não registrada"}</h2>{latest&&<><small>{latest.answers?.reportedByAthlete?"Informada pelo atleta":"Registrada no histórico"}</small><div className="metric-grid professional-summary-metrics"><Metric label="Peso" value={`${latest.weight_kg??"—"} kg`}/><Metric label="Altura" value={`${latest.height_cm??"—"} cm`}/><Metric label="Gordura" value={`${latest.body_fat_pct??"—"}%`}/><Metric label="Massa magra" value={`${latest.estimated_fat_free_mass_kg??"—"} kg`}/></div></>}</button>{canWrite&&assessments.filter(a=>a.id!==latest?.id&&a.assessment_scope==="FULL"&&a.source==="PLATFORM").map(a=><button key={a.id} className="intake-link" onClick={()=>navigate(`/app/assessment?athlete=${encodeURIComponent(athleteId)}&record=${encodeURIComponent(a.id)}`)}>{assessmentLabel(a.assessment_type)} • {formatDate(a.assessment_date)}</button>)}</Card>
    <Card><button className="intake-link" disabled={!reportedRoutine} onClick={()=>navigate(`/app/intake?athlete=${encodeURIComponent(athleteId)}&kind=ROUTINE&view=1`)}><div className="eyebrow">ROTINA</div><h2>{reportedRoutine?(reportedRoutine.response?.reportedBy==="PERSONAL_TRAINER"?"Rotina registrada pelo personal":"Rotina informada pelo atleta"):pending("ROUTINE")?"Aguardando respostas":"Ainda não informada"}</h2>{reportedRoutine&&<small>{reportedRoutine.response?.durationWeeks} semanas desejadas • Visualizar semana ›</small>}</button></Card>
    <Card>
      <div className="section-title">
        <div><div className="eyebrow">TREINO</div><h2>{plan?.title||"Ainda não prescrito"}</h2></div>
        {plan&&<Pill active={plan.version_status==="PUBLISHED"}>{planLabel(plan.version_status)}</Pill>}
      </div>
      {plan
        ? <div className="professional-plan-preview">
            <div className="professional-plan-facts">
              <span><strong>{plan?.content?.durationWeeks||plan?.content?.weeks?.length||"—"}</strong> semanas</span>
              <span><strong>{plan?.version_number||"—"}</strong> versão</span>
              <span><strong>{planLabel(plan.version_status)}</strong> status</span>
              {planModalities.length>0&&<span><strong>{planModalities.join(" • ")}</strong></span>}
            </div>
            <div className="compact-list">{(plan.content?.weeks?.[0]?.sessions||[]).map((s:any,i:number)=><div className="compact-row" key={i}><strong>{day(s.dayOfWeek)}</strong><span>{s.modality}</span><span>{s.sessionType}</span></div>)}</div>
            {!relationshipId&&<Button variant="secondary" onClick={()=>navigate(`/app/plan?athlete=${encodeURIComponent(athleteId)}`)}>Abrir prescrição</Button>}
          </div>
        : <Empty title="Sem treino" text={relationshipId?"Este atleta ainda não possui treino cadastrado.":"Depois da avaliação e da rotina, crie o primeiro ciclo do aluno."}/>}
    </Card>

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">EVOLUÇÃO</div><h2>Histórico disponível</h2></div>
        <Pill>{evolution.assessments?.length||0} avaliações</Pill>
      </div>
      {evolution.assessments?.length
        ? <div className="professional-evolution-preview">
            <Metric label="Peso atual" value={`${latest?.weight_kg??"—"} kg`}/>
            <Metric label="Massa magra" value={`${latest?.estimated_fat_free_mass_kg??"—"} kg`}/>
            <Metric label="Massa de gordura" value={`${latest?.estimated_body_fat_kg??"—"} kg`}/>
          </div>
        : <Empty title="Sem histórico de evolução" text="A evolução aparecerá após as avaliações do atleta."/>}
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
