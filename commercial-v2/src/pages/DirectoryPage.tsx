import { useEffect, useMemo, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import type { Trainer } from "../types";
import { get, post } from "../lib/api";

type TrainerWithRelationship = Trainer & { relationship_status?: "PENDING"|"ACTIVE"|"TRANSITION"|null };
const initials=(name="")=>name.split(" ").slice(0,2).map(x=>x[0]).join("").toUpperCase();

export function DirectoryPage(){
  const [trainers,setTrainers]=useState<TrainerWithRelationship[]>([]);
  const [q,setQ]=useState(""); const [city,setCity]=useState("");
  const [selected,setSelected]=useState<TrainerWithRelationship|null>(null);
  const [message,setMessage]=useState("");

  async function load(){const p=new URLSearchParams();if(q)p.set("q",q);if(city)p.set("city",city);const data=await get<{trainers:TrainerWithRelationship[]}>(`/api/trainers?${p}`);setTrainers(data.trainers);if(selected){const fresh=data.trainers.find(x=>x.user_id===selected.user_id);if(fresh)setSelected(fresh)}}
  useEffect(()=>{void load()},[]);
  const cities=useMemo(()=>Array.from(new Set(trainers.map(t=>t.city).filter((x):x is string=>!!x))).sort(),[trainers]);

  async function link(t:TrainerWithRelationship){try{await post("/api/relationships",{trainerUserId:t.user_id});setMessage(`Solicitação enviada para ${t.display_name}.`);await load()}catch(err){setMessage((err as Error).message)}}

  function relationLabel(t:TrainerWithRelationship){if(t.relationship_status==="ACTIVE")return "Seu Personal";if(t.relationship_status==="PENDING")return "Solicitação enviada";if(t.relationship_status==="TRANSITION")return "Acompanhamento em transição";return "Solicitar acompanhamento"}

  return <Shell title="Encontrar Personal"><div className="stack">
    <Card><div className="eyebrow">DIRETÓRIO</div><h1>Encontre quem combina com seu objetivo</h1><p className="muted">Busque por nome, código ou cidade. O app reconhece automaticamente solicitações e vínculos existentes.</p><div className="search-grid"><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Nome ou código"/><select value={city} onChange={e=>setCity(e.target.value)}><option value="">Todas as cidades</option>{cities.map(c=><option key={c}>{c}</option>)}</select><Button onClick={load}>Buscar</Button></div></Card>
    {message&&<div className="success-box">{message}</div>}
    <Card>{trainers.length?<div>{trainers.map(t=><div className={`trainer-row ${t.relationship_status?"linked-row":""}`} key={t.user_id}><div className="avatar">{t.photo_url?<img src={t.photo_url} alt=""/>:initials(t.display_name)}</div><div className="grow"><strong>{t.display_name}</strong><small>{[t.city,t.state].filter(Boolean).join(" • ")||"Cidade não informada"}</small><div className="pill-row">{t.modalities.slice(0,4).map(m=><Pill key={m}>{m}</Pill>)}{t.cref_verified?<Pill active>CREF verificado</Pill>:null}{t.relationship_status&&<Pill active>{relationLabel(t)}</Pill>}</div></div><Button variant="secondary" onClick={()=>setSelected(t)}>Ver perfil</Button></div>)}</div>:<Empty title="Nenhum Personal encontrado" text="Tente retirar algum filtro ou buscar pelo código."/>}</Card>

    {selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><Card className="modal-card"><div onClick={e=>e.stopPropagation()}><div className="modal-head"><div className="avatar large">{selected.photo_url?<img src={selected.photo_url} alt=""/>:initials(selected.display_name)}</div><div className="grow"><div className="eyebrow">PERFIL PROFISSIONAL</div><h2>{selected.display_name}</h2><small>{[selected.city,selected.state].filter(Boolean).join(" • ")}</small></div><button className="close" onClick={()=>setSelected(null)}>×</button></div><p>{selected.bio||"Este profissional ainda não escreveu sua apresentação."}</p><div className="pill-row">{selected.modalities.map(m=><Pill key={m}>{m}</Pill>)}</div><div className="profile-facts"><span>Código <strong>{selected.public_code}</strong></span><span>Experiência <strong>{selected.years_experience?`${selected.years_experience} anos`:"não informada"}</strong></span></div>{selected.relationship_status?<div className="relationship-state"><strong>{relationLabel(selected)}</strong><span>{selected.relationship_status==="ACTIVE"?"O vínculo já está ativo. Não é necessário enviar uma nova solicitação.":selected.relationship_status==="PENDING"?"Aguardando a resposta deste Personal.":"Seu acompanhamento está em período de transição."}</span></div>:<Button className="full" onClick={()=>link(selected)}>Solicitar acompanhamento</Button>}</div></Card></div>}
  </div></Shell>;
}
