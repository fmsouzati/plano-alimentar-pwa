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
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");

  useEffect(()=>{
    if(!athleteId){setLoading(false);return}
    Promise.all([
      get<any>(`/api/assessments?athleteUserId=${encodeURIComponent(athleteId)}`),
      get<any>(`/api/routines/latest?athleteUserId=${encodeURIComponent(athleteId)}`),
      get<any>(`/api/plans/latest?athleteUserId=${encodeURIComponent(athleteId)}`)
    ]).then(([a,r,p])=>{
      setAssessments(a.assessments||[]);
      setRoutine(r.routine||null);
      setPlan(p.plan||null);
    }).finally(()=>setLoading(false));
  },[athleteId]);

  async function relationshipAction(action:"accept"|"reject"){
    if(!relationshipId)return;
    try{
      await post(`/api/relationships/${relationshipId}/${action}`,{});
      setMessage(action==="accept"?"Vínculo aceito. Este aluno agora faz parte da sua carteira.":"Solicitação encerrada.");
    }catch(err){setMessage((err as Error).message)}
  }

  if(loading)return <Shell title="Aluno"><div className="skeleton tall"/></Shell>;
  if(!athleteId)return <Shell title="Aluno"><Card><Empty title="Aluno não informado" text="Volte para sua carteira e selecione um aluno."/></Card></Shell>;

  const latest=assessments.at(-1);

  return <Shell title="Aluno"><div className="stack">
    <div>
      <div className="eyebrow">VISÃO DO PERSONAL</div>
      <h1>Contexto do aluno</h1>
      <p className="muted">Avaliação, rotina e treino ficam juntos para facilitar sua decisão e o acompanhamento.</p>
    </div>

    {message&&<div className="info-box">{message}</div>}

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">AVALIAÇÃO MAIS RECENTE</div><h2>{latest?formatDate(latest.assessment_date):"Sem avaliação"}</h2></div>
        {latest&&<Pill>{assessmentLabel(latest.assessment_type)}</Pill>}
      </div>
      {latest
        ? <div className="metric-grid">
            <Metric label="Peso" value={`${latest.weight_kg??"—"} kg`}/>
            <Metric label="Gordura estimada" value={`${latest.body_fat_pct??"—"}%`}/>
            <Metric label="Massa sem gordura" value={`${latest.estimated_fat_free_mass_kg??"—"} kg`}/>
          </div>
        : <Empty title="Sem avaliação" text="O aluno ainda não concluiu a avaliação."/>}
    </Card>

    <Card>
      <div className="section-title"><div><div className="eyebrow">ROTINA ATUAL</div><h2>{routine?"Semana esportiva do aluno":"Não preenchida"}</h2></div></div>
      {routine
        ? <div className="compact-list">{routine.sessions.map((s:any,i:number)=><div className="compact-row" key={i}><strong>{day(s.dayOfWeek)}</strong><span>{s.modality}</span><span>{s.sessionType}</span></div>)}</div>
        : <Empty title="Sem rotina" text="O aluno ainda não montou a semana."/>}
    </Card>

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">TREINO ATUAL</div><h2>{plan?.title||"Nenhum plano"}</h2></div>
        {plan&&<Pill active={plan.version_status==="PUBLISHED"}>{planLabel(plan.version_status)}</Pill>}
      </div>
      {plan
        ? <><p className="muted">{cleanSummary(plan.content?.summary||"")}</p><Button variant="secondary" onClick={()=>navigate(`/app/plan?athlete=${athleteId}${relationshipId?"&readonly=1":""}`)}>Abrir treino completo</Button></>
        : <Empty title="Nenhum treino" text="O atleta ainda não gerou um plano."/>}
    </Card>

    {relationshipId&&<Card>
      <div className="eyebrow">DECISÃO DO VÍNCULO</div>
      <h2>Quer começar o acompanhamento?</h2>
      <p className="muted">Ao aceitar, este aluno passa para sua carteira ativa e você poderá revisar e liberar os próximos treinos.</p>
      <div className="actions">
        <Button variant="secondary" onClick={()=>relationshipAction("reject")}>Recusar solicitação</Button>
        <Button onClick={async()=>{await relationshipAction("accept");navigate(`/app/plan?athlete=${athleteId}`)}}>Aceitar vínculo e revisar treino</Button>
      </div>
    </Card>}
  </div></Shell>;
}

function Metric({label,value}:{label:string;value:string}){return <div className="metric-card"><strong>{value}</strong><span>{label}</span></div>}
const day=(n:number)=>["","SEG","TER","QUA","QUI","SEX","SÁB","DOM"][n]||String(n);
function assessmentLabel(value:string){return value==="INITIAL"?"Avaliação inicial":value==="REASSESSMENT"?"Reavaliação":value;}
function planLabel(value:string){return value==="PUBLISHED"?"Plano ativo":value==="UNDER_REVIEW"?"Em revisão":"Em preparação";}
function formatDate(value:string){if(!value)return "—";const [y,m,d]=value.slice(0,10).split("-");return `${d}/${m}/${y}`;}
function cleanSummary(value:string){return value.replace(/^Rascunho de /i,"Plano de ").replace(/\bconstancia\b/gi,"constância");}
