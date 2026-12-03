import { useEffect, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";

export function TrainerPage(){
  const [data,setData]=useState<any>(null);
  const [message,setMessage]=useState("");

  async function load(){setData(await get("/api/dashboard"))}
  useEffect(()=>{void load()},[]);

  async function act(id:string,action:"accept"|"reject"){
    try{
      await post(`/api/relationships/${id}/${action}`,{});
      setMessage(action==="accept"?"Vínculo aceito. O aluno agora aparece na sua carteira.":"Solicitação encerrada.");
      await load();
    }catch(err){setMessage((err as Error).message)}
  }

  if(!data)return <Shell title="Alunos"><div className="skeleton tall"/></Shell>;
  const pending=data.pendingRelationships?.results||[];
  const active=data.activeAthletes?.results||[];

  return <Shell title="Alunos"><div className="stack">
    <div><div className="eyebrow">PERSONAL</div><h1>Seus alunos</h1><p className="muted">Solicitações, vínculos ativos e planos ficam conectados ao histórico do atleta.</p></div>
    {message&&<div className="info-box">{message}</div>}

    <Card>
      <div className="section-title"><h2>Solicitações pendentes</h2><Pill>{pending.length}</Pill></div>
      {pending.length?pending.map((r:any)=><div className="trainer-row" key={r.id}>
        <div className="avatar">{r.first_name?.[0]}{r.last_name?.[0]}</div>
        <div className="grow"><strong>{r.first_name} {r.last_name}</strong><small>{[r.city,r.state].filter(Boolean).join(" • ")||"Cidade não informada"}</small><small>Solicitado em {String(r.requested_at).slice(0,10)}</small></div>
        <Button variant="secondary" onClick={()=>navigate(`/app/athlete?athlete=${r.athlete_user_id}&relationship=${r.id}`)}>Revisar</Button>
        <Button variant="secondary" onClick={()=>act(r.id,"reject")}>Recusar</Button>
        <Button onClick={()=>act(r.id,"accept")}>Aceitar</Button>
      </div>):<Empty title="Nenhuma solicitação" text="Quando um atleta solicitar vínculo, ele aparecerá aqui."/>}
    </Card>

    <Card>
      <div className="section-title"><h2>Alunos ativos</h2><Pill active>{active.length}</Pill></div>
      {active.length?active.map((a:any)=><div className="trainer-row" key={a.athlete_user_id}>
        <div className="avatar">{a.first_name?.[0]}{a.last_name?.[0]}</div>
        <div className="grow"><strong>{a.first_name} {a.last_name}</strong><small>{[a.city,a.state].filter(Boolean).join(" • ")||"Cidade não informada"}</small></div>
        <Button variant="secondary" onClick={()=>navigate(`/app/athlete?athlete=${a.athlete_user_id}`)}>Abrir aluno</Button>
        <Button variant="secondary" onClick={()=>navigate(`/app/plan?athlete=${a.athlete_user_id}`)}>Ver treino</Button>
      </div>):<Empty title="Nenhum aluno ativo" text="Aceite uma solicitação para começar."/>}
    </Card>
  </div></Shell>;
}
