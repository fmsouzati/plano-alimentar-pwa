import { useEffect, useRef, useState } from "react";
import { Button, Card, Field, Shell } from "../components";
import type { RoutineSession } from "../types";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";

const TYPES:Record<string,string[]>={
  "Musculação":["Full Body A","Full Body B","Full Body C","Full Body","AB","ABC","ABCD ou mais","Upper / Lower","Push / Pull / Legs","Quero que a IA sugira","Personalizado"],
  "Corrida":["Rodagem leve","Rodagem moderada","Ritmo / Tempo","Tiros / Intervalado","Fartlek","Subidas","Longão","Regenerativo","Prova / Simulado"],
  "HYROX":["Corrida em fadiga","Técnica das estações","Força específica","Sessão híbrida","Simulado parcial","Simulado completo"],
  "Futebol":["Treino completo","Técnico","Tático","Condicionamento físico","Jogo","Recreativo","Recuperação"],
  "Vôlei":["Treino completo","Técnico","Tático","Condicionamento físico","Jogo","Recreativo"],
  "Natação":["Técnica","Contínuo leve","Aeróbio / Endurance","Intervalado","Velocidade / Sprint","Regenerativo","Águas abertas","Prova / Simulado"],
  "Descanso":["Descanso"],
  "Outra modalidade":["Treino alternado","Treino","Aula","Jogo","Competição","Livre"]
};
const DAYS=["Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
const HYROX_STATIONS=["SkiErg","Sled Push","Sled Pull","Burpee Broad Jumps","Row","Farmers Carry","Sandbag Lunges","Wall Balls"];

export function RoutinePage(){
  const [mode,setMode]=useState<"ai"|"manual">("ai");
  const [description,setDescription]=useState("");
  const [sessions,setSessions]=useState<RoutineSession[]>([]);
  const [preferences,setPreferences]=useState({strengthPriority:"Equilibrado",equipment:"Academia completa",desiredRestDays:"1",notes:""});
  const [message,setMessage]=useState("");
  const [recording,setRecording]=useState(false);
  const recorder=useRef<MediaRecorder|null>(null);
  const chunks=useRef<Blob[]>([]);

  useEffect(()=>{get<any>("/api/routines/latest").then(d=>{if(!d.routine)return;setSessions(d.routine.sessions||[]);setDescription(d.routine.description||"");setPreferences(p=>({...p,...(d.routine.preferences||{})}))})},[]);
  function add(day:number){setSessions(s=>[...s,{dayOfWeek:day,orderInDay:s.filter(x=>x.dayOfWeek===day).length+1,modality:"Musculação",sessionType:"Full Body",details:{stations:[],notes:""}}])}
  function patch(index:number,change:Partial<RoutineSession>){setSessions(s=>s.map((x,i)=>i===index?{...x,...change}:x))}
  function remove(index:number){setSessions(s=>s.filter((_,i)=>i!==index))}
  function toggleStation(index:number,station:string){setSessions(current=>current.map((session,i)=>{if(i!==index)return session;const details=(session.details||{}) as {stations?:string[];notes?:string};const currentStations=details.stations||[];return {...session,details:{...details,stations:currentStations.includes(station)?currentStations.filter(x=>x!==station):[...currentStations,station]}}}))}

  async function analyzeText(){try{setMessage("Analisando sua descrição…");const result=await post<any>("/api/ai/interpret-routine",{description});setSessions(result.sessions||[]);setMessage(result.summary||"Rotina interpretada. Revise antes de salvar.")}catch(err){setMessage((err as Error).message)}}
  async function toggleAudio(){if(recording){recorder.current?.stop();setRecording(false);return}try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});const media=new MediaRecorder(stream);chunks.current=[];media.ondataavailable=e=>chunks.current.push(e.data);media.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());const blob=new Blob(chunks.current,{type:media.mimeType});const form=new FormData();form.append("file",new File([blob],"rotina.webm",{type:blob.type}));try{const response=await fetch("/api/ai/transcribe",{method:"POST",body:form,credentials:"same-origin"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Falha na transcrição.");setDescription(data.text);setMessage("Áudio transcrito. Revise o texto e clique em Analisar minha semana.")}catch(err){setMessage((err as Error).message)}};media.start();recorder.current=media;setRecording(true);setMessage("Gravando… toque novamente para parar.")}catch{setMessage("Não foi possível acessar o microfone neste navegador.")}}

  async function save(source:"MANUAL"|"AI_TEXT"){if(!sessions.length){setMessage("Adicione pelo menos um treino.");return}try{await post("/api/routines",{source,description,sessions,preferences:{...preferences,desiredRestDays:Number(preferences.desiredRestDays)}});navigate("/app")}catch(err){setMessage((err as Error).message)}}

  return <Shell title="Rotina esportiva"><div className="stack">
    <div><div className="eyebrow">ROTINA ESPORTIVA</div><h1>Mostre como sua semana realmente funciona</h1><p className="muted">A rotina informa disponibilidade. O plano usa essa informação junto com recuperação, objetivo e experiência, sem transformar cada dia cadastrado automaticamente em treino pesado.</p></div>
    <div className="segmented"><button className={mode==="ai"?"active":""} onClick={()=>setMode("ai")}>✦ Descrever para a IA</button><button className={mode==="manual"?"active":""} onClick={()=>setMode("manual")}>▦ Montar manualmente</button></div>
    {mode==="ai"&&<Card><div className="eyebrow">TEXTO OU ÁUDIO</div><h2>Como é sua semana?</h2><div className="composer"><textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ex.: faço musculação segunda, quarta e sexta; corro terça e sábado…"/><button className={`mic ${recording?"recording":""}`} onClick={toggleAudio}>{recording?"■":"🎙"}</button></div><Button className="full" onClick={analyzeText}>✦ Analisar minha semana</Button></Card>}
    {message&&<div className="info-box">{message}</div>}
    <Card><div className="eyebrow">{mode==="ai"?"ROTINA INTERPRETADA":"MONTAGEM MANUAL"}</div><h2>{mode==="ai"?"Edite o que a IA entendeu":"Escolha modalidade e tipo em cada dia"}</h2><div className="week-editor">{DAYS.map((day,dayIndex)=>{const rows=sessions.map((s,i)=>({s,i})).filter(x=>x.s.dayOfWeek===dayIndex+1);return <div className="day-editor" key={day}><div className="day-editor-head"><strong>{day}</strong><button onClick={()=>add(dayIndex+1)}>+ mais um treino</button></div>{rows.length?rows.map(({s,i})=>{const details=(s.details||{}) as {stations?:string[];notes?:string};return <div className="session-block" key={`${day}-${i}`}><div className="session-editor"><select value={s.modality} onChange={e=>patch(i,{modality:e.target.value,sessionType:TYPES[e.target.value][0],details:{stations:[],notes:""}})}>{Object.keys(TYPES).map(m=><option key={m}>{m}</option>)}</select><select value={s.sessionType} onChange={e=>patch(i,{sessionType:e.target.value})}>{TYPES[s.modality].map(t=><option key={t}>{t}</option>)}</select><button className="remove" onClick={()=>remove(i)}>×</button></div>{s.modality==="HYROX"&&<div className="session-details"><small>Estações trabalhadas, se aplicável</small><div className="chip-list">{HYROX_STATIONS.map(station=><button type="button" key={station} className={`chip-button ${details.stations?.includes(station)?"active":""}`} onClick={()=>toggleStation(i,station)}>{station}</button>)}</div></div>}{details.notes&&<small className="routine-session-note">{details.notes}</small>}</div>}):<small className="muted">Sem treino programado</small>}</div>})}</div></Card>
    <Card><div className="eyebrow">PREFERÊNCIAS PARA O PLANEJAMENTO</div><h2>Ajude a IA a não montar um treino genérico</h2><div className="form-grid"><Field label="Prioridade na musculação"><select value={preferences.strengthPriority} onChange={e=>setPreferences(v=>({...v,strengthPriority:e.target.value}))}><option>Equilibrado</option><option>Peito</option><option>Costas</option><option>Pernas / glúteos</option><option>Ombros</option><option>Braços</option><option>Core</option><option>Performance</option></select></Field><Field label="Estrutura disponível"><select value={preferences.equipment} onChange={e=>setPreferences(v=>({...v,equipment:e.target.value}))}><option>Academia completa</option><option>Academia simples</option><option>Casa com halteres</option><option>Peso corporal</option><option>Outro</option></select></Field><Field label="Descanso completo desejado por semana"><select value={preferences.desiredRestDays} onChange={e=>setPreferences(v=>({...v,desiredRestDays:e.target.value}))}><option value="0">Sem preferência</option><option value="1">1 dia</option><option value="2">2 dias</option><option value="3">3 dias</option></select></Field><Field label="Algo que a IA deve considerar"><textarea value={preferences.notes} onChange={e=>setPreferences(v=>({...v,notes:e.target.value}))} placeholder="Ex.: sábado costuma ser o treino mais longo; evite perna pesada na sexta."/></Field></div><Button className="full top-space" onClick={()=>save(mode==="ai"?"AI_TEXT":"MANUAL")}>Salvar rotina e voltar ao início</Button></Card>
  </div></Shell>
}
