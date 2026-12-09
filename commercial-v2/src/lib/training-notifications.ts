import { get } from "./api";

type PlanResponse={plan:any};

let timer:number|undefined;
let cache:PlanResponse|null=null;
let cacheAt=0;

const MORNING_MINUTE=6*60;
const MORNING_WINDOW_END=10*60;

function localDate(){
  return new Date().toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"});
}

function localMinute(){
  const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
  const value=(type:string)=>Number(parts.find(x=>x.type===type)?.value||0);
  return value("hour")*60+value("minute");
}

function isoDay(iso:string){
  const date=new Date(`${iso}T12:00:00Z`);
  const day=date.getUTCDay();
  return day===0?7:day;
}

function addDays(iso:string,days:number){
  const date=new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate()+days);
  return date.toISOString().slice(0,10);
}

function sundayOf(iso:string){
  const date=new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate()-date.getUTCDay());
  return date.toISOString().slice(0,10);
}

function diffDays(a:string,b:string){
  const one=new Date(`${a}T12:00:00Z`).getTime();
  const two=new Date(`${b}T12:00:00Z`).getTime();
  return Math.round((two-one)/86_400_000);
}

async function show(title:string,body:string,url:string,tag:string){
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  try{
    if("serviceWorker" in navigator){
      const reg=await navigator.serviceWorker.getRegistration();
      if(reg){
        await reg.showNotification(title,{body,tag,icon:"/icon.svg",badge:"/icon.svg",data:{url}});
        return;
      }
    }
    const notification=new Notification(title,{body,tag,icon:"/icon.svg",data:{url}});
    notification.onclick=()=>{window.focus();window.location.href=url;notification.close()};
  }catch(err){console.warn("Falha ao exibir lembrete de treino",err)}
}

async function tick(){
  if(document.visibilityState==="hidden")return;
  if(!("Notification" in window)||Notification.permission!=="granted")return;

  const minute=localMinute();
  if(minute<MORNING_MINUTE||minute>=MORNING_WINDOW_END)return;

  const today=localDate();
  const storage=`training-notification:${today}`;
  if(localStorage.getItem(storage))return;

  if(!cache||Date.now()-cacheAt>5*60_000){
    try{cache=await get<PlanResponse>("/api/plans/latest");cacheAt=Date.now()}catch{return}
  }
  const plan=cache?.plan;
  const content=plan?.content;
  if(!plan||!content?.weeks?.length)return;

  const duration=Math.max(1,Number(plan.duration_weeks||content.durationWeeks||content.weeks.length||1));
  const cycleStart=sundayOf(plan.start_date||String(plan.created_at||today).slice(0,10));
  const week=Math.min(duration,Math.max(1,Math.floor(Math.max(0,diffDays(cycleStart,today))/7)+1));
  const day=isoDay(today);
  const weekData=content.weeks.find((item:any)=>Number(item.weekNumber)===week);
  const sessions=(weekData?.sessions||[]).filter((session:any)=>Number(session.dayOfWeek)===day&&session.modality!=="Descanso");
  if(!sessions.length)return;

  const titles=sessions.map((session:any)=>session.title||session.sessionType||session.modality).filter(Boolean);
  const first=sessions[0];
  const params=new URLSearchParams({week:String(week),day:String(day)});
  if(first?.modality)params.set("modality",first.modality);
  if(first?.sessionType)params.set("session",first.sessionType);
  const url=`/app/plan?${params.toString()}`;

  localStorage.setItem(storage,"1");
  await show("🏋️ Treino de hoje",titles.join(" • "),url,storage);
}

export async function enableTrainingNotifications(){
  if(!("Notification" in window))return "Este navegador não suporta notificações.";
  const permission=await Notification.requestPermission();
  if(permission!=="granted")return "Permissão de notificação não concedida.";
  void tick();
  return "Lembrete diário de treino ativado para o período da manhã.";
}

export function trainingNotificationPermission(){
  if(!("Notification" in window))return "unsupported";
  return Notification.permission;
}

export function startTrainingNotificationRuntime(){
  if(timer)return;
  void tick();
  timer=window.setInterval(()=>void tick(),60_000);
}

export function stopTrainingNotificationRuntime(){
  if(timer){window.clearInterval(timer);timer=undefined}
  cache=null;
  cacheAt=0;
}
