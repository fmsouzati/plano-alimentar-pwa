import { useEffect, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";

export function AthleteReviewPage(){
  const params=new URLSearchParams(window.location.search);
  const athleteId=params.get("athlete");
  const relationshipId=params.get("relationship");
  const [assessments,setAssessments]=useState<any[]>([]);
  const [routine,setRoutine]=useState<any>(null);
  const [plan,setPlan]=useState<any>(null);
  const [evolution,setEvolution]=useState<any>({assessments:[],timeline:[]});
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");
  const [relationshipActionLoading,setRelationshipActionLoading]=useState<"accept"|"reject"|null>(null);

  useEffect(()=>{
    if(!athleteId){setLoading(false);return}
    Promise.all([
      get<any>(`/api/assessments?athleteUserId=${encodeURIComponent(athleteId)}`),
      get<any>(`/api/routines/latest?athleteUserId=${encodeURIComponent(athleteId)}`),
      get<any>(`/api/plans/latest?athleteUserId=${encodeURIComponent(athleteId)}`),
      get<any>(`/api/evolution?athleteUserId=${encodeURIComponent(athleteId)}`)
    ]).then(([assessmentData,routineData,planData,evolutionData])=>{
      setAssessments(assessmentData.assessments||[]);
      setRoutine(routineData.routine||null);
      setPlan(planData.plan||null);
      setEvolution(evolutionData||{assessments:[],timeline:[]});
    }).finally(()=>setLoading(false));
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

    {message&&<div className="info-box">{message}</div>}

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
      <button disabled={!canWrite} onClick={()=>navigate(`/app/assessment?athlete=${encodeURIComponent(athleteId)}`)}>
        <span>🩺</span><strong>{latest?"Reavaliar":"Avaliar"}</strong><small>Anamnese, medidas e objetivos</small>
      </button>
      <button disabled={!canWrite} onClick={()=>navigate(`/app/routine?athlete=${encodeURIComponent(athleteId)}`)}>
        <span>🗓️</span><strong>Rotina</strong><small>Semana, modalidades e disponibilidade</small>
      </button>
      <button disabled={!canWrite} onClick={()=>navigate(`/app/plan?athlete=${encodeURIComponent(athleteId)}`)}>
        <span>🏋️</span><strong>Treino</strong><small>Criar, revisar e publicar prescrição</small>
      </button>
      <button onClick={()=>navigate(`/app/evolution?athlete=${encodeURIComponent(athleteId)}`)}>
        <span>📈</span><strong>Evolução</strong><small>Gráficos e histórico de avaliações</small>
      </button>
    </div>

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">AVALIAÇÃO</div><h2>{latest?formatDate(latest.assessment_date):"Ainda não registrada"}</h2></div>
        {latest&&<Pill>{assessmentLabel(latest.assessment_type)}</Pill>}
      </div>
      {latest
        ? <div className="metric-grid professional-summary-metrics">
            <Metric label="Peso" value={`${latest.weight_kg??"—"} kg`}/>
            <Metric label="Gordura" value={`${latest.body_fat_pct??"—"}%`}/>
            <Metric label="Massa magra" value={`${latest.estimated_fat_free_mass_kg??"—"} kg`}/>
          </div>
        : <Empty title="Sem avaliação profissional" text="Registre a primeira avaliação antes de montar uma nova prescrição."/>}

      {latest&&<div className="professional-assessment-context">
        <div className="eyebrow">CONTEXTO DA ANAMNESE</div>
        <div className="professional-context-list">
          {latest.answers?.objectiveText&&<Context label="Objetivo" value={latest.answers.objectiveText}/>}
          {latest.answers?.trainingHistory&&<Context label="Treino atual" value={latest.answers.trainingHistory}/>}
          {latest.answers?.experienceTime&&<Context label="Experiência" value={latest.answers.experienceTime}/>}
          {latest.answers?.pain&&<Context label="Dores ou limitações" value={latest.answers.pain}/>}
          {latest.answers?.health&&<Context label="Saúde / medicamentos" value={latest.answers.health}/>}
          {Array.isArray(latest.goals)&&latest.goals.length>0&&<Context label="Metas" value={latest.goals.join(" • ")}/>}
        </div>
      </div>}
    </Card>

    <Card>
      <div className="section-title"><div><div className="eyebrow">ROTINA</div><h2>{routine?"Semana cadastrada":"Ainda não cadastrada"}</h2></div></div>
      {routine
        ? <div className="compact-list">{routine.sessions.map((session:any,index:number)=><div className="compact-row" key={index}><strong>{day(session.dayOfWeek)}</strong><span>{session.modality}</span><span>{session.sessionType}</span></div>)}</div>
        : <Empty title="Sem rotina" text="Cadastre os dias e modalidades do aluno."/>}
    </Card>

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
