import { useEffect, useRef, useState } from "react";
import { Button, Card, Empty, Field, Shell } from "../components";
import { get, post, put } from "../lib/api";
import { useAppMode } from "../lib/app-mode";
import { useAuth } from "../lib/auth";
import { formatEventDate, localNowKey, refreshPendingEvents } from "../lib/events";
import { EMOJIS, RichText, applyFormat } from "../lib/rich-text";
import { navigate } from "../lib/router";

type EventItem={id:string;title:string;description:string;location:string;startsAt:string;endsAt:string|null;canceled:boolean;invited:number;going:number;notGoing:number;myStatus:"PENDING"|"GOING"|"NOT_GOING"|null;trainerName:string|null};
type Invite={athleteUserId:string;name:string;photo:string|null;status:"PENDING"|"GOING"|"NOT_GOING";respondedAt:string|null};
type Detail={id:string;title:string;description:string;location:string;startsAt:string;endsAt:string|null;canceled:boolean;trainerName:string;trainerPhoto:string|null;isOwner:boolean;counts:{invited:number;going:number;notGoing:number;pending:number};invites?:Invite[];myStatus?:Invite["status"];goingNames?:string[]};

const initials=(n:string)=>String(n||"").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase();
function DateBlock({startsAt}:{startsAt:string}){
  const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(startsAt);const d=m?new Date(Number(m[1]),Number(m[2])-1,Number(m[3])):new Date();
  return <span className="event-date-block" aria-hidden="true"><small>{d.toLocaleDateString("pt-BR",{month:"short"}).replace(".","").toUpperCase()}</small><strong>{m?.[3]}</strong></span>;
}

export function EventsPage(){
  const q=new URLSearchParams(window.location.search);
  const id=q.get("id");
  if(q.get("new")==="1")return <EventForm key="new"/>;
  if(id&&q.get("edit")==="1")return <EventForm key={`edit-${id}`} eventId={id}/>;
  if(id)return <EventDetail key={id} eventId={id}/>;
  return <EventList/>;
}

function useTrainerMode(){
  const {user}=useAuth();
  const hasTrainer=!!user?.roles.includes("PERSONAL_TRAINER");
  const hasAthlete=!!user?.roles.includes("ALUNO");
  const {mode}=useAppMode(hasTrainer,hasAthlete);
  return hasTrainer&&(!hasAthlete||mode==="trainer");
}

function StatusLine({e}:{e:EventItem}){
  const pending=Math.max(0,e.invited-e.going-e.notGoing);
  return <small className="event-counts">✅ {e.going} {e.going===1?"vai":"vão"} • ❌ {e.notGoing} não {e.notGoing===1?"vai":"vão"} • ⏳ {pending} sem resposta</small>;
}

