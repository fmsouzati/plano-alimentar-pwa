import { useEffect, useState } from "react";
import { get } from "./api";

// Iteração 43: convites de eventos do Personal.
// O app consulta os convites sem resposta e avisa no celular uma vez por evento.

type Pending={id:string;title:string;startsAt:string;trainerName:string};
const EVENT="duke:events-pending";
const KEY="duke:events-notified";
let total=0;let timer:number|undefined;let running=false;

function emit(){window.dispatchEvent(new CustomEvent(EVENT,{detail:total}))}
function seen():string[]{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v:[]}catch{return []}}
function remember(ids:string[]){localStorage.setItem(KEY,JSON.stringify(ids.slice(-200)))}

export function formatEventDate(startsAt:string,endsAt?:string|null,long=false){
  const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(startsAt||"");
  if(!m)return startsAt;
  const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));
  const day=d.toLocaleDateString("pt-BR",long?{weekday:"long",day:"2-digit",month:"long"}:{weekday:"short",day:"2-digit",month:"2-digit"}).replace(".","");
  const end=endsAt&&/T(\d{2}:\d{2})/.exec(endsAt)?.[1];
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} • ${m[4]}:${m[5]}${end?` às ${end}`:""}`;
}

export function localNowKey(){const d=new Date();const p=(n:number)=>String(n).padStart(2,"0");return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`}

async function show(e:Pending){
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  const title=`📅 Convite: ${e.title}`;const body=`${e.trainerName} convidou você • ${formatEventDate(e.startsAt)}. Toque para responder.`;const url=`/app/events?id=${encodeURIComponent(e.id)}`;
  try{
    const reg="serviceWorker" in navigator?await navigator.serviceWorker.getRegistration():undefined;
    if(reg){await reg.showNotification(title,{body,tag:`event:${e.id}`,icon:"/icon.svg",badge:"/icon.svg",data:{url}});return}
    const n=new Notification(title,{body,tag:`event:${e.id}`,icon:"/icon.svg",data:{url}});n.onclick=()=>{window.focus();window.location.href=url;n.close()};
  }catch(err){console.warn("Falha ao exibir aviso de evento",err)}
}

export async function refreshPendingEvents(notify=true){
  let data:{total:number;events:Pending[]};
  try{data=await get("/api/events/pending")}catch{return}
  total=Number(data.total)||0;emit();
  const known=seen();const fresh=(data.events||[]).filter(e=>!known.includes(e.id));
  if(!fresh.length)return;
  remember([...known,...fresh.map(e=>e.id)]);
  if(notify)for(const e of fresh)await show(e);
}

const onWake=()=>{if(document.visibilityState==="visible")void refreshPendingEvents()};
export function startEventRuntime(){
  if(running)return;running=true;
  void refreshPendingEvents(true);
  timer=window.setInterval(()=>void refreshPendingEvents(),60_000);
  document.addEventListener("visibilitychange",onWake);window.addEventListener("focus",onWake);
}
export function stopEventRuntime(){
  running=false;if(timer)window.clearInterval(timer);timer=undefined;
  document.removeEventListener("visibilitychange",onWake);window.removeEventListener("focus",onWake);
  total=0;emit();
}
export function usePendingEvents(){
  const [count,setCount]=useState(total);
  useEffect(()=>{const on=(e:Event)=>setCount(Number((e as CustomEvent).detail)||0);window.addEventListener(EVENT,on);setCount(total);return()=>window.removeEventListener(EVENT,on)},[]);
  return count;
}
