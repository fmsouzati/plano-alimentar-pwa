import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Field, Shell } from "../components";
import { api, get, post, put } from "../lib/api";
import { navigate, scrollToTop } from "../lib/router";
import { HealthConsentGate, HealthConsentMissingNotice } from "./PrivacyPages";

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

const COMPOSITION_METHODS=[
  ["US_NAVY","Método da Marinha"],
  ["SKINFOLD_3","Dobras cutâneas • 3 pontos"],
  ["SKINFOLD_7","Dobras cutâneas • 7 pontos"],
  ["BIOIMPEDANCE","Bioimpedância"],
  ["MANUAL","Percentual informado pelo profissional"]
] as const;

const SKINFOLD_LABELS:Record<string,string>={
  chest:"Peitoral",
  midaxillary:"Axilar média",
  triceps:"Tríceps",
  subscapular:"Subescapular",
  abdomen:"Abdominal",
  suprailiac:"Suprailíaca",
  thigh:"Coxa"
};

const SLEEP_HOURS=["Durmo menos de 6 horas","Durmo de 6 a 7 horas","Durmo de 7 a 8 horas","Durmo mais de 8 horas"];
const SLEEP_QUALITY=["Acordo descansado","Acordo cansado","Não durmo direito","Acordo várias vezes à noite"];
function readRecovery(value:string){
 const lines=value.split("\n");
 const hours=lines.find(l=>l.startsWith("Horas de sono: "))?.slice(15)||"";
 const quality=(lines.find(l=>l.startsWith("Qualidade do sono: "))?.slice(19)||"").split(" • ").filter(x=>SLEEP_QUALITY.includes(x));
 const notes=lines.filter(l=>!l.startsWith("Horas de sono: ")&&!l.startsWith("Qualidade do sono: ")).join("\n");
 return {hours,quality,notes};
}
function writeRecovery(hours:string,quality:string[],notes:string){return [hours?`Horas de sono: ${hours}`:"",quality.length?`Qualidade do sono: ${quality.join(" • ")}`:"",notes].filter(Boolean).join("\n")}
const emptyForm={
  compositionMethod:"US_NAVY",referenceSex:"male",weightKg:"",heightCm:"",neckCm:"",abdomenCm:"",waistCm:"",hipCm:"",
  measuredBodyFatPct:"",skinfolds:{chest:"",midaxillary:"",triceps:"",subscapular:"",abdomen:"",suprailiac:"",thigh:""},
  bodyFatGoalPct:"",pain:"",health:"",trainingHistory:"",experienceTime:"",breakTime:"",recovery:"",objectiveText:""
};

