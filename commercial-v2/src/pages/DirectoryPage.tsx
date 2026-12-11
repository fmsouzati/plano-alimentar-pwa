import { useEffect, useMemo, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import type { Trainer } from "../types";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";

type TrainerWithRelationship = Trainer & { relationship_status?: "PENDING"|"ACTIVE"|"TRANSITION"|null };
const initials=(name="")=>name.split(" ").slice(0,2).map(x=>x[0]).join("").toUpperCase();

export function DirectoryPage(){
  const [trainers,setTrainers]=useState<TrainerWithRelationship[]>([]);
  const [q,setQ]=useState("");
  const [city,setCity]=useState("");
  const [selected,setSelected]=useState<TrainerWithRelationship|null>(null);
  const [message,setMessage]=useState("");
  const trainerFromUrl=new URLSearchParams(window.location.search).get("trainer");
  const [loading,setLoading]=useState(!!trainerFromUrl);
  const closeProfile=()=>{setSelected(null);if(trainerFromUrl){if(window.history.length>1)window.history.back();else navigate("/app")}};

  async function load(nextQ=q,nextCity=city){
    setLoading(true);
    try{
      const p=new URLSearchParams();
      if(nextQ.trim())p.set("q",nextQ.trim());
      if(nextCity)p.set("city",nextCity);
      const data=await get<{trainers:TrainerWithRelationship[]}>(`/api/trainers?${p}`);
      setTrainers(data.trainers);
      const requested=trainerFromUrl?data.trainers.find(x=>x.user_id===trainerFromUrl):null;
      if(requested){
        setSelected(requested);
      }else if(selected){
        const fresh=data.trainers.find(x=>x.user_id===selected.user_id);
        if(fresh)setSelected(fresh);
      }
    }finally{
      setLoading(false);
    }
  }

  useEffect(()=>{void load()},[]);
  const cities=useMemo(()=>Array.from(new Set(trainers.map(t=>t.city).filter((x):x is string=>!!x))).sort(),[trainers]);

  async function link(t:TrainerWithRelationship){
    try{
      await post("/api/relationships",{trainerUserId:t.user_id});
      setMessage(`Solicitação enviada para ${t.display_name}.`);
      await load();
      setSelected(current=>current?.user_id===t.user_id?{...current,relationship_status:"PENDING"}:current);
    }catch(err){setMessage((err as Error).message)}
  }

  function relationLabel(t:TrainerWithRelationship){
    if(t.relationship_status==="ACTIVE")return "Seu Personal";
    if(t.relationship_status==="PENDING")return "Solicitação em análise";
    if(t.relationship_status==="TRANSITION")return "Acompanhamento em transição";
    return "Solicitar acompanhamento";
  }

  if(trainerFromUrl&&!selected&&loading)return <Shell title=""><div className="stack directory-page"><div className="skeleton tall"/></div></Shell>;

  return <Shell title="Encontrar Personal"><div className="stack directory-page">
    <Card className="directory-search-card">
      <div className="eyebrow">PERSONAIS</div>
      <h1>Encontre seu Personal</h1>
      <p className="muted">Busque pelo nome, código ou cidade e envie uma solicitação de acompanhamento.</p>
      <div className="search-grid">
        <input value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void load()}} placeholder="Nome ou código"/>
        <select value={city} onChange={e=>setCity(e.target.value)}>
          <option value="">Todas as cidades</option>
          {cities.map(c=><option key={c}>{c}</option>)}
        </select>
        <Button onClick={()=>void load()} disabled={loading}>{loading?"Buscando…":"Buscar"}</Button>
      </div>
      {(q||city)&&<button className="directory-clear" onClick={()=>{setQ("");setCity("");void load("","")}}>Limpar filtros</button>}
    </Card>

    {message&&<div className={message.includes("enviada")?"success-box":"error-box"}>{message}</div>}

    <Card className="directory-results">
      {trainers.length
        ? <div className="directory-list">{trainers.map(t=><div className={`trainer-row directory-trainer-card ${t.relationship_status?"linked-row":""}`} key={t.user_id}>
            <button className="directory-trainer-main" onClick={()=>setSelected(t)}>
              <div className="avatar">{t.photo_url?<img src={t.photo_url} alt=""/>:initials(t.display_name)}</div>
              <div className="grow">
                <strong>{t.display_name}</strong>
                <small>{[t.city,t.state].filter(Boolean).join(" • ")||"Localização não informada"}</small>
                <div className="pill-row">
                  {t.modalities.slice(0,3).map(m=><Pill key={m}>{m}</Pill>)}
                  {t.cref_verified?<Pill active>CREF verificado</Pill>:null}
                </div>
              </div>
            </button>
            <div className="directory-trainer-actions">
              <Button variant="secondary" onClick={()=>setSelected(t)}>Ver perfil</Button>
              {!t.relationship_status&&<Button onClick={()=>void link(t)}>Quero este Personal</Button>}
              {t.relationship_status&&<Pill active>{relationLabel(t)}</Pill>}
            </div>
          </div>)}</div>
        : <Empty
            title={q?`Nenhum resultado para “${q}”`:"Nenhum Personal encontrado"}
            text={q?"Confira a escrita do nome ou limpe o filtro para ver os profissionais disponíveis.":"Tente retirar algum filtro ou buscar pelo código."}
            action={(q||city)?<Button variant="secondary" onClick={()=>{setQ("");setCity("");void load("","")}}>Ver todos</Button>:undefined}
          />}
    </Card>

    {selected&&<div className="trainer-profile-screen" role="dialog" aria-modal="true" aria-label={`Perfil de ${selected.display_name}`}>
      <div className="trainer-profile-screen-top">
        <button type="button" className="trainer-profile-back" onClick={closeProfile} aria-label="Fechar perfil">‹</button>
        <div>
          <div className="eyebrow">PERFIL PROFISSIONAL</div>
          <strong>Personal Trainer</strong>
        </div>
        <button type="button" className="trainer-profile-close" onClick={closeProfile} aria-label="Fechar">×</button>
      </div>

      <div className="trainer-profile-screen-scroll">
        <section className="trainer-profile-hero">
          <div className="avatar trainer-profile-avatar">
            {selected.photo_url?<img src={selected.photo_url} alt=""/>:initials(selected.display_name)}
          </div>
          <h1>{selected.display_name}</h1>
          <p>{[selected.city,selected.state].filter(Boolean).join(" • ")||"Localização não informada"}</p>
          <div className="pill-row trainer-profile-hero-pills">
            {selected.cref_verified?<Pill active>CREF verificado</Pill>:<Pill>CREF não verificado</Pill>}
            {selected.service_mode&&<Pill>{selected.service_mode}</Pill>}
          </div>
        </section>

        <section className="trainer-profile-section">
          <div className="eyebrow">SOBRE</div>
          <p className="trainer-profile-bio">{selected.bio||"Este profissional ainda não escreveu sua apresentação."}</p>
        </section>

        <section className="trainer-profile-section">
          <div className="eyebrow">EXPERIÊNCIA PROFISSIONAL</div>
          <div className="trainer-profile-facts">
            <Fact label="Experiência" value={selected.years_experience?`${selected.years_experience} anos`:"Não informada"}/>
            <Fact label="Atendimento" value={selected.service_mode||"Não informado"}/>
            <Fact label="Região" value={selected.service_region||"Não informada"}/>
            <Fact label="Formação" value={selected.degree_course||selected.education_level||"Não informada"}/>
            <Fact label="Instituição" value={selected.degree_institution||"Não informada"}/>
            <Fact label="Código" value={selected.public_code}/>
          </div>
        </section>

        {selected.postgraduate&&<section className="trainer-profile-section">
          <div className="eyebrow">FORMAÇÃO COMPLEMENTAR</div>
          <p>{selected.postgraduate}</p>
        </section>}

        <section className="trainer-profile-section">
          <div className="eyebrow">MODALIDADES</div>
          <div className="pill-row trainer-profile-modalities">
            {selected.modalities.length?selected.modalities.map(m=><Pill key={m}>{m}</Pill>):<span className="muted">Não informadas</span>}
          </div>
        </section>

        {selected.relationship_status&&<section className="relationship-state trainer-profile-relationship">
          <strong>{relationLabel(selected)}</strong>
          <span>{selected.relationship_status==="ACTIVE"
            ?"Este profissional já acompanha você."
            :selected.relationship_status==="PENDING"
              ?"Sua solicitação foi enviada e está aguardando a análise do Personal."
              :"Seu acompanhamento está em período de transição."}</span>
        </section>}
      </div>

      <div className="trainer-profile-screen-action">
        {!selected.relationship_status
          ? <Button className="full trainer-profile-select-button" onClick={()=>void link(selected)}>Solicitar acompanhamento</Button>
          : <Button className="full" variant="secondary" disabled>{relationLabel(selected)}</Button>}
      </div>
    </div>}
  </div></Shell>;
}

function Fact({label,value}:{label:string;value:string}){
  return <div className="trainer-profile-fact"><span>{label}</span><strong>{value}</strong></div>;
}
