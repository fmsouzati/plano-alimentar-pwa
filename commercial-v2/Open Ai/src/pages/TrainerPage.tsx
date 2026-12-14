import { useEffect, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";

export function TrainerPage(){
  const action=new URLSearchParams(window.location.search).get("action");
  const [data,setData]=useState<any>(null);
  const [message,setMessage]=useState("");

  async function load(){setData(await get("/api/dashboard"))}
  useEffect(()=>{void load()},[]);

  async function act(id:string,actionType:"accept"|"reject"){
    try{
      await post(`/api/relationships/${id}/${actionType}`,{});
      setMessage(actionType==="accept"?"Vínculo aceito.":"Solicitação encerrada.");
      await load();
    }catch(err){setMessage((err as Error).message)}
  }

  if(!data)return <Shell title="Alunos"><div className="skeleton tall"/></Shell>;
  const pending=data.pendingRelationships?.results||[];
  const active=data.activeAthletes?.results||[];

  return <Shell title={action==="prescribe"?"Prescrever":"Alunos"}><div className="stack">
    <div><div className="eyebrow">PERSONAL TRAINER</div><h1>{action==="prescribe"?"Escolha o aluno":"Seus alunos"}</h1><p className="muted">{action==="prescribe"?"Abra o workspace para avaliar, organizar a rotina ou prescrever o treino.":"Acesse rapidamente o contexto e a prescrição de cada aluno."}</p></div>
    {message&&<div className="info-box">{message}</div>}

    {pending.length>0&&<Card>
      <div className="section-title"><h2>Solicitações pendentes</h2><Pill>{pending.length}</Pill></div>
      {pending.map((rel:any)=><div className="trainer-row" key={rel.id}>
        <div className="avatar">{rel.first_name?.[0]}{rel.last_name?.[0]}</div>
        <div className="grow"><strong>{rel.first_name} {rel.last_name}</strong><small>{[rel.city,rel.state].filter(Boolean).join(" • ")||"Cidade não informada"}</small></div>
        <Button variant="secondary" onClick={()=>navigate(`/app/athlete?athlete=${rel.athlete_user_id}&relationship=${rel.id}`)}>Revisar</Button>
        <Button variant="secondary" onClick={()=>act(rel.id,"reject")}>Recusar</Button>
        <Button onClick={()=>act(rel.id,"accept")}>Aceitar</Button>
      </div>)}
    </Card>}

    <Card>
      <div className="section-title"><h2>{action==="prescribe"?"Para quem vamos prescrever?":"Alunos ativos"}</h2><Pill active>{active.length}</Pill></div>
      {active.length?active.map((athlete:any)=><button className="trainer-student-card" key={athlete.athlete_user_id} onClick={()=>navigate(`/app/athlete?athlete=${athlete.athlete_user_id}`)}>
        <div className="avatar">{athlete.first_name?.[0]}{athlete.last_name?.[0]}</div>
        <div className="grow"><strong>{athlete.first_name} {athlete.last_name}</strong><small>{[athlete.city,athlete.state].filter(Boolean).join(" • ")||"Cidade não informada"}</small><small>{athlete.plan_status==="ACTIVE"?"Treino ativo":"Prescrição pendente"}</small></div>
        <span>›</span>
      </button>):<Empty
        title={action==="prescribe"?"Vincule um aluno antes de prescrever":"Nenhum aluno ativo"}
        text={pending.length
          ? "Você já tem solicitação pendente. Revise e aceite o vínculo para liberar avaliação, rotina e treino."
          : "O aluno precisa encontrar seu perfil e enviar uma solicitação de acompanhamento."}
        action={pending.length
          ? <Button onClick={()=>navigate("/app/trainer")}>Revisar solicitações</Button>
          : undefined}
      />}
    </Card>
  </div></Shell>;
}