export function AssessmentPage(){
  const params=new URLSearchParams(window.location.search);
  const athleteId=params.get("athlete");
  const intakeId=params.get("intake");
  const [review,setReview]=useState(false);
  const recordId=params.get("record");
  const [viewOnly,setViewOnly]=useState(!!recordId);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [history,setHistory]=useState<any[]>([]);
  const [healthConsent,setHealthConsent]=useState(true);
  const [step,setStep]=useState(0);
  const [goals,setGoals]=useState<string[]>([]);
  const [message,setMessage]=useState("");
  useEffect(()=>{if(message)document.getElementById("assessment-feedback")?.scrollIntoView({block:"center",behavior:"smooth"})},[message]);
  const [screening,setScreening]=useState<Record<string,"yes"|"no">>({});
  const [screeningDetails,setScreeningDetails]=useState<Record<string,string>>({});
  const [screeningEditing,setScreeningEditing]=useState<Record<string,boolean>>({});
  const [form,setForm]=useState<any>(emptyForm);
  const hydrated=useRef(false);

  useEffect(()=>{
    if(!athleteId)return;
    get(`/api/assessments?athleteUserId=${encodeURIComponent(athleteId)}`).then((x:any)=>{setHistory(x.assessments||[]);setHealthConsent(x.healthConsent!==false)}).catch(e=>setMessage(e.message)).finally(()=>setLoading(false));
  },[athleteId]);
  const previous=recordId?history.find(x=>x.id===recordId):history.at(-1);
  const reassessment=recordId?previous?.assessment_type==="REASSESSMENT":!!previous;
  const bodyOnlyPrevious=previous?.assessment_scope==="BODY_COMPOSITION_ONLY";
  const update=(k:string,v:any)=>setForm((f:any)=>({...f,[k]:v}));
  const updateSkinfold=(k:string,v:string)=>setForm((f:any)=>({...f,skinfolds:{...f.skinfolds,[k]:v.replace(",",".")}}));

  useEffect(()=>{
    if(!previous || hydrated.current||intakeId)return;
    hydrated.current=true;
    setForm({
      compositionMethod:previous.answers?.compositionMethod||"US_NAVY",
      referenceSex:previous.reference_sex||"male",
      weightKg:previous.weight_kg??"",
      heightCm:previous.height_cm??"",
      neckCm:previous.neck_cm??"",
      abdomenCm:previous.abdomen_cm??"",
      waistCm:previous.waist_cm??"",
      hipCm:previous.hip_cm??"",
      measuredBodyFatPct:previous.answers?.measuredBodyFatPct??"",
      skinfolds:{...emptyForm.skinfolds,...(previous.answers?.skinfolds||{})},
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
    setScreening(recordId?(previous.answers?.screening||{}):{});
    setScreeningDetails(recordId?(previous.answers?.screeningDetails||{}):{});
    setScreeningEditing({});
  },[previous]);

  const stepMounted=useRef(false);
  useEffect(()=>{if(!stepMounted.current){stepMounted.current=true;return}if(!message)scrollToTop()},[step,review]);

  // Rascunho local da avaliação solicitada pelo Personal: sair da tela não apaga o que já foi preenchido.
  const draftKey=intakeId?`assessment-draft:${intakeId}`:"";
  const draftLoaded=useRef(false);
  useEffect(()=>{
    if(!draftKey||draftLoaded.current)return;
    draftLoaded.current=true;
    try{
      const raw=localStorage.getItem(draftKey);if(!raw)return;
      const d=JSON.parse(raw);
      if(d.form)setForm((f:any)=>({...f,...d.form,skinfolds:{...f.skinfolds,...(d.form.skinfolds||{})}}));
      if(Array.isArray(d.goals))setGoals(d.goals);
      if(d.screening)setScreening(d.screening);
      if(d.screeningDetails)setScreeningDetails(d.screeningDetails);
      if(typeof d.step==="number")setStep(d.step);
    }catch{localStorage.removeItem(draftKey)}
  },[draftKey]);
  useEffect(()=>{
    if(!draftKey||!draftLoaded.current)return;
    try{localStorage.setItem(draftKey,JSON.stringify({form,goals,screening,screeningDetails,step,savedAt:Date.now()}))}catch{}
  },[draftKey,form,goals,screening,screeningDetails,step]);

  const prior=useMemo(()=>({
    pain:previous?.answers?.pain||"",
    health:previous?.answers?.health||"",
    trainingHistory:previous?.answers?.trainingHistory||"",
    experienceTime:previous?.answers?.experienceTime||"",
    breakTime:previous?.answers?.breakTime||""
  }),[previous]);

  function validate(index:number){
    if(index===0){
      if(!String(form.pain).trim()||!String(form.health).trim()||!form.trainingHistory||!form.experienceTime||SCREENING.some(([k])=>!["yes","no"].includes(screening[k])))return "Preencha dores, saúde, histórico e experiência e responda todas as perguntas de triagem. Se não houver alterações, informe nenhuma.";
      if(SCREENING.some(([k])=>screening[k]==="yes"&&!String(screeningDetails[k]||"").trim()))return "Descreva cada resposta \"Sim\" da triagem no campo logo abaixo da pergunta.";
      if(SCREENING.some(([k])=>screening[k]==="yes"&&screeningEditing[k]))return "Toque em \"Salvar\" na descrição da triagem antes de continuar.";
    }
    if(index===1&&!goals.length&&!String(form.objectiveText).trim())return "Informe pelo menos um objetivo.";
    if(index===2){
      const positive=(v:any)=>Number.isFinite(Number(v))&&Number(v)>0;
      if(!positive(form.weightKg)||!positive(form.heightCm))return "Informe peso e altura válidos.";
      const keys=form.compositionMethod==="SKINFOLD_7"?Object.keys(emptyForm.skinfolds):form.compositionMethod==="SKINFOLD_3"?(form.referenceSex==="male"?["chest","abdomen","thigh"]:["triceps","suprailiac","thigh"]):[];
      if(keys.some(k=>!positive(form.skinfolds[k])))return "Preencha todas as dobras do protocolo.";
      if(form.compositionMethod==="US_NAVY"&&!(positive(form.neckCm)&&(form.referenceSex==="male"?positive(form.abdomenCm):positive(form.waistCm)&&positive(form.hipCm))))return "Preencha todas as medidas do protocolo.";
      if(["BIOIMPEDANCE","MANUAL"].includes(form.compositionMethod)&&(!positive(form.measuredBodyFatPct)||Number(form.measuredBodyFatPct)>70))return "Informe um percentual de gordura válido.";
    }
    return "";
  }
  function next(){const issue=viewOnly?"":validate(step);setMessage(issue);if(!issue)setStep(v=>v+1)}
  async function save(){
    if(busy||viewOnly)return;
    for(let i=0;i<3;i++){const issue=validate(i);if(issue){setReview(false);setStep(i);setMessage(issue);return}}
    setBusy(true);
    try{
      const wasReassessment=reassessment;
      if(!athleteId){setMessage("Selecione um aluno antes de registrar a avaliação.");return}
      const payload={
        athleteUserId:athleteId,
        ...(intakeId?{intakeRequestId:intakeId}:{}),
        assessmentType:wasReassessment?"REASSESSMENT":"INITIAL",
        previousAssessmentId:recordId?previous?.previous_assessment_id:previous?.id,
        compositionMethod:form.compositionMethod,
        referenceSex:form.referenceSex,
        weightKg:form.weightKg,heightCm:form.heightCm,neckCm:form.neckCm,
        abdomenCm:form.abdomenCm,waistCm:form.waistCm,hipCm:form.hipCm,
        measuredBodyFatPct:form.measuredBodyFatPct,
        skinfolds:Object.fromEntries(Object.entries(form.skinfolds||{}).map(([key,value])=>[key,Number(value)||null])),
        bodyFatGoalPct:form.bodyFatGoalPct,
        answers:{
          pain:form.pain,health:form.health,trainingHistory:form.trainingHistory,
          experienceTime:form.experienceTime,breakTime:form.breakTime,screening,
          screeningDetails:Object.fromEntries(SCREENING.filter(([k])=>screening[k]==="yes").map(([k])=>[k,String(screeningDetails[k]||"").trim()])),
          recovery:form.recovery,objectiveText:form.objectiveText
        },
        goals
      };
      const data=recordId?await put<any>(`/api/assessments/${encodeURIComponent(recordId)}`,payload):await post<any>("/api/assessments",payload);
      setMessage(data.composition?`Avaliação salva. Gordura corporal estimada: ${data.composition.bodyFatPct}%`:"Avaliação salva.");
      if(draftKey)localStorage.removeItem(draftKey);
      navigate(intakeId?"/app":`/app/athlete?athlete=${encodeURIComponent(athleteId)}`);
    }catch(err){setMessage((err as Error).message)}finally{setBusy(false)}
  }

  if(!athleteId)return <Shell title="Avaliação"><Card><div className="eyebrow">AVALIAÇÃO</div><h2>Selecione um aluno</h2><p className="muted">A anamnese e a avaliação são registradas pelo Personal dentro do perfil do aluno.</p><Button onClick={()=>navigate("/app/trainer")}>Abrir meus alunos</Button></Card></Shell>;

  if(loading)return <Shell title=""><div className="skeleton tall"/></Shell>;
  if(recordId&&!previous)return <Shell title=""><Card><p>{message||"Avaliação não encontrada."}</p><Button onClick={()=>navigate(`/app/athlete?athlete=${encodeURIComponent(athleteId)}`)}>Voltar ao aluno</Button></Card></Shell>;
  return <Shell title={reassessment?"Reavaliação do aluno":"Avaliação do aluno"}><HealthConsentGate skip={!intakeId}><div className="stack intake-assessment">
    {!intakeId&&!healthConsent&&<HealthConsentMissingNotice/>}
    <div><div className="eyebrow">ANAMNESE E AVALIAÇÃO</div><h1>{recordId?(viewOnly?"Visualizar avaliação":"Editar avaliação"):intakeId?"Sua avaliação":reassessment?"Reavaliar aluno":"Avaliação inicial"}</h1></div>

    {reassessment&&previous&&<Card>
      <div className="eyebrow">{bodyOnlyPrevious?"AVALIAÇÃO CORPORAL INICIAL":"ÚLTIMA AVALIAÇÃO"}</div>
      <h2>{bodyOnlyPrevious?"Seu primeiro registro corporal":"Referência anterior"}</h2>
      <div className="mini-metrics">
        <span><small>Data</small><strong>{formatAssessmentDate(previous.assessment_date)}</strong></span>
        <span><small>Peso</small><strong>{previous.weight_kg!=null?`${formatMetric(previous.weight_kg)} kg`:"—"}</strong></span>
        <span><small>Gordura corporal</small><strong>{previous.body_fat_pct!=null?`${formatMetric(previous.body_fat_pct)}%`:"—"}</strong></span>
        <span><small>Massa magra</small><strong>{previous.estimated_fat_free_mass_kg!=null?`${formatMetric(previous.estimated_fat_free_mass_kg)} kg`:"—"}</strong></span>
      </div>
      {previous.answers?.bodyFatGoalRange&&<div className="previous-box"><small>Meta registrada na época</small><strong>{previous.answers.bodyFatGoalRange}</strong></div>}
    </Card>}

    <div className="progress-steps">{[0,1,2].map(i=><span className={i<=step?"active":""} key={i}/>)}</div>
    {review&&message&&<div id="assessment-feedback" className="error-box" role="alert">{message}</div>}

    {recordId&&viewOnly&&<div className="actions assessment-delete-row"><Button variant="ghost" disabled={busy} onClick={async()=>{if(!window.confirm("Excluir definitivamente esta avaliação?"))return;setBusy(true);try{await api(`/api/assessments/${encodeURIComponent(recordId)}`,{method:"DELETE"});navigate(`/app/athlete?athlete=${encodeURIComponent(athleteId)}`)}catch(err){setMessage((err as Error).message)}finally{setBusy(false)}}}>Excluir avaliação</Button></div>}
    {(review||(recordId&&viewOnly&&!!previous))&&(()=>{const mode=review?"review":"view";const yes=SCREENING.filter(([k])=>screening[k]==="yes");const measures=[["Peso",form.weightKg,"kg"],["Altura",form.heightCm,"cm"],["Pescoço",form.neckCm,"cm"],["Abdômen",form.abdomenCm,"cm"],["Cintura",form.waistCm,"cm"],["Quadril",form.hipCm,"cm"],["Gordura",form.measuredBodyFatPct,"%"],["Meta de gordura",form.bodyFatGoalPct,"%"],...Object.entries(form.skinfolds||{}).map(([k,v])=>[SKINFOLD_LABELS[k],v,"mm"])].filter(x=>x[1]!==""&&x[1]!==null&&x[1]!==undefined);const history=[form.trainingHistory,form.experienceTime&&`Experiência: ${form.experienceTime}`,form.breakTime&&`Parado: ${form.breakTime}`].filter(Boolean);return <div className="assessment-review">
      {mode==="review"?<Card className="assessment-review-hero"><div className="eyebrow">QUASE LÁ</div><h2>Confira sua avaliação</h2><p>Seu Personal vai usar estas respostas para montar a prescrição do seu próximo treino.</p></Card>:<Card className="assessment-review-hero"><div className="eyebrow">{previous?.answers?.reportedByAthlete?"INFORMADA PELO ATLETA":"REGISTRADA PELO PERSONAL"} • {String(previous?.assessment_date||"").slice(0,10).split("-").reverse().join("/")}</div><h2>{previous?.assessment_type==="REASSESSMENT"?"Reavaliação":"Avaliação inicial"}</h2><div className="review-hero-metrics">{[["Peso",previous?.weight_kg,"kg"],["Gordura",previous?.body_fat_pct,"%"],["Massa magra",previous?.estimated_fat_free_mass_kg,"kg"],["Massa de gordura",previous?.estimated_body_fat_kg,"kg"]].filter(x=>x[1]!==null&&x[1]!==undefined&&x[1]!=="").map(([l,v,u])=><div key={String(l)}><strong>{String(v).replace(".",",")}<span>{u}</span></strong><small>{l}</small></div>)}</div></Card>}
      <Card className="assessment-review-section"><h3><span aria-hidden="true">🎯</span> Objetivos</h3><div className="review-chips">{goals.map(g=><span key={g} className="review-chip">{g}</span>)}</div>{form.objectiveText&&<p className="review-text">{form.objectiveText}</p>}</Card>
      <Card className="assessment-review-section"><h3><span aria-hidden="true">❤️</span> Saúde</h3><dl className="review-list"><div><dt>Dores ou limitações</dt><dd>{form.pain}</dd></div><div><dt>Saúde e medicamentos</dt><dd>{form.health}</dd></div></dl>
        {yes.length?<div className="review-attention"><strong>Pontos de atenção na triagem</strong>{yes.map(([k,label])=><p key={k}><span>{label}</span>{screeningDetails[k]&&<em>{screeningDetails[k]}</em>}</p>)}</div>:<div className="review-ok">✓ Triagem sem pontos de atenção</div>}</Card>
      <Card className="assessment-review-section"><h3><span aria-hidden="true">🏋️</span> Histórico de treino</h3><div className="review-chips">{history.map(h=><span key={h} className="review-chip muted-chip">{h}</span>)}</div>{form.recovery&&<p className="review-text">{form.recovery}</p>}</Card>
      <Card className="assessment-review-section"><h3><span aria-hidden="true">📏</span> Medidas</h3><div className="review-measures">{measures.map(([label,value,unit])=><div key={label} className="review-measure"><small>{label}</small><strong>{value}<span> {unit}</span></strong></div>)}</div><p className="review-meta">{COMPOSITION_METHODS.find(x=>x[0]===form.compositionMethod)?.[1]} • Referência {form.referenceSex==="female"?"feminina":"masculina"}</p></Card>
      {mode==="review"?<><p className="muted review-share">As informações serão compartilhadas com seu Personal.</p>
      <div className="actions review-actions"><Button variant="secondary" onClick={()=>{setReview(false);setStep(0)}}>Editar respostas</Button><Button disabled={busy} onClick={save}>Enviar avaliação</Button></div></>
      :<div className="actions review-actions"><Button variant="secondary" onClick={()=>navigate(`/app/athlete?athlete=${encodeURIComponent(athleteId)}`)}>Voltar ao aluno</Button><Button onClick={()=>{setViewOnly(false);setStep(0)}}>Editar avaliação</Button></div>}
    </div>})()}
    <fieldset hidden={review||(!!recordId&&viewOnly&&!!previous)} className="assessment-readonly" disabled={viewOnly||busy}>
    {step===0&&<Card>
      <div className="eyebrow">1 • COMO VOCÊ ESTÁ?</div><h2>Saúde, cuidados e histórico de treino</h2>
      <div className="stack">
        {reassessment&&prior.pain&&<Previous label="Na avaliação anterior você informou" value={prior.pain}/>}<Field label="Dores, lesões ou limitações atuais"><textarea value={form.pain} onChange={e=>update("pain",e.target.value)} placeholder="Ex.: desconforto no Aquiles direito após corridas longas."/></Field>
        {reassessment&&prior.health&&<Previous label="Saúde e medicamentos anteriores" value={prior.health}/>}<Field label="Condição de saúde ou medicamento relevante para o treino"><textarea value={form.health} onChange={e=>update("health",e.target.value)} placeholder="Se não houver, escreva: nenhuma alteração relevante."/></Field>
        <div><span className="field-label">Triagem</span><div className="screening-list">{SCREENING.map(([key,label])=>{const value=screening[key];const prev=previous?.answers?.screening?.[key];return <div className="screening-row" key={key}><div className="grow"><strong>{label}</strong>{reassessment&&(prev==="yes"||prev==="no")&&<small>Anterior: {prev==="yes"?"Sim":"Não"}</small>}</div><div className="yes-no"><button type="button" className={value==="no"?"active":""} onClick={()=>setScreening(v=>({...v,[key]:"no"}))}>Não</button><button type="button" className={value==="yes"?"active warning":""} onClick={()=>{setScreening(v=>({...v,[key]:"yes"}));if(!String(screeningDetails[key]||"").trim())setScreeningEditing(v=>({...v,[key]:true}))}}>Sim</button></div>{value==="yes"&&<div className="screening-detail">{screeningEditing[key]||!String(screeningDetails[key]||"").trim()?<><label className="field"><span className="field-label">Conte um pouco mais</span><textarea maxLength={1000} value={screeningDetails[key]||""} placeholder="Ex.: o médico pediu para evitar carga alta no joelho direito." onChange={e=>setScreeningDetails(v=>({...v,[key]:e.target.value}))}/></label><Button type="button" disabled={!String(screeningDetails[key]||"").trim()} onClick={()=>setScreeningEditing(v=>({...v,[key]:false}))}>Salvar</Button></>:<div className="screening-detail-saved"><p>{screeningDetails[key]}</p><Button type="button" variant="secondary" onClick={()=>setScreeningEditing(v=>({...v,[key]:true}))}>Editar</Button></div>}</div>}</div>})}</div>{Object.values(screening).includes("yes")&&<div className="attention-box">Há pelo menos uma resposta que merece atenção do Personal antes de aumentar a intensidade.</div>}</div>
        {reassessment&&prior.trainingHistory&&<Previous label="Continuidade anterior" value={prior.trainingHistory}/>}<Field label="Você está treinando atualmente?"><select value={form.trainingHistory} onChange={e=>update("trainingHistory",e.target.value)}><option value="">Selecione</option><option>Estou treinando regularmente</option><option>Treinei com algumas pausas</option><option>Fiquei um período sem treinar</option><option>Nunca treinei de forma estruturada</option></select></Field>
        {reassessment&&prior.experienceTime&&<Previous label="Experiência anterior" value={prior.experienceTime}/>}<Field label="Quanto tempo de experiência você tem com treino estruturado?"><select value={form.experienceTime} onChange={e=>update("experienceTime",e.target.value)}><option value="">Selecione</option><option>Nunca treinei</option><option>Menos de 6 meses</option><option>6 a 12 meses</option><option>1 a 2 anos</option><option>2 a 5 anos</option><option>Mais de 5 anos</option></select></Field>
        {reassessment&&prior.breakTime&&<Previous label="Tempo parado anterior" value={prior.breakTime}/>}<Field label="Se ficou parado, há quanto tempo?"><select value={form.breakTime} onChange={e=>update("breakTime",e.target.value)}><option value="">Não se aplica / estou treinando</option><option>Menos de 1 mês</option><option>1 a 3 meses</option><option>3 a 6 meses</option><option>6 a 12 meses</option><option>Mais de 1 ano</option></select></Field>
        <section className="stack"><h3>Sono e recuperação</h3><span className="field-label">Quantas horas costuma dormir?</span><div className="chip-list">{SLEEP_HOURS.map(h=><button key={h} type="button" aria-pressed={readRecovery(form.recovery).hours===h} className={`chip-button ${readRecovery(form.recovery).hours===h?"active":""}`} onClick={()=>{const r=readRecovery(form.recovery);update("recovery",writeRecovery(h,r.quality,r.notes))}}>{h}</button>)}</div><span className="field-label">Como costuma acordar ou dormir? Selecione todas que se aplicam.</span><div className="chip-list">{SLEEP_QUALITY.map(q=><button key={q} type="button" aria-pressed={readRecovery(form.recovery).quality.includes(q)} className={`chip-button ${readRecovery(form.recovery).quality.includes(q)?"active":""}`} onClick={()=>{const r=readRecovery(form.recovery);update("recovery",writeRecovery(r.hours,r.quality.includes(q)?r.quality.filter(x=>x!==q):[...r.quality,q],r.notes))}}>{q}</button>)}</div><Field label="Observações sobre sono e recuperação (opcional)"><textarea value={readRecovery(form.recovery).notes} onChange={e=>{const r=readRecovery(form.recovery);update("recovery",writeRecovery(r.hours,r.quality,e.target.value))}} placeholder="Conte apenas o que considerar importante para o treino."/></Field></section>
      </div>
    </Card>}

    {step===1&&<Card><div className="eyebrow">2 • OBJETIVOS</div><h2>O que você quer conquistar?</h2><div className="chip-list">{GOALS.map(g=><button type="button" className={`chip-button ${goals.includes(g)?"active":""}`} onClick={()=>setGoals(v=>v.includes(g)?v.filter(x=>x!==g):[...v,g])} key={g}>{g}</button>)}</div><div className="top-space"><Field label="Algo mais específico?"><textarea value={form.objectiveText} onChange={e=>update("objectiveText",e.target.value)} placeholder="Ex.: quero completar 21 km e continuar ganhando massa muscular."/></Field></div></Card>}
    {step===2&&<Card>
      <div className="eyebrow">3 • COMPOSIÇÃO CORPORAL</div>
      <h2>{reassessment?"Atualize as medidas":"Registre as medidas atuais"}</h2>

      <Field label="Método de avaliação">
        <select value={form.compositionMethod} onChange={e=>update("compositionMethod",e.target.value)}>
          {COMPOSITION_METHODS.map(([value,label])=><option key={value} value={value}>{intakeId&&value==="MANUAL"?"Percentual medido e informado":label}</option>)}
        </select>
      </Field>

      <div className="form-grid top-space">
        <Measure label="Peso atual" unit="kg" value={form.weightKg} prior={previous?.weight_kg} placeholder="Ex.: 70,0" onChange={(v:string)=>update("weightKg",v)}/>
        <Measure label="Altura" unit="cm" value={form.heightCm} prior={previous?.height_cm} placeholder="Ex.: 175" onChange={(v:string)=>update("heightCm",v)}/>
      </div>

      {(form.compositionMethod==="US_NAVY"||form.compositionMethod.startsWith("SKINFOLD"))&&
        <Field label="Referência do protocolo">
          <select value={form.referenceSex} onChange={e=>update("referenceSex",e.target.value)}>
            <option value="male">Masculino</option>
            <option value="female">Feminino</option>
          </select>
        </Field>}

      {form.compositionMethod==="US_NAVY"&&<div className="form-grid top-space">
        <Measure label="Pescoço" unit="cm" value={form.neckCm} prior={previous?.neck_cm} placeholder="Ex.: 37,0" onChange={(v:string)=>update("neckCm",v)}/>
        {form.referenceSex==="male"
          ? <Measure label="Abdômen" unit="cm" value={form.abdomenCm} prior={previous?.abdomen_cm} placeholder="Ex.: 78,0" onChange={(v:string)=>update("abdomenCm",v)}/>
          : <>
              <Measure label="Cintura" unit="cm" value={form.waistCm} prior={previous?.waist_cm} placeholder="Ex.: 72,0" onChange={(v:string)=>update("waistCm",v)}/>
              <Measure label="Quadril" unit="cm" value={form.hipCm} prior={previous?.hip_cm} placeholder="Ex.: 98,0" onChange={(v:string)=>update("hipCm",v)}/>
            </>}
      </div>}

      {form.compositionMethod==="SKINFOLD_3"&&<div className="skinfold-grid top-space">
        {(form.referenceSex==="male"?["chest","abdomen","thigh"]:["triceps","suprailiac","thigh"]).map(key=>
          <Measure key={key} label={SKINFOLD_LABELS[key]} unit="mm" value={form.skinfolds[key]} placeholder="Ex.: 12" onChange={(v:string)=>updateSkinfold(key,v)}/>
        )}
      </div>}

      {form.compositionMethod==="SKINFOLD_7"&&<div className="skinfold-grid top-space">
        {["chest","midaxillary","triceps","subscapular","abdomen","suprailiac","thigh"].map(key=>
          <Measure key={key} label={SKINFOLD_LABELS[key]} unit="mm" value={form.skinfolds[key]} placeholder="Ex.: 12" onChange={(v:string)=>updateSkinfold(key,v)}/>
        )}
      </div>}

      {(form.compositionMethod==="BIOIMPEDANCE"||form.compositionMethod==="MANUAL")&&
        <div className="top-space">
          <Measure label="Gordura corporal informada" unit="%" value={form.measuredBodyFatPct} placeholder="Ex.: 14,2" onChange={(v:string)=>update("measuredBodyFatPct",v)}/>
        </div>}

      <div className="top-space">
        <Measure label="Meta de gordura corporal" unit="%" value={form.bodyFatGoalPct} prior={previous?.body_fat_goal_pct} placeholder="Ex.: 10" onChange={(v:string)=>update("bodyFatGoalPct",v)}/>
      </div>

      {previous&&<div className="mini-metrics">
        <span><small>Gordura anterior</small><strong>{previous.body_fat_pct??"—"}%</strong></span>
        <span><small>Massa magra anterior</small><strong>{previous.estimated_fat_free_mass_kg??"—"} kg</strong></span>
      </div>}
    </Card>}

    </fieldset>
    {!review&&message&&<div id="assessment-feedback" className="error-box" role="alert">{message}</div>}
    {!review&&!(recordId&&viewOnly&&previous)&&<div className="actions"><Button variant="secondary" disabled={step===0||busy} onClick={()=>setStep(s=>s-1)}>Voltar</Button>{step===2?(viewOnly?<Button onClick={()=>navigate(`/app/athlete?athlete=${encodeURIComponent(athleteId)}`)}>Voltar ao aluno</Button>:<Button disabled={busy} onClick={()=>{if(intakeId){const issue=validate(2);setMessage(issue);if(!issue)setReview(true)}else void save()}}>{busy?"Salvando…":intakeId?"Revisar avaliação":recordId?"Salvar alterações":reassessment?"Salvar reavaliação":"Concluir avaliação"}</Button>):<Button disabled={busy} onClick={next}>Continuar</Button>}</div>}
  </div></HealthConsentGate></Shell>;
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
