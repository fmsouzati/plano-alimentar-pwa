import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Field, Shell } from "../components";
import { get, post } from "../lib/api";
import { navigate } from "../lib/router";

const GOALS=["Ganhar músculo","Perder gordura","Ficar mais forte","Melhorar condicionamento","Correr melhor","Performance esportiva","Saúde e disposição","Mobilidade"];
const SCREENING=[
  ["medicalRestriction","Algum profissional de saúde já orientou cautela ou restrição para exercício?"],
  ["chestDiscomfort","Sente desconforto no peito durante esforço físico?"],
  ["dizziness","Já teve tontura importante, desmaio ou perda de consciência relacionada ao esforço?"],
  ["healthAdaptation","Existe alguma condição de saúde que possa exigir adaptação do exercício?"],
  ["jointIssue","Há problema ósseo, articular, muscular ou lesão que possa piorar com determinados movimentos?"],
  ["medication","Usa algum medicamento que possa interferir na resposta ao exercício?"],
  ["otherReason","Existe outro motivo pelo qual o aumento da intensidade deva ser discutido antes?"]
] as const;

const emptyForm={
  referenceSex:"male",weightKg:"",heightCm:"",neckCm:"",abdomenCm:"",waistCm:"",hipCm:"",
  bodyFatGoalPct:"",pain:"",health:"",trainingHistory:"",experienceTime:"",breakTime:"",recovery:"",objectiveText:""
};

