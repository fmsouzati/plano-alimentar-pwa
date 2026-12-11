import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, Empty, Shell } from "../components";
import { get, post } from "../lib/api";
import { useAppMode } from "../lib/app-mode";
import { useAuth } from "../lib/auth";
import { refreshUnread, setActiveConversation } from "../lib/messages";
import { navigate } from "../lib/router";

type Thread={relationshipId:string;myRole:"ATHLETE"|"TRAINER";otherUserId:string;otherName:string;otherPhoto:string|null;lastBody:string|null;lastAt:string|null;lastFromMe:boolean;unread:number};
type Message={id:string;fromMe:boolean;body:string;createdAt:string;readAt:string|null;pending?:boolean;failed?:boolean};
type Conversation={relationshipId:string;myRole:"ATHLETE"|"TRAINER";other:{userId:string;name:string;photo:string|null};messages:Message[]};

const initials=(name:string)=>String(name||"").split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join("").toUpperCase()||"?";
function Avatar({name,photo,size=44}:{name:string;photo:string|null;size?:number}){
  return <span className="msg-avatar" style={{width:size,height:size,minWidth:size}} aria-hidden="true">{photo?<img src={photo} alt=""/>:initials(name)}</span>;
}
const dayKey=(d:Date)=>`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
function dayLabel(iso:string){
  const d=new Date(iso);const today=new Date();const y=new Date();y.setDate(today.getDate()-1);
  if(dayKey(d)===dayKey(today))return "Hoje";
  if(dayKey(d)===dayKey(y))return "Ontem";
  return d.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",year:d.getFullYear()===today.getFullYear()?undefined:"numeric"});
}
const timeLabel=(iso:string)=>new Date(iso).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
function listTime(iso:string|null){if(!iso)return "";const d=new Date(iso);return dayKey(d)===dayKey(new Date())?timeLabel(iso):dayLabel(iso)}

export function MessagesPage(){
  const relationshipId=new URLSearchParams(window.location.search).get("r");
  return relationshipId?<ConversationView key={relationshipId} relationshipId={relationshipId}/>:<ThreadList/>;
}

function NotifyPrompt({text}:{text:string}){
  const [state,setState]=useState(()=>"Notification" in window?Notification.permission:"unsupported");
  if(state!=="default")return null;
  return <button type="button" className="training-reminder-activate msg-notify" onClick={async()=>{const p=await Notification.requestPermission();setState(p);void refreshUnread()}}>🔔 {text}</button>;
}

function ThreadList(){
  const {user}=useAuth();
  const hasTrainer=!!user?.roles.includes("PERSONAL_TRAINER");
  const hasAthlete=!!user?.roles.includes("ALUNO");
  const {mode}=useAppMode(hasTrainer,hasAthlete);
  const asTrainer=hasTrainer&&(!hasAthlete||mode==="trainer");
  const [threads,setThreads]=useState<Thread[]|null>(null);
  const [message,setMessage]=useState("");

  useEffect(()=>{
    let active=true;
    const load=()=>get<{threads:Thread[]}>("/api/messages").then(d=>{
      if(!active)return;
      const mine=(d.threads||[]).filter(t=>t.myRole===(asTrainer?"TRAINER":"ATHLETE"));
      if(!asTrainer&&mine.length===1){window.history.replaceState({},"",`/app/messages?r=${encodeURIComponent(mine[0].relationshipId)}`);window.dispatchEvent(new PopStateEvent("popstate"));return}
      setThreads(mine);
    }).catch(e=>active&&setMessage((e as Error).message));
    load();
    const t=window.setInterval(()=>{if(document.visibilityState==="visible")load()},15_000);
    return()=>{active=false;window.clearInterval(t)};
  },[asTrainer]);

  return <Shell title=""><div className="stack msg-page">
    <div><div className="eyebrow">{asTrainer?"CONVERSAS COM OS ALUNOS":"CONVERSA COM O SEU PERSONAL"}</div><h1>Mensagens</h1></div>
    <NotifyPrompt text="Avisar no celular quando chegar mensagem"/>
    {message&&<div role="alert" className="error-box">{message}</div>}
    {!threads?<div className="skeleton tall"/>
    :!threads.length?<Empty title={asTrainer?"Nenhum aluno ativo":"Sem Personal vinculado"} text={asTrainer?"Quando você aceitar um aluno, a conversa com ele aparece aqui.":"Escolha um Personal para conversar com ele por aqui."} action={asTrainer?undefined:<Button onClick={()=>navigate("/app/directory")}>Encontrar Personal</Button>}/>
    :<div className="msg-thread-list">{threads.map(t=><button key={t.relationshipId} type="button" className={`card msg-thread ${t.unread?"has-unread":""}`} onClick={()=>navigate(`/app/messages?r=${encodeURIComponent(t.relationshipId)}`)}>
      <Avatar name={t.otherName} photo={t.otherPhoto}/>
      <span className="msg-thread-info"><strong>{t.otherName}</strong><small>{t.lastBody?`${t.lastFromMe?"Você: ":""}${t.lastBody}`:"Nenhuma mensagem ainda"}</small></span>
      <span className="msg-thread-meta"><small>{listTime(t.lastAt)}</small>{t.unread>0&&<span className="msg-badge" aria-label={`${t.unread} mensagens novas`}>{t.unread>99?"99+":t.unread}</span>}</span>
    </button>)}</div>}
  </div></Shell>;
}

function ConversationView({relationshipId}:{relationshipId:string}){
  const [data,setData]=useState<Conversation|null>(null);
  const [error,setError]=useState("");
  const [text,setText]=useState("");
  const [sending,setSending]=useState(false);
  const listRef=useRef<HTMLDivElement>(null);
  const lastAt=useRef("");
  const stick=useRef(true);
  const inputRef=useRef<HTMLTextAreaElement>(null);

  useEffect(()=>{
    setActiveConversation(relationshipId);
    let active=true;
    get<Conversation>(`/api/messages/${encodeURIComponent(relationshipId)}`).then(d=>{
      if(!active)return;setData(d);lastAt.current=d.messages.at(-1)?.createdAt||"";void refreshUnread();
    }).catch(e=>active&&setError((e as Error).message));
    const poll=async()=>{
      if(document.visibilityState!=="visible")return;
      try{
        const d=await get<Conversation>(`/api/messages/${encodeURIComponent(relationshipId)}${lastAt.current?`?after=${encodeURIComponent(lastAt.current)}`:""}`);
        if(!active)return;
        setData(old=>{
          if(!old)return d;
          const known=new Set(old.messages.map(m=>m.id));
          const incoming=d.messages.filter(m=>!known.has(m.id));
          // Atualiza "lida" das minhas mensagens já exibidas.
          const updated=old.messages.map(m=>{const u=d.messages.find(x=>x.id===m.id);return u?{...m,readAt:u.readAt}:m});
          if(incoming.length)lastAt.current=incoming.at(-1)!.createdAt;
          return {...old,messages:[...updated,...incoming]};
        });
        if(d.messages.some(m=>!m.fromMe))void refreshUnread();
      }catch{}
    };
    const t=window.setInterval(()=>void poll(),5_000);
    const wake=()=>void poll();
    document.addEventListener("visibilitychange",wake);
    return()=>{active=false;window.clearInterval(t);document.removeEventListener("visibilitychange",wake);setActiveConversation(null)};
  },[relationshipId]);

  // Releitura periódica das minhas mensagens recentes para mostrar "Lida".
  useEffect(()=>{
    if(!data)return;
    const pendingRead=data.messages.some(m=>m.fromMe&&!m.readAt&&!m.pending);
    if(!pendingRead)return;
    const t=window.setInterval(async()=>{
      if(document.visibilityState!=="visible")return;
      try{const d=await get<Conversation>(`/api/messages/${encodeURIComponent(relationshipId)}`);setData(old=>old?{...old,messages:old.messages.map(m=>{const u=d.messages.find(x=>x.id===m.id);return u?{...m,readAt:u.readAt}:m})}:d)}catch{}
    },15_000);
    return()=>window.clearInterval(t);
  },[data,relationshipId]);

  // A rolagem da tela fica no elemento .page; mantemos a conversa colada no fim quando o usuário já está lá.
  useEffect(()=>{
    const page=document.querySelector<HTMLElement>(".page");if(!page)return;
    const on=()=>{stick.current=page.scrollHeight-page.scrollTop-page.clientHeight<120};
    page.addEventListener("scroll",on,{passive:true});
    return()=>page.removeEventListener("scroll",on);
  },[]);
  useLayoutEffect(()=>{
    const page=document.querySelector<HTMLElement>(".page");
    if(page&&stick.current)page.scrollTop=page.scrollHeight;
  },[data?.messages.length]);

  async function send(){
    const body=text.trim();
    if(!body||sending)return;
    if(body.length>2000){setError("A mensagem pode ter até 2.000 caracteres.");return}
    setSending(true);setError("");
    const tempId=`tmp-${Date.now()}`;
    stick.current=true;
    setData(old=>old?{...old,messages:[...old.messages,{id:tempId,fromMe:true,body,createdAt:new Date().toISOString(),readAt:null,pending:true}]}:old);
    setText("");
    if(inputRef.current)inputRef.current.style.height="";
    try{
      const r=await post<{message:Message}>(`/api/messages/${encodeURIComponent(relationshipId)}`,{body});
      setData(old=>old?{...old,messages:old.messages.map(m=>m.id===tempId?r.message:m)}:old);
      if(r.message.createdAt&&r.message.createdAt>lastAt.current)lastAt.current=r.message.createdAt;
    }catch(e){
      setData(old=>old?{...old,messages:old.messages.map(m=>m.id===tempId?{...m,pending:false,failed:true}:m)}:old);
      setError((e as Error).message);
    }finally{setSending(false);inputRef.current?.focus()}
  }

  function retry(m:Message){setData(old=>old?{...old,messages:old.messages.filter(x=>x.id!==m.id)}:old);setText(m.body);inputRef.current?.focus()}

  const lastMine=data?[...data.messages].reverse().find(m=>m.fromMe&&!m.pending&&!m.failed):undefined;
  const profileUrl=data?.myRole==="ATHLETE"?`/app/directory?trainer=${encodeURIComponent(data.other.userId)}`:data?`/app/athlete?athlete=${encodeURIComponent(data.other.userId)}`:"";

  return <Shell title=""><div className="msg-conversation">
    {error&&!data&&<div role="alert" className="error-box">{error}</div>}
    {!data?(!error&&<div className="skeleton tall"/>):<>
      <button type="button" className="msg-header" onClick={()=>navigate(profileUrl)} aria-label={`Ver perfil de ${data.other.name}`}>
        <Avatar name={data.other.name} photo={data.other.photo} size={46}/>
        <span><strong>{data.other.name}</strong><small>{data.myRole==="ATHLETE"?"Seu Personal":"Aluno"}</small></span>
        <span className="msg-header-chevron" aria-hidden="true">›</span>
      </button>
      <NotifyPrompt text="Avisar no celular quando chegar resposta"/>
      <div className="msg-list" ref={listRef} aria-live="polite">
        {!data.messages.length&&<div className="msg-empty"><strong>Nenhuma mensagem ainda</strong><p className="muted">{data.myRole==="ATHLETE"?"Tire dúvidas do treino, avise sobre dor ou mudança na rotina. Seu Personal recebe aqui no app.":"Mande um recado para o aluno. Ele recebe aqui no app."}</p></div>}
        {data.messages.map((m,i)=>{
          const prev=data.messages[i-1];
          const showDay=!prev||dayKey(new Date(prev.createdAt))!==dayKey(new Date(m.createdAt));
          return <div key={m.id} className="msg-row-wrap">
            {showDay&&<div className="msg-day"><span>{dayLabel(m.createdAt)}</span></div>}
            <div className={`msg-row ${m.fromMe?"mine":"theirs"}`}>
              <div className={`msg-bubble ${m.failed?"failed":""}`}>
                <p>{m.body}</p>
                <small>{m.pending?"Enviando…":m.failed?"Não enviada":timeLabel(m.createdAt)}{m.fromMe&&m===lastMine&&m.readAt&&" • ✓ Lida"}</small>
              </div>
              {m.failed&&<button type="button" className="msg-retry" onClick={()=>retry(m)}>Tentar de novo</button>}
            </div>
          </div>;
        })}
      </div>
      {error&&<div role="alert" className="error-box">{error}</div>}
      {createPortal(<form className="msg-composer" onSubmit={e=>{e.preventDefault();void send()}}>
        <textarea ref={inputRef} rows={1} maxLength={2000} value={text} placeholder="Escreva uma mensagem" aria-label="Mensagem" onChange={e=>{setText(e.target.value);const el=e.target;el.style.height="auto";el.style.height=`${Math.min(el.scrollHeight,140)}px`}} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&window.matchMedia("(pointer:fine)").matches){e.preventDefault();void send()}}}/>
        <button type="submit" className="msg-send" disabled={!text.trim()||sending} aria-label="Enviar mensagem">➤</button>
      </form>,document.body)}
    </>}
  </div></Shell>;
}
