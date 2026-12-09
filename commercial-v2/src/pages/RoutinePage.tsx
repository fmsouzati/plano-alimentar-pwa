import { useEffect, useState } from "react";
import { Button, Card, Field, Shell } from "../components";
import type { RoutineSession } from "../types";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";

export const TYPES:Record<string,string[]>={
  "Musculação":["Full Body A","Full Body B","Full Body C","Full Body","AB","ABC","ABCD ou mais","Upper / Lower","Push / Pull / Legs","Personalizado"],
  "Corrida":["Rodagem leve","Rodagem moderada","Ritmo / Tempo","Tiros / Intervalado","Fartlek","Subidas","Longão","Regenerativo","Prova / Simulado"],
  "HYROX":["Corrida em fadiga","Técnica das estações","Força específica","Sessão híbrida","Simulado parcial","Simulado completo"],
  "Futebol":["Treino completo","Técnico","Tático","Condicionamento físico","Jogo","Recreativo","Recuperação"],
  "Vôlei":["Treino completo","Técnico","Tático","Condicionamento físico","Jogo","Recreativo"],
  "Natação":["Técnica","Contínuo leve","Aeróbio / Endurance","Intervalado","Velocidade / Sprint","Regenerativo","Águas abertas","Prova / Simulado"],
  "Descanso":["Descanso"],
  "Outra modalidade":["Treino alternado","Treino","Aula","Jogo","Competição","Livre"]
};
const DAYS=["Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
export const HYROX_STATIONS=["SkiErg","Sled Push","Sled Pull","Burpee Broad Jumps","Row","Farmers Carry","Sandbag Lunges","Wall Balls"];

export function RoutinePage(){
  const params=new URLSearchParams(window.location.search);
  const athleteId=params.get("athlete");
  const [description,setDescription]=useState("");
  const [sessions,setSessions]=useState<RoutineSession[]>([]);
  const [preferences,setPreferences]=useState({strengthPriority:"Equilibrado",equipment:"Academia completa",desiredRestDays:"1",notes:""});
  const [message,setMessage]=useState("");
  const [history,setHistory]=useState<any[]>([]);
  const [restoring,setRestoring]=useState("");

  async function loadRoutine(){
    if(!athleteId)return;
    const [latest,versions]=await Promise.all([
      get<any>(`/api/routines/latest?athleteUserId=${encodeURIComponent(athleteId)}`),
      get<any>(`/api/routines/history?athleteUserId=${encodeURIComponent(athleteId)}`)
    ]);
    if(latest.routine){
      setSessions(latest.routine.sessions||[]);
      setDescription(latest.routine.description||"");
      setPreferences(p=>({...p,...(latest.routine.preferences||{})}));
    }
    setHistory(versions.versions||[]);
  }

  useEffect(()=>{void loadRoutine()},[athleteId]);
  function add(day:number){setSessions(s=>[...s,{dayOfWeek:day,orderInDay:s.filter(x=>x.dayOfWeek===day).length+1,modality:"Musculação",sessionType:"Full Body",details:{stations:[],notes:""}}])}
  function patch(index:number,change:Partial<RoutineSession>){setSessions(s=>s.map((x,i)=>i===index?{...x,...change}:x))}
  function remove(index:number){setSessions(s=>s.filter((_,i)=>i!==index))}
  function toggleStation(index:number,station:string){setSessions(current=>current.map((session,i)=>{if(i!==index)return session;const details=(session.details||{}) as {stations?:string[];notes?:string};const currentStations=details.stations||[];return {...session,details:{...details,stations:currentStations.includes(station)?currentStations.filter(x=>x!==station):[...currentStations,station]}}}))}

  async function save(goToPlan=false){if(!athleteId){setMessage("Selecione um aluno.");return}if(!sessions.length){setMessage("Adicione pelo menos um treino.");return}try{await post("/api/routines",{athleteUserId:athleteId,source:"MANUAL",description,sessions,preferences:{...preferences,desiredRestDays:Number(preferences.desiredRestDays)}});navigate(`/app/${goToPlan?"plan":"athlete"}?athlete=${encodeURIComponent(athleteId)}`)}catch(err){setMessage((err as Error).message)}}

  async function restoreVersion(id:string,versionNumber:number){
    if(!athleteId||restoring)return;
    if(!window.confirm(`Restaurar a versão ${versionNumber} da rotina? A versão atual continuará preservada no histórico.`))return;
    try{
      setRestoring(id);
      setMessage(`Restaurando versão ${versionNumber}…`);
      await post(`/api/routines/${id}/restore`,{});
      await loadRoutine();
      setMessage(`Versão ${versionNumber} restaurada como uma nova versão.`);
    }catch(err){setMessage((err as Error).message)}
    finally{setRestoring("")}
  }

  if(!athleteId)return <Shell title="Rotina esportiva"><Card><div className="eyebrow">WORKSPACE PROFISSIONAL</div><h2>Selecione um aluno</h2><p className="muted">A rotina é definida pelo Personal dentro do perfil do aluno.</p><Button onClick={()=>navigate("/app/trainer")}>Abrir meus alunos</Button></Card></Shell>;

  return <Shell title="Rotina do aluno"><div className="stack">
    <div><div className="eyebrow">ROTINA ESPORTIVA</div><h1>Organize a semana do aluno</h1><p className="muted">Monte manualmente os treinos de cada dia da semana.</p></div>
    {message&&<div className="info-box">{message}</div>}
    <Card><div className="eyebrow">MONTAGEM MANUAL</div><h2>Escolha modalidade e tipo em cada dia</h2><div className="week-editor">{DAYS.map((day,dayIndex)=>{const rows=sessions.map((s,i)=>({s,i})).filter(x=>x.s.dayOfWeek===dayIndex+1);return <div className="day-editor" key={day}><div className="day-editor-head"><strong>{day}</strong><button onClick={()=>add(dayIndex+1)}>+ mais um treino</button></div>{rows.length?rows.map(({s,i})=>{const details=(s.details||{}) as {stations?:string[];notes?:string};return <div className="session-block" key={`${day}-${i}`}><div className="session-editor"><select value={s.modality} onChange={e=>patch(i,{modality:e.target.value,sessionType:TYPES[e.target.value][0],details:{stations:[],notes:""}})}>{Object.keys(TYPES).map(m=><option key={m}>{m}</option>)}</select><select value={s.sessionType} onChange={e=>patch(i,{sessionType:e.target.value})}>{TYPES[s.modality].map(t=><option key={t}>{t}</option>)}</select><button className="remove" onClick={()=>remove(i)}>×</button></div>{s.modality==="HYROX"&&<div className="session-details"><small>Estações trabalhadas, se aplicável</small><div className="chip-list">{HYROX_STATIONS.map(station=><button type="button" key={station} className={`chip-button ${details.stations?.includes(station)?"active":""}`} onClick={()=>toggleStation(i,station)}>{station}</button>)}</div></div>}{details.notes&&<small className="routine-session-note">{details.notes}</small>}</div>}):<small className="muted">Sem treino programado</small>}</div>})}</div></Card>
    {history.length>1&&<Card className="routine-history-card">
      <div className="section-title"><div><div className="eyebrow">VERSÕES DA ROTINA</div><h2>Histórico preservado</h2></div></div>
      <div className="version-list">
        {history.map((item:any,index:number)=><div className="version-row" key={item.id}>
          <div className="grow">
            <strong>Versão {item.version_number}{index===0?" • Atual":""}</strong>
            <small>{formatRoutineDate(item.created_at)} • {item.source==="MANUAL"?"Manual":"IA"}</small>
          </div>
          {index>0&&<Button variant="secondary" disabled={!!restoring} onClick={()=>void restoreVersion(item.id,item.version_number)}>
            {restoring===item.id?"Restaurando…":"Restaurar"}
          </Button>}
        </div>)}
      </div>
    </Card>}

    <Card><div className="eyebrow">PREFERÊNCIAS</div><h2>Contexto para a prescrição</h2><div className="form-grid"><Field label="Prioridade na musculação"><select value={preferences.strengthPriority} onChange={e=>setPreferences(v=>({...v,strengthPriority:e.target.value}))}><option>Equilibrado</option><option>Peito</option><option>Costas</option><option>Pernas / glúteos</option><option>Ombros</option><option>Braços</option><option>Core</option><option>Performance</option></select></Field><Field label="Estrutura disponível"><select value={preferences.equipment} onChange={e=>setPreferences(v=>({...v,equipment:e.target.value}))}><option>Academia completa</option><option>Academia simples</option><option>Casa com halteres</option><option>Peso corporal</option><option>Outro</option></select></Field><Field label="Descanso completo desejado por semana"><select value={preferences.desiredRestDays} onChange={e=>setPreferences(v=>({...v,desiredRestDays:e.target.value}))}><option value="0">Sem preferência</option><option value="1">1 dia</option><option value="2">2 dias</option><option value="3">3 dias</option></select></Field><Field label="Observações para a prescrição"><textarea value={preferences.notes} onChange={e=>setPreferences(v=>({...v,notes:e.target.value}))} placeholder="Ex.: sábado costuma ser o treino mais longo; evite perna pesada na sexta."/></Field></div><Button className="full top-space" onClick={()=>save(true)}>Salvar rotina e abrir ficha de treino</Button><Button className="full top-space" variant="secondary" onClick={()=>save()}>Salvar rotina e voltar ao aluno</Button></Card>
  </div></Shell>
}

function formatRoutineDate(value:string){if(!value)return "—";const date=new Date(value.includes("T")?value:`${value.replace(" ","T")}Z`);return Number.isNaN(date.getTime())?value:new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric"}).format(date)}