export function AssessmentPage(){
  const [history,setHistory]=useState<any[]>([]);
  const [step,setStep]=useState(0);
  const [goals,setGoals]=useState<string[]>([]);
  const [message,setMessage]=useState("");
  const [screening,setScreening]=useState<Record<string,"yes"|"no">>({});
  const [form,setForm]=useState<any>(emptyForm);
  const hydrated=useRef(false);

  useEffect(()=>{get("/api/assessments").then((x:any)=>setHistory(x.assessments||[]))},[]);
  const previous=history.at(-1);
  const reassessment=!!previous;
  const bodyOnlyPrevious=previous?.assessment_scope==="BODY_COMPOSITION_ONLY";
  const update=(k:string,v:any)=>setForm((f:any)=>({...f,[k]:v}));

  useEffect(()=>{
    if(!previous || hydrated.current)return;
    hydrated.current=true;
    setForm({
      referenceSex:previous.reference_sex||"male",
      weightKg:previous.weight_kg??"",
      heightCm:previous.height_cm??"",
      neckCm:previous.neck_cm??"",
      abdomenCm:previous.abdomen_cm??"",
      waistCm:previous.waist_cm??"",
      hipCm:previous.hip_cm??"",
      bodyFatGoalPct:previous.body_fat_goal_pct??"",
      pain:previous.answers?.pain||"",
      health:previous.answers?.health||"",
      trainingHistory:previous.answers?.trainingHistory||"",
      experienceTime:previous.answers?.experienceTime||"",
      breakTime:previous.answers?.breakTime||"",
      recovery:previous.answers?.recovery||"",
      objectiveText:previous.answers?.objectiveText||""
    });
    setGoals(previous.goals||[]);
    setScreening({});
  },[previous]);

  const prior=useMemo(()=>({
    pain:previous?.answers?.pain||"",
    health:previous?.answers?.health||"",
    trainingHistory:previous?.answers?.trainingHistory||"",
    experienceTime:previous?.answers?.experienceTime||"",
    breakTime:previous?.answers?.breakTime||""
  }),[previous]);

  async function save(){
    try{
      const wasReassessment=reassessment;
      const data=await post<any>("/api/assessments",{
        assessmentType:wasReassessment?"REASSESSMENT":"INITIAL",
        previousAssessmentId:previous?.id,
        referenceSex:form.referenceSex,
        weightKg:form.weightKg,heightCm:form.heightCm,neckCm:form.neckCm,
        abdomenCm:form.abdomenCm,waistCm:form.waistCm,hipCm:form.hipCm,
        bodyFatGoalPct:form.bodyFatGoalPct,
        answers:{
          pain:form.pain,health:form.health,trainingHistory:form.trainingHistory,
          experienceTime:form.experienceTime,breakTime:form.breakTime,screening,
          recovery:form.recovery,objectiveText:form.objectiveText
        },
        goals
      });
      setMessage(data.composition?`Avaliação salva. Gordura corporal estimada: ${data.composition.bodyFatPct}%`:"Avaliação salva.");
      if(wasReassessment) navigate("/app/evolution");
      else navigate("/app");
    }catch(err){setMessage((err as Error).message)}
  }

  return <Shell title={reassessment?"Reavaliação":"Avaliação inicial"}><div className="stack">
    <div><div className="eyebrow">{reassessment?"REAVALIAÇÃO":"AVALIAÇÃO INICIAL"}</div><h1>{reassessment?"Atualize seu ponto atual":"Vamos conhecer seu ponto de partida"}</h1><p className="muted">{reassessment?"Os dados que existem no seu histórico foram trazidos como referência. O que nunca foi registrado antes continua em branco para você preencher agora.":"Preencha o que souber. Ao concluir, você volta para a Home e segue para a rotina esportiva."}</p></div>

    {reassessment&&previous&&<Card>
      <div className="eyebrow">{bodyOnlyPrevious?"AVALIAÇÃO CORPORAL INICIAL":"ÚLTIMA AVALIAÇÃO"}</div>
      <h2>{bodyOnlyPrevious?"Seu primeiro registro corporal":"Referência anterior"}</h2>
      {bodyOnlyPrevious&&<p className="muted">Essa avaliação antiga teve apenas dados corporais e cálculo pelo método da Marinha. Não houve preenchimento de anamnese, triagem de saúde ou histórico esportivo.</p>}
      <div className="mini-metrics">
        <span><small>Data</small><strong>{formatAssessmentDate(previous.assessment_date)}</strong></span>
        <span><small>Peso</small><strong>{previous.weight_kg!=null?`${formatMetric(previous.weight_kg)} kg`:"—"}</strong></span>
        <span><small>Gordura corporal</small><strong>{previous.body_fat_pct!=null?`${formatMetric(previous.body_fat_pct)}%`:"—"}</strong></span>
        <span><small>Massa sem gordura</small><strong>{previous.estimated_fat_free_mass_kg!=null?`${formatMetric(previous.estimated_fat_free_mass_kg)} kg`:"—"}</strong></span>
      </div>
      {previous.answers?.bodyFatGoalRange&&<div className="previous-box"><small>Meta registrada na época</small><strong>{previous.answers.bodyFatGoalRange}</strong></div>}
      {bodyOnlyPrevious&&<div className="info-box">Pescoço e abdômen/cintura não estavam disponíveis na fonte preservada. Por isso esses campos não foram inventados e ficam em branco nesta reavaliação.</div>}
    </Card>}

    <div className="progress-steps">{[0,1,2].map(i=><span className={i<=step?"active":""} key={i}/>)}</div>
    {message&&<div className="info-box">{message}</div>}

    {step===0&&<Card>
      <div className="eyebrow">1 • COMO VOCÊ ESTÁ?</div><h2>Saúde, cuidados e histórico de treino</h2>
      <div className="stack">
        {reassessment&&prior.pain&&<Previous label="Na avaliação anterior você informou" value={prior.pain}/>}<Field label="Dores, lesões ou limitações atuais"><textarea value={form.pain} onChange={e=>update("pain",e.target.value)} placeholder="Ex.: desconforto no Aquiles direito após corridas longas."/></Field>
        {reassessment&&prior.health&&<Previous label="Saúde e medicamentos anteriores" value={prior.health}/>}<Field label="Condição de saúde ou medicamento relevante para o treino"><textarea value={form.health} onChange={e=>update("health",e.target.value)} placeholder="Se não houver, escreva: nenhuma alteração relevante."/></Field>
        <div><span className="field-label">Triagem antes de aumentar a intensidade</span><div className="screening-list">{SCREENING.map(([key,label])=>{const value=screening[key];const prev=previous?.answers?.screening?.[key];return <div className="screening-row" key={key}><div className="grow"><strong>{label}</strong>{reassessment&&(prev==="yes"||prev==="no")&&<small>Anterior: {prev==="yes"?"Sim":"Não"}</small>}</div><div className="yes-no"><button type="button" className={value==="no"?"active":""} onClick={()=>setScreening(v=>({...v,[key]:"no"}))}>Não</button><button type="button" className={value==="yes"?"active warning":""} onClick={()=>setScreening(v=>({...v,[key]:"yes"}))}>Sim</button></div></div>})}</div>{Object.values(screening).includes("yes")&&<div className="attention-box">Há pelo menos um ponto que merece atenção antes de aumentar a intensidade. Essa informação ficará destacada no acompanhamento.</div>}</div>
        {reassessment&&prior.trainingHistory&&<Previous label="Continuidade anterior" value={prior.trainingHistory}/>}<Field label="Você está treinando atualmente?"><select value={form.trainingHistory} onChange={e=>update("trainingHistory",e.target.value)}><option value="">Selecione</option><option>Estou treinando regularmente</option><option>Treinei com algumas pausas</option><option>Fiquei um período sem treinar</option><option>Nunca treinei de forma estruturada</option></select></Field>
        {reassessment&&prior.experienceTime&&<Previous label="Experiência anterior" value={prior.experienceTime}/>}<Field label="Quanto tempo de experiência você tem com treino estruturado?"><select value={form.experienceTime} onChange={e=>update("experienceTime",e.target.value)}><option value="">Selecione</option><option>Nunca treinei</option><option>Menos de 6 meses</option><option>6 a 12 meses</option><option>1 a 2 anos</option><option>2 a 5 anos</option><option>Mais de 5 anos</option></select></Field>
        {reassessment&&prior.breakTime&&<Previous label="Tempo parado anterior" value={prior.breakTime}/>}<Field label="Se ficou parado, há quanto tempo?"><select value={form.breakTime} onChange={e=>update("breakTime",e.target.value)}><option value="">Não se aplica / estou treinando</option><option>Menos de 1 mês</option><option>1 a 3 meses</option><option>3 a 6 meses</option><option>6 a 12 meses</option><option>Mais de 1 ano</option></select></Field>
        <Field label="Sono, energia e recuperação"><textarea value={form.recovery} onChange={e=>update("recovery",e.target.value)} placeholder="Conte apenas o que considerar importante para o treino."/></Field>
      </div>
    </Card>}

    {step===1&&<Card><div className="eyebrow">2 • OBJETIVOS</div><h2>O que você quer conquistar?</h2><div className="chip-list">{GOALS.map(g=><button type="button" className={`chip-button ${goals.includes(g)?"active":""}`} onClick={()=>setGoals(v=>v.includes(g)?v.filter(x=>x!==g):[...v,g])} key={g}>{g}</button>)}</div><div className="top-space"><Field label="Algo mais específico?"><textarea value={form.objectiveText} onChange={e=>update("objectiveText",e.target.value)} placeholder="Ex.: quero completar 21 km e continuar ganhando massa muscular."/></Field></div></Card>}

    {step===2&&<Card><div className="eyebrow">3 • MEDIDAS</div><h2>{reassessment?"Confirme ou atualize suas medidas":"Registre suas medidas atuais"}</h2><p className="muted">As unidades permanecem visíveis e a estimativa usa as mesmas medidas em cada avaliação para permitir comparação.</p>
      <Field label="Referência da equação"><select value={form.referenceSex} onChange={e=>update("referenceSex",e.target.value)}><option value="male">Masculino</option><option value="female">Feminino</option></select></Field>
      <div className="form-grid top-space"><Measure label="Peso atual" unit="kg" value={form.weightKg} prior={previous?.weight_kg} placeholder="Ex.: 77,2" onChange={(v:string)=>update("weightKg",v)}/><Measure label="Altura" unit="cm" value={form.heightCm} prior={previous?.height_cm} placeholder="Ex.: 175" onChange={(v:string)=>update("heightCm",v)}/><Measure label="Circunferência do pescoço" unit="cm" value={form.neckCm} prior={previous?.neck_cm} placeholder="Ex.: 37,8" onChange={(v:string)=>update("neckCm",v)}/>{form.referenceSex==="male"?<Measure label="Circunferência abdominal" unit="cm" value={form.abdomenCm} prior={previous?.abdomen_cm} placeholder="Ex.: 81,8" onChange={(v:string)=>update("abdomenCm",v)}/>:<><Measure label="Circunferência da cintura" unit="cm" value={form.waistCm} prior={previous?.waist_cm} placeholder="Ex.: 72,0" onChange={(v:string)=>update("waistCm",v)}/><Measure label="Circunferência do quadril" unit="cm" value={form.hipCm} prior={previous?.hip_cm} placeholder="Ex.: 98,0" onChange={(v:string)=>update("hipCm",v)}/></>}<Measure label="Meta de gordura corporal" unit="%" value={form.bodyFatGoalPct} prior={previous?.body_fat_goal_pct} placeholder="Ex.: 10" onChange={(v:string)=>update("bodyFatGoalPct",v)}/></div>
      {previous&&<div className="mini-metrics"><span>Anterior: <strong>{previous.body_fat_pct??"—"}%</strong> gordura estimada</span><span><strong>{previous.estimated_fat_free_mass_kg??"—"} kg</strong> massa sem gordura estimada</span></div>}
    </Card>}

    <div className="actions"><Button variant="secondary" disabled={step===0} onClick={()=>setStep(s=>s-1)}>Voltar</Button>{step===2?<Button onClick={save}>{reassessment?"Salvar reavaliação":"Concluir avaliação"}</Button>:<Button onClick={()=>setStep(s=>s+1)}>Continuar</Button>}</div>
  </div></Shell>;
}

function formatAssessmentDate(value:string){
  if(!value)return "—";
  const [y,m,d]=value.slice(0,10).split("-");
  return `${d}/${m}/${y}`;
}
function formatMetric(value:number){
  return Number.isInteger(Number(value))?String(Number(value)):Number(value).toFixed(1).replace(".",",");
}
function Previous({label,value}:{label:string;value:string}){return <div className="previous-box"><small>{label}</small><strong>{value}</strong></div>}
function Measure({label,unit,value,prior,placeholder,onChange}:{label:string;unit:string;value:string;prior?:number;placeholder:string;onChange:(v:string)=>void}){return <Field label={label} unit={unit} hint={prior!=null?`Anterior: ${prior} ${unit}`:undefined}><input inputMode="decimal" value={value} onChange={e=>onChange(e.target.value.replace(",","."))} placeholder={placeholder}/></Field>}