function EventList(){
  const asTrainer=useTrainerMode();
  const [data,setData]=useState<{organized:EventItem[];invited:EventItem[]}|null>(null);
  const [message,setMessage]=useState("");
  const [showPast,setShowPast]=useState(false);
  const load=()=>get<{organized:EventItem[];invited:EventItem[]}>("/api/events").then(setData).catch(e=>setMessage((e as Error).message));
  useEffect(()=>{void load()},[]);
  async function respond(id:string,status:"GOING"|"NOT_GOING"){
    try{await post(`/api/events/${encodeURIComponent(id)}/respond`,{status});await load();void refreshPendingEvents(false)}catch(e){setMessage((e as Error).message)}
  }
  const now=localNowKey();
  const items=data?(asTrainer?data.organized:data.invited):[];
  const upcoming=items.filter(e=>(e.endsAt||e.startsAt)>=now);
  const past=items.filter(e=>(e.endsAt||e.startsAt)<now).reverse();

  const card=(e:EventItem)=><div key={e.id} className={`card event-card ${e.canceled?"canceled":""} ${!asTrainer&&e.myStatus==="PENDING"&&!e.canceled?"pending":""}`}>
    <button type="button" className="event-card-main" onClick={()=>navigate(`/app/events?id=${encodeURIComponent(e.id)}`)}>
      <DateBlock startsAt={e.startsAt}/>
      <span className="event-card-info">
        <strong>{e.title}</strong>
        <small>{formatEventDate(e.startsAt,e.endsAt)}{e.location?` • 📍 ${e.location}`:""}</small>
        {e.canceled?<small className="event-canceled-tag">Evento cancelado</small>:asTrainer?<StatusLine e={e}/>:<small className={`event-my-status ${e.myStatus?.toLowerCase()}`}>{e.myStatus==="GOING"?"✅ Você vai":e.myStatus==="NOT_GOING"?"❌ Você não vai":"⏳ Responda o convite"}{e.going>0?` • ${e.going} confirmado${e.going===1?"":"s"}`:""}</small>}
      </span>
      <span className="event-chevron" aria-hidden="true">›</span>
    </button>
    {!asTrainer&&!e.canceled&&e.myStatus==="PENDING"&&(e.endsAt||e.startsAt)>=now&&<div className="event-quick-answer"><Button onClick={()=>void respond(e.id,"GOING")}>✅ Vou</Button><Button variant="secondary" onClick={()=>void respond(e.id,"NOT_GOING")}>❌ Não vou</Button></div>}
  </div>;

  return <Shell title=""><div className="stack event-page">
    <div className="section-title"><div><div className="eyebrow">{asTrainer?"ENGAJE SEUS ALUNOS":"CONVITES DO SEU PERSONAL"}</div><h1>Eventos</h1></div></div>
    {asTrainer&&<Button className="event-create" onClick={()=>navigate("/app/events?new=1")}>＋ Criar evento</Button>}
    {message&&<div role="alert" className="error-box">{message}</div>}
    {!data?<div className="skeleton tall"/>
    :!items.length?<Empty title={asTrainer?"Nenhum evento ainda":"Nenhum convite ainda"} text={asTrainer?"Crie um treino coletivo, uma corrida em grupo ou um encontro e convide seus alunos.":"Quando o seu Personal criar um evento e convidar você, ele aparece aqui."}/>
    :<>
      {upcoming.length?<div className="event-list">{upcoming.map(card)}</div>:<p className="muted">Nenhum evento marcado.</p>}
      {past.length>0&&<><button type="button" className="event-past-toggle" onClick={()=>setShowPast(v=>!v)}>{showPast?"Ocultar":"Ver"} eventos anteriores ({past.length})</button>{showPast&&<div className="event-list past">{past.map(card)}</div>}</>}
    </>}
  </div></Shell>;
}

function EventDetail({eventId}:{eventId:string}){
  const [d,setD]=useState<Detail|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [confirmCancel,setConfirmCancel]=useState(false);
  const load=()=>get<Detail>(`/api/events/${encodeURIComponent(eventId)}`).then(setD).catch(e=>setMessage((e as Error).message));
  useEffect(()=>{void load()},[eventId]);
  async function respond(status:"GOING"|"NOT_GOING"){
    setBusy(true);setMessage("");
    try{await post(`/api/events/${encodeURIComponent(eventId)}/respond`,{status});await load();void refreshPendingEvents(false)}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
  }
  async function cancel(){
    setBusy(true);try{await post(`/api/events/${encodeURIComponent(eventId)}/cancel`,{});setConfirmCancel(false);await load()}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
  }
  const past=d?(d.endsAt||d.startsAt)<localNowKey():false;
  const group=(status:Invite["status"],label:string)=>{const list=(d?.invites||[]).filter(i=>i.status===status);return <div className={`event-group ${status.toLowerCase()}`}><h3>{label} <span>{list.length}</span></h3>{list.length?<ul>{list.map(i=><li key={i.athleteUserId}><span className="event-person-avatar">{i.photo?<img src={i.photo} alt=""/>:initials(i.name)}</span>{i.name}</li>)}</ul>:<p className="muted">Ninguém por enquanto.</p>}</div>};

  return <Shell title=""><div className="stack event-page">
    {message&&<div role="alert" className="error-box">{message}</div>}
    {!d?(!message&&<div className="skeleton tall"/>):<>
      <Card className={`event-detail ${d.canceled?"canceled":""}`}>
        <div className="eyebrow">{d.canceled?"EVENTO CANCELADO":d.isOwner?"SEU EVENTO":`CONVITE DE ${d.trainerName.toUpperCase()}`}</div>
        <h1>{d.title}</h1>
        <div className="event-facts">
          <div><span aria-hidden="true">🗓️</span>{formatEventDate(d.startsAt,d.endsAt,true)}</div>
          {d.location&&<div><span aria-hidden="true">📍</span>{d.location}</div>}
          {!d.isOwner&&<div><span aria-hidden="true">👤</span>Organizado por {d.trainerName}</div>}
        </div>
        {d.description&&<RichText text={d.description} className="event-description"/>}
      </Card>

      {!d.isOwner&&!d.canceled&&<Card className="event-answer">
        <h2>{past?"Sua resposta":"Você vai?"}</h2>
        <div className="event-answer-buttons">
          <button type="button" disabled={busy||past} className={`event-answer-btn going ${d.myStatus==="GOING"?"active":""}`} aria-pressed={d.myStatus==="GOING"} onClick={()=>void respond("GOING")}>✅ Vou</button>
          <button type="button" disabled={busy||past} className={`event-answer-btn not-going ${d.myStatus==="NOT_GOING"?"active":""}`} aria-pressed={d.myStatus==="NOT_GOING"} onClick={()=>void respond("NOT_GOING")}>❌ Não vou</button>
        </div>
        <p className="muted">{d.myStatus==="PENDING"?"Seu Personal vê a sua resposta na lista de presença.":past?"O evento já aconteceu.":"Pode mudar de ideia até o horário do evento."}</p>
        {(d.goingNames||[]).length>0&&<p className="event-going-names"><strong>Quem vai ({d.goingNames!.length}):</strong> {d.goingNames!.join(", ")}</p>}
      </Card>}

      {d.isOwner&&<Card className="event-attendance">
        <div className="section-title"><h2>Lista de presença</h2><small className="muted">{d.counts.invited} convidado{d.counts.invited===1?"":"s"}</small></div>
        <div className="event-count-chips"><span className="going">✅ {d.counts.going} {d.counts.going===1?"vai":"vão"}</span><span className="not-going">❌ {d.counts.notGoing} não {d.counts.notGoing===1?"vai":"vão"}</span><span className="pending">⏳ {d.counts.pending} sem resposta</span></div>
        {group("GOING","✅ Vão")}{group("NOT_GOING","❌ Não vão")}{group("PENDING","⏳ Sem resposta")}
      </Card>}

      {d.isOwner&&!d.canceled&&<div className="event-owner-actions">
        <Button variant="secondary" onClick={()=>navigate(`/app/events?id=${encodeURIComponent(d.id)}&edit=1`)}>Editar evento</Button>
        {!confirmCancel?<Button variant="secondary" className="event-cancel" onClick={()=>setConfirmCancel(true)}>Cancelar evento</Button>
        :<div className="event-cancel-confirm"><p>Cancelar <strong>{d.title}</strong>? Os alunos vão ver que o evento foi cancelado.</p><div className="event-answer-buttons"><Button variant="secondary" disabled={busy} onClick={()=>setConfirmCancel(false)}>Voltar</Button><Button disabled={busy} className="event-cancel-yes" onClick={()=>void cancel()}>Sim, cancelar</Button></div></div>}
      </div>}
    </>}
  </div></Shell>;
}

