import { useEffect, useMemo, useState } from "react";
import { Button, Card, Empty, Pill, Shell } from "../components";
import { get, put } from "../lib/api";
import { invalidateNutritionNotificationCache } from "../lib/nutrition-notifications";

const DAYS=["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];
const DAY_KEYS=[0,1,2,3,4,5,6];
function localDay(){const x=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",weekday:"short"}).format(new Date());return ({Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6} as Record<string,number>)[x]??0}
function fmt(iso?:string){if(!iso)return "—";const [y,m,d]=iso.split("-");return `${d}/${m}/${y}`}
function minute(v:string){const [h,m]=v.split(":").map(Number);return h*60+m}
function currentMinute(){const p=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());const v=(t:string)=>Number(p.find(x=>x.type===t)?.value||0);return v("hour")*60+v("minute")}

export function NutritionPage(){
  const [data,setData]=useState<any>(null);
  const [day,setDay]=useState(localDay());
  const [message,setMessage]=useState("");
  useEffect(()=>{get("/api/nutrition").then(setData)},[]);
  const events=data?.plan?.content?.days?.[String(day)]?.events||[];
  const macros=data?.plan?.content?.macros?.[String(day)];
  const next=useMemo(()=>{const now=currentMinute();return events.find((e:any)=>e.start&&minute(e.start)>=now)||null},[events]);
  if(!data)return <Shell title="Plano Alimentar"><div className="skeleton tall"/></Shell>;
  if(!data.plan)return <Shell title="Plano Alimentar"><Card><Empty title="Nenhum plano alimentar" text="Quando houver um plano ativo, ele aparece aqui."/></Card></Shell>;

  const pref=data.notificationPreferences||{};
  async function notifications(){
    if(!("Notification" in window)){setMessage("Este navegador não suporta notificações.");return}
    const permission=await Notification.requestPermission();
    if(permission!=="granted"){setMessage("A permissão de notificações não foi concedida.");return}
    await put("/api/nutrition/notifications",{enabled:true,mealEnabled:true,hydrationEnabled:true});
    invalidateNutritionNotificationCache();
    setData((d:any)=>({...d,notificationPreferences:{...d.notificationPreferences,enabled:true,mealEnabled:true,hydrationEnabled:true}}));
    setMessage("Notificações ativadas neste dispositivo.");
    try{new Notification("Plano Alimentar",{body:"Notificações ativadas com sucesso ✅",icon:"/icon.svg"})}catch{}
  }

  return <Shell title="Plano Alimentar"><div className="stack">
    <section className="nutrition-hero">
      <div><div className="eyebrow">PLANO PESSOAL IMPORTADO</div><h1>{data.plan.title}</h1><p>Seu ciclo original foi preservado e o plano diário continua disponível como sua base atual.</p></div>
      <div className="nutrition-cycle"><strong>Ciclo original concluído • 8/8</strong><span>{fmt(data.plan.originalStartDate)} a {fmt(data.plan.originalEndDate)}</span></div>
      <div className="nutrition-metrics">
        <Metric label="Peso" value={data.plan.content.metrics?.weight}/><Metric label="BF" value={data.plan.content.metrics?.bodyFat}/><Metric label="Meta BF" value={data.plan.content.metrics?.bodyFatGoal}/><Metric label="TDEE" value={data.plan.content.metrics?.tdee}/>
      </div>
    </section>

    {message&&<div className="info-box">{message}</div>}
    <Card>
      <div className="section-title"><div><div className="eyebrow">LEMBRETES</div><h2>Alimentação e hidratação</h2></div><Pill active={!!pref.enabled}>{pref.enabled?"Ativadas":"Desativadas"}</Pill></div>
      <p className="muted">Aviso 5 min antes, no início e 5 min antes do fim. O que consumir aparece somente no início.</p>
      {!pref.enabled&&<Button onClick={notifications}>🔔 Ativar notificações</Button>}
    </Card>

    <div className="nutrition-day-tabs">{DAY_KEYS.map(d=><button key={d} className={day===d?"active":""} onClick={()=>setDay(d)}>{DAYS[d]}{d===localDay()?<small>Hoje</small>:null}</button>)}</div>

    {macros&&<div className="nutrition-macro-grid"><Metric label="Calorias" value={macros.calories}/><Metric label="Proteína" value={macros.protein}/><Metric label="Carboidratos" value={macros.carbs}/><Metric label="Gorduras" value={macros.fat}/></div>}

    {next&&<Card className={next.type==="water"?"next-nutrition water":"next-nutrition"}><div className="eyebrow">PRÓXIMO</div><div className="section-title"><h2>{next.type==="water"?"💧":"🍽️"} {next.title}</h2><Pill active>{next.start}–{next.end}</Pill></div><p>{next.items?.[0]||next.text}</p></Card>}

    <div className="nutrition-event-list">{events.map((event:any,i:number)=><Card key={`${event.start}-${i}`} className={event.type==="water"?"nutrition-event water":"nutrition-event"}>
      <div className="section-title"><div><div className="eyebrow">{event.type==="water"?"HIDRATAÇÃO":"REFEIÇÃO"}</div><h2>{event.type==="water"?"💧":"🍽️"} {event.title}</h2></div><Pill>{event.start}–{event.end}</Pill></div>
      {event.items?.length?<ul className="clean-list">{event.items.map((x:string)=><li key={x}>{x}</li>)}</ul>:<p>{event.text}</p>}
      {event.tip&&<div className="nutrition-tip">{event.tip}</div>}{event.warning&&<div className="nutrition-warning">{event.warning}</div>}
    </Card>)}</div>
  </div></Shell>;
}
function Metric({label,value}:{label:string;value:string}){return <div className="metric-card"><strong>{value||"—"}</strong><span>{label}</span></div>}
