import { get } from "./api";

type EventItem={type:"meal"|"water";title:string;start:string;end:string;text?:string;items?:string[]};
type NutritionData={plan:any;notificationPreferences:any};

let timer:number|undefined;
let cache:NutritionData|null=null;
let cacheAt=0;

function minuteOf(value:string){const [h,m]=value.split(":").map(Number);return h*60+m;}
function dayKey(){return new Date().toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"});}
function dayOfWeek(){
  const label=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",weekday:"short"}).format(new Date());
  return ({Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6} as Record<string,number>)[label]??0;
}
function currentMinute(){
  const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
  const value=(type:string)=>Number(parts.find(x=>x.type===type)?.value||0);
  return value("hour")*60+value("minute");
}
async function show(title:string,body:string,tag:string){
  if (!("Notification" in window) || Notification.permission!=="granted") return;
  try{
    if("serviceWorker" in navigator){
      const reg=await navigator.serviceWorker.getRegistration();
      if(reg){await reg.showNotification(title,{body,tag,icon:"/icon.svg",badge:"/icon.svg",data:{url:"/app/nutrition"}});return;}
    }
    const notification=new Notification(title,{body,tag,icon:"/icon.svg",data:{url:"/app/nutrition"}});
    notification.onclick=()=>{window.focus();window.location.href="/app/nutrition";notification.close()};
  }catch(err){console.warn("Falha ao exibir notificação nutricional",err)}
}
function bodyAtStart(event:EventItem){
  if(event.type==="water")return event.text||"Seu período de hidratação começou.";
  const food=(event.items||[]).slice(0,2).join(" • ")||event.text||"Confira sua refeição no app.";
  return `${event.title}: ${food}`;
}
async function tick(){
  if(document.visibilityState==="hidden")return;
  if(Date.now()-cacheAt>5*60_000||!cache){try{cache=await get<NutritionData>("/api/nutrition");cacheAt=Date.now()}catch{return}}
  if(!cache?.plan||!cache.notificationPreferences?.enabled)return;
  const pref=cache.notificationPreferences;
  const day=cache.plan.content?.days?.[String(dayOfWeek())];
  const events:Array<EventItem>=day?.events||[];
  const now=currentMinute();
  const date=dayKey();
  for(const event of events){
    if(!event.start||!event.end)continue;
    if(event.type==="meal"&&!pref.mealEnabled)continue;
    if(event.type==="water"&&!pref.hydrationEnabled)continue;
    const start=minuteOf(event.start),end=minuteOf(event.end),lead=Number(pref.leadMinutes||5);
    const checks=[
      {at:start-lead,key:"pre",title:event.type==="water"?"💧 Hidratação em 5 min":"🍽️ Refeição em 5 min",body:event.type==="water"?"Seu próximo período de hidratação está chegando.":"Sua próxima refeição está chegando."},
      {at:start,key:"start",title:event.type==="water"?"💧 Hidratação":"🍽️ Refeição",body:bodyAtStart(event)},
      {at:end-lead,key:"end",title:event.type==="water"?"⏳ Hidratação":"⏳ Refeição",body:`Faltam 5 minutos para seu período de ${event.type==="water"?"hidratação":"alimentação"} acabar.`},
    ];
    for(const c of checks){
      if(now!==c.at)continue;
      const storage=`nutrition-notification:${date}:${event.type}:${event.start}:${c.key}`;
      if(localStorage.getItem(storage))continue;
      localStorage.setItem(storage,"1");
      void show(c.title,c.body,storage);
    }
  }
}
export function startNutritionNotificationRuntime(){
  if(timer)return;
  void tick();
  timer=window.setInterval(()=>void tick(),30_000);
}
export function stopNutritionNotificationRuntime(){if(timer){clearInterval(timer);timer=undefined}cache=null;cacheAt=0;}
export function invalidateNutritionNotificationCache(){cache=null;cacheAt=0;}
