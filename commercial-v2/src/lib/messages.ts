import { useEffect, useState } from "react";
import { get } from "./api";

// Iteração 42: mensagens entre aluno e Personal.
// Mesmo mecanismo dos outros avisos do app: enquanto o app está aberto (ou em segundo
// plano no celular), consultamos o servidor e mostramos a notificação pelo Service Worker.

export type UnreadMessage={id:string;relationshipId:string;body:string;createdAt:string;senderName:string;senderRole:"ATHLETE"|"TRAINER"};

const EVENT="duke:messages-unread";
const NOTIFIED_KEY="duke:messages-notified";
let total=0;
let timer:number|undefined;
let running=false;
let activeConversation:string|null=null;

function emit(){window.dispatchEvent(new CustomEvent(EVENT,{detail:total}))}

function notifiedIds():string[]{try{const v=JSON.parse(localStorage.getItem(NOTIFIED_KEY)||"[]");return Array.isArray(v)?v:[]}catch{return []}}
function rememberIds(ids:string[]){localStorage.setItem(NOTIFIED_KEY,JSON.stringify(ids.slice(-200)))}

async function show(title:string,body:string,tag:string,url:string){
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  try{
    if("serviceWorker" in navigator){
      const reg=await navigator.serviceWorker.getRegistration();
      if(reg){await reg.showNotification(title,{body,tag,icon:"/icon.svg",badge:"/icon.svg",data:{url}});return;}
    }
    const n=new Notification(title,{body,tag,icon:"/icon.svg",data:{url}});
    n.onclick=()=>{window.focus();window.location.href=url;n.close()};
  }catch(err){console.warn("Falha ao exibir aviso de mensagem",err)}
}

export async function refreshUnread(){
  let data:{total:number;latest:UnreadMessage[]};
  try{data=await get("/api/messages/unread")}catch{return}
  total=Number(data.total)||0;
  emit();
  const seen=notifiedIds();
  const fresh=(data.latest||[]).filter(m=>!seen.includes(m.id));
  if(!fresh.length)return;
  rememberIds([...seen,...fresh.map(m=>m.id)]);
  const byConversation=new Map<string,UnreadMessage[]>();
  for(const m of fresh){if(m.relationshipId===activeConversation&&document.visibilityState==="visible")continue;byConversation.set(m.relationshipId,[...(byConversation.get(m.relationshipId)||[]),m])}
  for(const [relationshipId,list] of byConversation){
    const last=list[0];
    const title=list.length>1?`💬 ${list.length} mensagens de ${last.senderName}`:`💬 ${last.senderName}`;
    await show(title,last.body,`message:${relationshipId}`,`/app/messages?r=${encodeURIComponent(relationshipId)}`);
  }
}

const onWake=()=>{if(document.visibilityState==="visible")void refreshUnread()};

export function startMessageRuntime(){
  if(running)return;
  running=true;
  // Na primeira consulta não avisamos mensagens antigas que já estavam lá.
  get<{latest:UnreadMessage[];total:number}>("/api/messages/unread").then(d=>{
    total=Number(d.total)||0;emit();
    if(!localStorage.getItem(NOTIFIED_KEY))rememberIds((d.latest||[]).map(m=>m.id));
  }).catch(()=>{});
  timer=window.setInterval(()=>void refreshUnread(),30_000);
  document.addEventListener("visibilitychange",onWake);
  window.addEventListener("focus",onWake);
}

export function stopMessageRuntime(){
  running=false;
  if(timer)window.clearInterval(timer);
  timer=undefined;
  document.removeEventListener("visibilitychange",onWake);
  window.removeEventListener("focus",onWake);
  total=0;emit();
}

export function setActiveConversation(id:string|null){activeConversation=id}

export function useUnreadMessages(){
  const [count,setCount]=useState(total);
  useEffect(()=>{
    const on=(e:Event)=>setCount(Number((e as CustomEvent).detail)||0);
    window.addEventListener(EVENT,on);
    setCount(total);
    return()=>window.removeEventListener(EVENT,on);
  },[]);
  return count;
}
