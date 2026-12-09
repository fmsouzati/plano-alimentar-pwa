import { useEffect, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";
import { athleteStatus } from "../lib/athlete-status";

export function TrainerPage(){
  const action=new URLSearchParams(window.location.search).get("action");
  const [data,setData]=useState<any>(null);
  const [message,setMessage]=useState("");

  async function load(){setData(await get("/api/dashboard"))}
  useEffect(()=>{const refresh=()=>{void load().catch(e=>setMessage(e.message))};refresh();const timer=window.setInterval(refresh,60000);window.addEventListener("focus",refresh);return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh)}},[]);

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
  const inactive=data.inactiveAthletes?.results||[];

  return <Shell title={action==="prescribe"?"Prescrever":"Alunos"}><div className="stack">
    <h1>{action==="requests"?"Solicitações":"Seus alunos"}</h1>
    {message&&<div className="info-box">{message}</div>}

    {pending.length>0&&<Card>
      <div className="section-title"><h2>Solicitações pendentes</h2><Pill>{pending.length}</Pill></div>
      {pending.map((rel:any)=><div className="trainer-row" key={rel.id}>
        <div className="avatar">{rel.photo_url?<img src={rel.photo_url} alt=""/>:<span>{rel.first_name?.[0]}{rel.last_name?.[0]}</span>}</div>
        <div className="grow"><strong>{rel.first_name} {rel.last_name}</strong><small>{[rel.city,rel.state].filter(Boolean).join(" • ")||"Cidade não informada"}</small></div>
        <Button variant="secondary" onClick={()=>navigate(`/app/athlete?athlete=${rel.athlete_user_id}&relationship=${rel.id}`)}>Revisar</Button>
        <Button variant="secondary" onClick={()=>act(rel.id,"reject")}>Recusar</Button>
        <Button onClick={()=>act(rel.id,"accept")}>Aceitar</Button>
      </div>)}
    </Card>}

    {action!=="requests"&&<Card>
      <div className="section-title"><h2>{action==="prescribe"?"Para quem vamos prescrever?":"Alunos ativos"}</h2><Pill active>{active.length}</Pill></div>
      {active.length?active.map((athlete:any)=><button className="trainer-student-card" key={athlete.athlete_user_id} onClick={()=>navigate(`/app/athlete?athlete=${athlete.athlete_user_id}`)}>
        <div className="avatar">{athlete.photo_url?<img src={athlete.photo_url} alt=""/>:<span>{athlete.first_name?.[0]}{athlete.last_name?.[0]}</span>}</div>
        <div className="grow"><strong>{athlete.first_name} {athlete.last_name}</strong><small>{[athlete.city,athlete.state].filter(Boolean).join(" • ")||"Cidade não informada"}</small>{(()=>{const st=athleteStatus(athlete);return <small className={`athlete-status-tag ${st.tone}`}>{st.label}</small>})()}</div>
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
    </Card>}
    {action!=="requests"&&inactive.length>0&&<Card><h2>Alunos inativos</h2>{inactive.map((a:any)=><div key={a.athlete_user_id} className="trainer-row"><div className="avatar">{a.photo_url?<img src={a.photo_url} alt=""/>:<span>{a.first_name?.[0]}{a.last_name?.[0]}</span>}</div><div className="grow"><strong>{a.first_name} {a.last_name}</strong><small>Vínculo encerrado</small></div></div>)}</Card>}
    {action==="requests"&&!pending.length&&<Card><Empty title="Sem solicitações pendentes" text="Novos pedidos aparecerão aqui."/></Card>}
  </div></Shell>;
}