type Athlete={id:string;name:string;photo:string|null};

function EventForm({eventId}:{eventId?:string}){
  const [title,setTitle]=useState("");
  const [description,setDescription]=useState("");
  const [location,setLocation]=useState("");
  const [date,setDate]=useState("");
  const [time,setTime]=useState("");
  const [endTime,setEndTime]=useState("");
  const [athletes,setAthletes]=useState<Athlete[]|null>(null);
  const [inviteAll,setInviteAll]=useState(true);
  const [picked,setPicked]=useState<string[]>([]);
  const [already,setAlready]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [preview,setPreview]=useState(false);
  const ref=useRef<HTMLTextAreaElement>(null);

  useEffect(()=>{
    get<any>("/api/dashboard").then(d=>setAthletes((d.activeAthletes?.results||[]).map((a:any)=>({id:a.athlete_user_id,name:`${a.first_name} ${a.last_name}`.trim(),photo:a.photo_url||null})))).catch(()=>setAthletes([]));
    if(eventId)get<Detail>(`/api/events/${encodeURIComponent(eventId)}`).then(d=>{
      setTitle(d.title);setDescription(d.description);setLocation(d.location);setDate(d.startsAt.slice(0,10));setTime(d.startsAt.slice(11,16));setEndTime(d.endsAt?d.endsAt.slice(11,16):"");
      const ids=(d.invites||[]).map(i=>i.athleteUserId);setAlready(ids);setPicked(ids);setInviteAll(false);
    }).catch(e=>setMessage((e as Error).message));
  },[eventId]);

  function format(kind:"bold"|"italic"|"list"|"emoji",emoji=""){
    const el=ref.current;if(!el)return;
    const r=applyFormat(el,kind,emoji);setDescription(r.value.slice(0,3000));
    requestAnimationFrame(()=>{el.focus();el.setSelectionRange(r.cursor,r.cursor)});
  }

  async function save(){
    setMessage("");
    if(!title.trim())return setMessage("Dê um título ao evento.");
    if(!date||!time)return setMessage("Escolha a data e o horário de início.");
    if(endTime&&endTime<=time)return setMessage("O horário de término precisa ser depois do início.");
    const ids=inviteAll?[]:picked;
    if(!eventId&&!inviteAll&&!ids.length)return setMessage("Escolha pelo menos um aluno para convidar.");
    const body={title:title.trim(),description,location:location.trim(),startsAt:`${date}T${time}`,endsAt:endTime?`${date}T${endTime}`:null,inviteAll,athleteIds:ids};
    setBusy(true);
    try{
      if(eventId){await put(`/api/events/${encodeURIComponent(eventId)}`,body);navigate(`/app/events?id=${encodeURIComponent(eventId)}`)}
      else{const r=await post<{id:string}>("/api/events",body);navigate(`/app/events?id=${encodeURIComponent(r.id)}`)}
    }catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
  }

  const toggle=(id:string)=>setPicked(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]);

  return <Shell title=""><div className="stack event-page event-form">
    <div><div className="eyebrow">{eventId?"EDITAR EVENTO":"NOVO EVENTO"}</div><h1>{eventId?"Editar evento":"Criar evento"}</h1></div>
    {message&&<div role="alert" className="error-box">{message}</div>}
    <Card>
      <Field label="Título"><input maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ex.: Treino coletivo no parque"/></Field>
      <div className="event-when">
        <Field label="Data"><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></Field>
        <Field label="Início"><input type="time" value={time} onChange={e=>setTime(e.target.value)}/></Field>
        <Field label="Término (opcional)"><input type="time" value={endTime} onChange={e=>setEndTime(e.target.value)}/></Field>
      </div>
      <Field label="Local"><input maxLength={200} value={location} onChange={e=>setLocation(e.target.value)} placeholder="Ex.: Parque Ibirapuera, portão 3"/></Field>
      <div className="field">
        <span className="field-label">Descrição</span>
        <div className="rich-toolbar" role="toolbar" aria-label="Formatação">
          <button type="button" onClick={()=>format("bold")} aria-label="Negrito"><strong>B</strong></button>
          <button type="button" onClick={()=>format("italic")} aria-label="Itálico"><em>I</em></button>
          <button type="button" onClick={()=>format("list")} aria-label="Lista">• Lista</button>
          <button type="button" className={preview?"active":""} onClick={()=>setPreview(v=>!v)}>{preview?"✎ Escrever":"👁 Ver como fica"}</button>
        </div>
        <div className="emoji-row" aria-label="Emojis">{EMOJIS.map(x=><button type="button" key={x} onClick={()=>{if(preview)setPreview(false);requestAnimationFrame(()=>format("emoji",x))}}>{x}</button>)}</div>
        {preview?<div className="rich-preview">{description.trim()?<RichText text={description}/>:<p className="muted">Nada escrito ainda.</p>}</div>
        :<textarea ref={ref} rows={6} maxLength={3000} value={description} onChange={e=>setDescription(e.target.value)} placeholder={"Ex.: Vamos correr 5 km juntos 🏃\n• Leve água 💧\n• **Chegue 10 minutos antes**"}/>}
        <small className="muted">Selecione um trecho e toque em B ou I. Comece a linha com • para lista.</small>
      </div>
    </Card>

    <Card>
      <h2>Convidar alunos</h2>
      {!athletes?<div className="skeleton"/>:!athletes.length?<p className="muted">Você ainda não tem alunos ativos.</p>:<>
        {!eventId&&<label className="event-invite-all"><input type="checkbox" checked={inviteAll} onChange={e=>setInviteAll(e.target.checked)}/> Convidar todos os alunos ({athletes.length})</label>}
        {(!inviteAll||eventId)&&<div className="event-invite-list">{athletes.map(a=>{const was=already.includes(a.id);return <label key={a.id} className={`event-invite-row ${was?"invited":""}`}>
          <input type="checkbox" checked={picked.includes(a.id)} disabled={was} onChange={()=>toggle(a.id)}/>
          <span className="event-person-avatar">{a.photo?<img src={a.photo} alt=""/>:initials(a.name)}</span>
          <span>{a.name}{was&&<small> • já convidado</small>}</span>
        </label>})}</div>}
        {eventId&&<button type="button" className="event-select-all" onClick={()=>setPicked(Array.from(new Set([...already,...athletes.map(a=>a.id)])))}>Convidar todos</button>}
      </>}
    </Card>
    <Button disabled={busy} onClick={()=>void save()}>{busy?"Salvando…":eventId?"Salvar alterações":"Criar e enviar convites"}</Button>
  </div></Shell>;
}
