import {useEffect,useState} from "react";
import {Button,Card,Field,Shell} from "../components";
import {get,post} from "../lib/api";
import {navigate,scrollToTop} from "../lib/router";
import {TYPES,HYROX_STATIONS} from "./RoutinePage";
import {MUSCLE_GROUPS,SET_OPTIONS,REP_OPTIONS,REST_OPTIONS,restLabel} from "../lib/exercise-library";

const DAYS=["Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
const SHORT=["SEG","TER","QUA","QUI","SEX","SÁB","DOM"];
const TAB_ORDER=[6,0,1,2,3,4,5]; // semana começa no domingo
const calendarPos=(d:number)=>d===7?0:d;
const PRIORITIES=["Equilibrado","Peito","Costas","Pernas / glúteos","Ombros","Braços","Core","Performance"];

type Exercise={name:string;muscleGroup:string;sets:string;reps:string;restSeconds:number;notes:string};
type Session={dayOfWeek:number;modality:string;sessionType:string;notes:string;stations:string[];exercises:Exercise[]};
type Composer={session:number;step:"group"|"exercise"|"dose";group:string;name:string;custom:string;sets:string;reps:string;restSeconds:number;notes:string;editIndex:number};

const newComposer=(session:number):Composer=>({session,step:"group",group:"",name:"",custom:"",sets:"",reps:"",restSeconds:0,notes:"",editIndex:-1});

export function ManualPlanPage(){
 const athlete=new URLSearchParams(window.location.search).get("athlete")||"";
 const draftKey=athlete?`manual-plan-draft:${athlete}`:"";
 const [title,setTitle]=useState("");const [weeks,setWeeks]=useState(12);const [objective,setObjective]=useState("");const [priorities,setPriorities]=useState<string[]>([]);const [equipment,setEquipment]=useState("");const [rest,setRest]=useState(1);const [notes,setNotes]=useState("");
 const [sessions,setSessions]=useState<Session[]>([]);const [building,setBuilding]=useState(false);const [day,setDay]=useState(1);const [composer,setComposer]=useState<Composer|null>(null);
 const [ready,setReady]=useState(false);const [message,setMessage]=useState("");const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);const [saved,setSaved]=useState(false);
 const back=()=>navigate(`/app/athlete?athlete=${encodeURIComponent(athlete)}`);

 useEffect(()=>{if(!athlete)return;const q=`?athleteUserId=${encodeURIComponent(athlete)}`;Promise.all([get(`/api/intake${q}`),get(`/api/assessments${q}`)]).then(([intake,a])=>{
  const report=intake.requests.find((x:any)=>x.kind==="ROUTINE"&&x.status==="SUBMITTED")?.response;const assessment=a.assessments?.filter((x:any)=>x.assessment_scope==="FULL").at(-1);
  if(!report||!assessment)throw new Error("Receba a avaliação e a rotina do atleta antes de montar o ciclo.");
  let restored=false;
  try{const raw=draftKey&&localStorage.getItem(draftKey);if(raw){const d=JSON.parse(raw);setTitle(d.title||"");setWeeks(d.weeks);setObjective(d.objective);setPriorities(d.priorities||[]);setEquipment(d.equipment||"");setRest(d.rest??1);setNotes(d.notes||"");setSessions(d.sessions||[]);setBuilding(!!d.building);restored=true;setNotice("Continuamos de onde você parou. O rascunho fica salvo neste aparelho até você salvar o treino.")}}catch{}
  if(!restored){
   setWeeks(report.durationWeeks);setObjective([...(assessment.goals||[]),assessment.answers?.objectiveText].filter(Boolean).join(" • "));setEquipment(report.equipment);setNotes(report.preferences?`Modalidades preferidas: ${report.preferences}`:"");
   setSessions(report.days.flatMap((d:any)=>d.sessions.map((s:any)=>({dayOfWeek:d.dayOfWeek,modality:TYPES[s.modality]?s.modality:"Outra modalidade",sessionType:TYPES[s.modality]?.includes(s.sessionType)?s.sessionType:(TYPES[s.modality]||TYPES["Outra modalidade"])[0],notes:s.time?`Horário informado pelo aluno: ${s.time}`:"",stations:[],exercises:[]}))));
  }
  setReady(true)}).catch(e=>setMessage(e.message))},[athlete]);

 useEffect(()=>{if(!ready||!draftKey||saved)return;try{localStorage.setItem(draftKey,JSON.stringify({title,weeks,objective,priorities,equipment,rest,notes,sessions,building}))}catch{}},[ready,saved,title,weeks,objective,priorities,equipment,rest,notes,sessions,building]);

 const patch=(i:number,x:Partial<Session>)=>setSessions(old=>old.map((s,j)=>i===j?{...s,...x}:s));
 const daySessions=sessions.map((s,i)=>({s,i})).filter(x=>x.s.dayOfWeek===day);
 function addSession(){setSessions(x=>[...x,{dayOfWeek:day,modality:"Musculação",sessionType:"ABC",notes:"",stations:[],exercises:[]}]);setComposer(null)}
 function markRest(){const n=daySessions.reduce((t,x)=>t+x.s.exercises.length,0);if(!window.confirm(`Deixar ${DAYS[day-1].toLowerCase()} como dia de descanso?${n?` Os ${n} exercícios deste dia serão removidos.`:""}`))return;setSessions(x=>x.filter(s=>s.dayOfWeek!==day));setComposer(null);setNotice(`${DAYS[day-1]} ficou como dia de descanso.`)}
 function removeSession(i:number){if(sessions[i].exercises.length&&!window.confirm("Remover este treino e os exercícios dele?"))return;setSessions(x=>x.filter((_,k)=>k!==i));setComposer(null)}
 function moveExercise(si:number,from:number,to:number){const list=[...sessions[si].exercises];if(to<0||to>=list.length)return;const [m]=list.splice(from,1);list.splice(to,0,m);patch(si,{exercises:list})}
 function commitExercise(){if(!composer)return;const name=(composer.name==="__custom__"?composer.custom:composer.name).trim();if(!name){setMessage("Escolha ou digite o nome do exercício.");return}if(!composer.sets.trim()||!composer.reps.trim()||!composer.restSeconds){setMessage("Escolha séries, repetições e descanso.");return}
  const ex:Exercise={name,muscleGroup:composer.group,sets:composer.sets.trim()||"3",reps:composer.reps.trim()||"10",restSeconds:composer.restSeconds,notes:composer.notes.trim()};
  const list=[...sessions[composer.session].exercises];if(composer.editIndex>=0)list[composer.editIndex]=ex;else list.push(ex);patch(composer.session,{exercises:list});setMessage("");
  setComposer(composer.editIndex>=0?null:{...newComposer(composer.session),group:composer.group,step:"exercise"});setNotice(`${name} ${composer.editIndex>=0?"atualizado":"adicionado"}. Escolha o próximo ou feche.`)}
 function copyDayFrom(source:number){const src=sessions.filter(s=>s.dayOfWeek===source);if(!src.length)return;if(daySessions.length&&!window.confirm(`Substituir o treino de ${DAYS[day-1].toLowerCase()} pelo de ${DAYS[source-1].toLowerCase()}?`))return;setSessions(x=>[...x.filter(s=>s.dayOfWeek!==day),...src.map(s=>({...s,dayOfWeek:day,stations:[...s.stations],exercises:s.exercises.map(e=>({...e}))}))]);setComposer(null);setNotice(`Treino de ${DAYS[source-1].toLowerCase()} copiado para ${DAYS[day-1].toLowerCase()}.`)}

 async function save(){if(busy||saved)return;setBusy(true);setMessage("");try{if(!sessions.length||!objective.trim())throw new Error("Informe o objetivo e adicione pelo menos um treino.");
  await post("/api/plans/manual",{athleteUserId:athlete,title:title.trim(),durationWeeks:weeks,objectiveText:objective,sessions:[...sessions].sort((a,b)=>calendarPos(a.dayOfWeek)-calendarPos(b.dayOfWeek)).map((s,i,sorted)=>({dayOfWeek:s.dayOfWeek,orderInDay:sorted.slice(0,i+1).filter(x=>x.dayOfWeek===s.dayOfWeek).length,modality:s.modality,sessionType:s.sessionType,details:{notes:s.notes,stations:s.stations},exercises:s.exercises})),preferences:{strengthPriorities:priorities,equipment,desiredRestDays:rest,notes}});
  if(draftKey)localStorage.removeItem(draftKey);setSaved(true);setComposer(null);setNotice("");setMessage("Treino salvo como rascunho. Agora você pode revisar e liberar para o aluno.");scrollToTop()}catch(e){setMessage((e as Error).message);scrollToTop()}finally{setBusy(false)}}

 const totalExercises=sessions.reduce((n,s)=>n+s.exercises.length,0);
 const group=composer?MUSCLE_GROUPS.find(g=>g.group===composer.group):null;

 return <Shell title=""><div className="stack plan-builder">
  <Card className="plan-builder-head"><div className="section-title"><div><div className="eyebrow">PRESCRIÇÃO</div><h1>Ciclo de treinamento</h1></div><Button variant="ghost" aria-label="Fechar" onClick={back}>×</Button></div></Card>
  {message&&<div className={saved?"success-box":"error-box"} role="alert">{message}</div>}
  {notice&&!saved&&<div className="success-box" role="status">{notice}</div>}
  {ready&&<>
   <Card className="plan-form-card"><h2>1. Ciclo</h2>
    <Field label="Nome do ciclo"><input disabled={saved} maxLength={80} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ex.: Projeto 21K • Hipertrofia"/></Field>
    <Field label="Duração do ciclo"><select disabled={saved} value={weeks} onChange={e=>setWeeks(Number(e.target.value))}>{[4,8,12,16].map(x=><option key={x} value={x}>{x} semanas</option>)}</select></Field>
    <Field label="Objetivo do atleta"><textarea disabled={saved} value={objective} onChange={e=>setObjective(e.target.value)}/></Field></Card>
   <Card className="plan-form-card"><h2>2. Contexto para prescrição</h2>
    <div className="plan-form-group"><span className="field-label">Prioridade na musculação</span><div className="chip-list">{PRIORITIES.map(p=><button type="button" disabled={saved} key={p} className={`chip-button ${priorities.includes(p)?"active":""}`} onClick={()=>setPriorities(x=>x.includes(p)?x.filter(v=>v!==p):[...x,p])}>{p}</button>)}</div></div>
    <Field label="Estrutura disponível (informada pelo aluno)"><input disabled={saved} value={equipment} onChange={e=>setEquipment(e.target.value)}/></Field>
    <Field label="Dias de descanso na semana"><select disabled={saved} value={rest} onChange={e=>setRest(Number(e.target.value))}>{[0,1,2,3,4,5,6].map(n=><option key={n} value={n}>{n}</option>)}</select></Field>
    <Field label="Observações"><textarea disabled={saved} value={notes} onChange={e=>setNotes(e.target.value)}/></Field></Card>

   {!building?<Button onClick={()=>setBuilding(true)}>Montar treino da semana</Button>:<>
    <Card className="plan-week-card"><div><h2>3. Treino da semana</h2><p className="muted">Escolha o dia e toque em <strong>+ Exercício</strong>: grupo muscular, exercício, séries, repetições e descanso.</p></div>
     <div className="plan-day-tabs" role="tablist">{TAB_ORDER.map(i=>{const d=SHORT[i];const list=sessions.filter(s=>s.dayOfWeek===i+1);const count=list.reduce((n,s)=>n+s.exercises.length,0);return <button key={d} type="button" role="tab" aria-selected={day===i+1} className={`plan-day-tab ${day===i+1?"active":""} ${list.length?"has":""}`} onClick={()=>{setDay(i+1);setComposer(null);setNotice("")}}><strong>{d}</strong><small>{list.length?(count?`${count} ex.`:"treino"):"descanso"}</small></button>})}</div>
     <div className="plan-day-panel">
      <div className="plan-day-title"><h3>{DAYS[day-1]}</h3>{!saved&&sessions.some(s=>s.dayOfWeek!==day)&&<select className="plan-copy-select" value="" onChange={e=>{if(e.target.value)copyDayFrom(Number(e.target.value))}}><option value="">Copiar de outro dia…</option>{TAB_ORDER.map(i=>{const d=DAYS[i];return i+1!==day&&sessions.some(s=>s.dayOfWeek===i+1)?<option key={d} value={i+1}>{d}</option>:null})}</select>}</div>
      {!daySessions.length&&<div className="plan-empty-day"><span aria-hidden="true">😴</span><p>Sem treino programado. Dia de descanso.</p></div>}
      {daySessions.map(({s,i},n)=><div className="plan-session" key={i}>
       <div className="plan-session-head"><span className="plan-session-badge">Treino {n+1}</span>{!saved&&<button type="button" className="plan-icon-btn danger" onClick={()=>removeSession(i)}>Remover treino</button>}</div>
       <div className="plan-session-fields"><Field label="Modalidade"><select disabled={saved} value={s.modality} onChange={e=>patch(i,{modality:e.target.value,sessionType:TYPES[e.target.value][0],stations:[]})}>{Object.keys(TYPES).filter(m=>m!=="Descanso").map(m=><option key={m}>{m}</option>)}</select></Field><Field label="Tipo"><select disabled={saved} value={s.sessionType} onChange={e=>patch(i,{sessionType:e.target.value})}>{(TYPES[s.modality]||[s.sessionType]).map(t=><option key={t}>{t}</option>)}</select></Field></div>
       {s.modality==="HYROX"&&<div className="plan-form-group"><span className="field-label">Estações</span><div className="chip-list">{HYROX_STATIONS.map(st=><button type="button" disabled={saved} key={st} className={`chip-button ${s.stations.includes(st)?"active":""}`} onClick={()=>patch(i,{stations:s.stations.includes(st)?s.stations.filter(x=>x!==st):[...s.stations,st]})}>{st}</button>)}</div></div>}

       <div className="plan-exercises">{s.exercises.length?<ol>{s.exercises.map((e,k)=><li key={k} className="plan-exercise"><span className="plan-exercise-num">{k+1}</span><div className="plan-exercise-body"><strong>{e.name}</strong><div className="plan-exercise-meta"><span>{e.sets} séries</span><span>{e.reps} reps</span><span>⏱ {restLabel(e.restSeconds)}</span>{e.muscleGroup&&<span className="group">{e.muscleGroup}</span>}</div>{e.notes&&<small>{e.notes}</small>}</div>{!saved&&<div className="plan-exercise-actions"><button type="button" aria-label="Subir" disabled={k===0} onClick={()=>moveExercise(i,k,k-1)}>↑</button><button type="button" aria-label="Descer" disabled={k===s.exercises.length-1} onClick={()=>moveExercise(i,k,k+1)}>↓</button><button type="button" aria-label="Editar" onClick={()=>{const g=MUSCLE_GROUPS.find(x=>x.group===e.muscleGroup);const inLib=!!g?.exercises.some(x=>x.name===e.name);setComposer({session:i,step:"dose",group:e.muscleGroup,name:inLib?e.name:"__custom__",custom:inLib?"":e.name,sets:e.sets,reps:e.reps,restSeconds:e.restSeconds,notes:e.notes,editIndex:k})}}>✎</button><button type="button" aria-label="Remover exercício" className="danger" onClick={()=>patch(i,{exercises:s.exercises.filter((_,x)=>x!==k)})}>×</button></div>}</li>)}</ol>:<p className="muted plan-no-ex">Nenhum exercício ainda.</p>}</div>

       {composer?.session===i&&<div className="exercise-composer">
        <div className="exercise-composer-steps"><span className={composer.step==="group"?"active":"done"}>1 Grupo</span><span className={composer.step==="exercise"?"active":composer.step==="dose"?"done":""}>2 Exercício</span><span className={composer.step==="dose"?"active":""}>3 Séries</span><button type="button" className="plan-icon-btn" onClick={()=>setComposer(null)}>Fechar</button></div>
        {composer.step==="group"&&<div className="exercise-group-grid">{MUSCLE_GROUPS.map(g=><button type="button" key={g.group} onClick={()=>setComposer({...composer,group:g.group,step:"exercise"})}><span aria-hidden="true">{g.icon}</span>{g.group}</button>)}</div>}
        {composer.step==="exercise"&&<><button type="button" className="exercise-back" onClick={()=>setComposer({...composer,step:"group"})}>‹ Trocar grupo ({composer.group})</button><div className="exercise-pick-list">{group?.exercises.map(x=><button type="button" key={x.name} onClick={()=>setComposer({...composer,name:x.name,sets:x.sets||composer.sets,reps:x.reps||composer.reps,restSeconds:x.restSeconds||composer.restSeconds,step:"dose"})}><span>{x.name}</span>{x.fromOriginal&&<small>Seu treino: {x.sets}×{x.reps} • {restLabel(x.restSeconds||60)}</small>}</button>)}<button type="button" className="custom" onClick={()=>setComposer({...composer,name:"__custom__",step:"dose"})}>+ Outro exercício (digitar)</button></div></>}
        {composer.step==="dose"&&<><button type="button" className="exercise-back" onClick={()=>setComposer({...composer,step:"exercise"})}>‹ Trocar exercício</button>
         {composer.name==="__custom__"?<Field label="Nome do exercício"><input autoFocus maxLength={120} value={composer.custom} onChange={e=>setComposer({...composer,custom:e.target.value})} placeholder="Ex.: Agachamento sumô"/></Field>:<h4 className="exercise-chosen">{composer.name}</h4>}
         <div className="dose-row"><span className="field-label">Quantas séries?</span><div className="chip-list">{SET_OPTIONS.map(v=><button type="button" key={v} className={`chip-button ${composer.sets===v?"active":""}`} onClick={()=>setComposer({...composer,sets:v})}>{v} séries</button>)}</div></div>
         <div className="dose-row"><span className="field-label">Quantas repetições por série?</span><div className="chip-list">{REP_OPTIONS.map(v=><button type="button" key={v} className={`chip-button ${composer.reps===v?"active":""}`} onClick={()=>setComposer({...composer,reps:v})}>{v} reps</button>)}</div><input className="dose-input wide" value={composer.reps} maxLength={40} onChange={e=>setComposer({...composer,reps:e.target.value})} placeholder="Outro valor (ex.: 20 ou até a falha)" aria-label="Repetições (digitar)"/></div>
         <div className="dose-row"><span className="field-label">Descanso entre as séries</span><div className="chip-list">{REST_OPTIONS.map(v=><button type="button" key={v} className={`chip-button ${composer.restSeconds===v?"active":""}`} onClick={()=>setComposer({...composer,restSeconds:v})}>{restLabel(v)}</button>)}</div></div>
         <Field label="Observação (opcional)"><input maxLength={300} value={composer.notes} onChange={e=>setComposer({...composer,notes:e.target.value})} placeholder="Ex.: última série até a falha"/></Field>
         <div className={`dose-summary ${composer.sets&&composer.reps&&composer.restSeconds?"ok":""}`}>{composer.sets&&composer.reps&&composer.restSeconds?<>Vai ficar: <strong>{composer.sets} séries de {composer.reps} repetições</strong>, descanso de <strong>{restLabel(composer.restSeconds)}</strong>.</>:"Escolha séries, repetições e descanso."}</div>
         <Button onClick={commitExercise}>{composer.editIndex>=0?"Salvar alteração":"Adicionar exercício"}</Button></>}
       </div>}
       {!saved&&composer?.session!==i&&<Button variant="secondary" className="add-exercise-btn" disabled={s.exercises.length>=30} onClick={()=>{setComposer(newComposer(i));setNotice("")}}>+ Exercício</Button>}
       <Field label="Observações da sessão"><input disabled={saved} maxLength={1000} value={s.notes} onChange={e=>patch(i,{notes:e.target.value})} placeholder="Ex.: aquecimento de 10 min na esteira"/></Field>
      </div>)}
      {!saved&&<div className="plan-day-actions"><Button variant="secondary" className="add-session-btn" disabled={sessions.length>=56} onClick={addSession}>{daySessions.length?"+ Outro treino no mesmo dia":"+ Adicionar treino neste dia"}</Button>{daySessions.length>0&&<Button variant="secondary" className="rest-day-btn" onClick={markRest}>😴 Marcar como descanso</Button>}</div>}
     </div>
    </Card>
    <div className="plan-save-bar"><small>{sessions.length} treino{sessions.length===1?"":"s"} na semana • {totalExercises} exercício{totalExercises===1?"":"s"}</small>{!saved?<Button disabled={busy} onClick={save}>{busy?"Salvando…":"Salvar treino"}</Button>:<Button onClick={()=>navigate(`/app/plan?athlete=${encodeURIComponent(athlete)}`)}>Revisar e liberar</Button>}</div>
   </>}
  </>}
 </div></Shell>
}
