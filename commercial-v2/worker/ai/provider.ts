import type { Env, TrainingPlanPayload } from "../types";
import { routineInterpretationSchema, trainingPlanSchema } from "./schema";

type PlanContext = { durationWeeks: number; objectiveText: string; assessment: any; routine: any };
export type RoutineInterpretation = {
  summary: string;
  sessions: Array<{
    dayOfWeek: number;
    orderInDay: number;
    modality: string;
    sessionType: string;
    details: { stations: string[]; notes: string };
  }>;
};

const planInstructions = `Você é um motor de planejamento esportivo. Gere um RASCUNHO de treino em pt-BR para revisão humana.
Use apenas os dados fornecidos. Não diagnostique doenças nem prometa resultados.
Não copie a rotina semanal de forma cega: analise recuperação, quantidade de sessões consecutivas, experiência, objetivo, dores/limitações e preferências.
Quando houver musculação Full Body em frequência alta, distribua estímulos e recuperação de forma plausível, evitando repetir o mesmo treino pesado todos os dias.
Para musculação, prefira exercícios específicos, com séries, repetições e descanso. Evite rótulos genéricos como 'empurrar horizontal' quando um exercício seguro e concreto puder ser proposto.
Para corrida, detalhe distância ou estrutura da sessão e intensidade/ritmo quando houver referência suficiente. Não invente pace absoluto se o contexto não trouxer base para isso.
Para HYROX, represente corrida e estações relevantes na lista de exercises; para simulado completo, use a lógica das estações oficiais quando isso fizer parte da rotina.
Para outras modalidades, preserve o vocabulário que o atleta reconhece no esporte e estruture a sessão em blocos úteis.
Ao apresentar textos ao usuário, corrija ortografia e acentuação do português brasileiro sem alterar o sentido do que ele informou.
Organize o ciclo inteiro com progressão coerente e mantenha o formato JSON exigido.`;

const routineInstructions = `Interprete a descrição de uma rotina esportiva em pt-BR e converta-a em sessões semanais estruturadas.
Não invente dias ou modalidades que não estejam explícitos ou claramente implícitos.
Use dayOfWeek 1=segunda até 7=domingo.
Para Musculação use tipos como Full Body, AB, ABC, ABCD ou mais, Upper / Lower, Push / Pull / Legs, Personalizado ou Quero que a IA sugira.
Para Corrida use Rodagem leve, Rodagem moderada, Ritmo / Tempo, Tiros / Intervalado, Fartlek, Subidas, Longão, Regenerativo ou Prova / Simulado.
Para HYROX use Corrida em fadiga, Técnica das estações, Força específica, Sessão híbrida, Simulado parcial ou Simulado completo.
Para Futebol/Vôlei use Treino completo, Técnico, Tático, Condicionamento físico, Jogo, Recreativo ou Recuperação quando aplicável.
Para Natação use Técnica, Contínuo leve, Aeróbio / Endurance, Intervalado, Velocidade / Sprint, Regenerativo, Águas abertas ou Prova / Simulado.
Se o usuário citar estações HYROX, coloque-as em details.stations.
Se houver incerteza, preserve-a em details.notes e escolha o tipo mais conservador.`;


function polishPtBr(value:string) {
  const normalized=String(value||"").trim()
    .replace(/\bconstancia\b/gi,"constância")
    .replace(/\bsaude\b/gi,"saúde")
    .replace(/\bmusculo\b/gi,"músculo")
    .replace(/\bmusculos\b/gi,"músculos")
    .replace(/\bcondicao\b/gi,"condição")
    .replace(/\bpreparacao\b/gi,"preparação");
  return normalized ? normalized.charAt(0).toLowerCase()+normalized.slice(1) : "o objetivo informado pelo atleta";
}

function phases(weeks: number) {
  if (weeks <= 4) return [{ name:"Adaptação e desenvolvimento", startWeek:1, endWeek:weeks, focus:"Consistência, técnica e ajuste gradual de carga." }];
  const a = Math.max(2, Math.round(weeks * .25));
  const b = Math.max(a + 1, Math.round(weeks * .67));
  const c = Math.max(b, weeks - 2);
  return [
    { name:"Base", startWeek:1, endWeek:a, focus:"Consistência, técnica e tolerância ao volume." },
    { name:"Desenvolvimento", startWeek:a+1, endWeek:b, focus:"Progressão gradual de volume e intensidade." },
    { name:"Específico", startWeek:b+1, endWeek:c, focus:"Aproximar o treino do objetivo principal." },
    { name:"Consolidação", startWeek:c+1, endWeek:weeks, focus:"Ajustar fadiga e consolidar o ciclo." }
  ].filter(p => p.startWeek <= p.endWeek);
}

const fullBodyTemplates = [
  [
    ["Supino inclinado", "3", "8–10", 90, "Controle a descida e mantenha amplitude confortável."],
    ["Puxada frontal", "3", "8–12", 90, "Evite compensar com balanço do tronco."],
    ["Agachamento búlgaro / Hack", "3", "8–10", 120, "Escolha a variação que mantenha boa técnica."],
    ["RDL / Stiff", "3", "8–10", 120, "Priorize controle de quadril e posterior de coxa."],
    ["Panturrilha em pé / máquina", "3", "12–15", 60, "Pausa curta no pico da contração."],
    ["Rosca direta na polia", "3", "8–10", 60, "Sem balanço do tronco."],
    ["Tríceps na polia com barra reta", "3", "12–15", 60, "Cotovelos estáveis."],
    ["Cable Crunch", "3", "10–15", 60, "Flexione o tronco sem puxar apenas com os braços."]
  ],
  [
    ["RDL / Stiff", "3", "8–10", 120, "Mantenha a coluna neutra e controle o alongamento."],
    ["Desenvolvimento com halteres", "3", "8–10", 90, "Movimento controlado e sem dor no ombro."],
    ["Crucifixo inverso", "3", "12–15", 60, "Foco em deltoide posterior e escápulas."],
    ["Remada baixa / apoiada", "3", "8–12", 90, "Conduza o movimento pelos cotovelos."],
    ["Leg Press / agachamento", "3", "10–12", 120, "Amplitude confortável e controle de joelhos."],
    ["Crossover baixo para cima", "3", "12–15", 60, "Controle a volta do cabo."],
    ["Rosca Scott unilateral", "3", "10–12", 60, "Sem retirar o braço do apoio."],
    ["Tríceps francês na polia", "3", "8–10", 60, "Controle a fase excêntrica."]
  ],
  [
    ["Supino inclinado", "3", "8–10", 90, "Mantenha as escápulas estáveis."],
    ["Voador / Peck Deck", "2", "12–15", 60, "Evite ultrapassar amplitude confortável."],
    ["Remada", "3", "8–12", 90, "Tronco estável."],
    ["Pulldown com corda", "3", "10–12", 75, "Controle a extensão dos ombros."],
    ["Leg Press / Hack", "3", "10–12", 120, "Progressão de carga sem perder amplitude."],
    ["Mesa flexora", "3", "10–12", 75, "Contração controlada."],
    ["Elevação lateral unilateral", "3", "12–15", 60, "Sem encolher os ombros."],
    ["Rosca banco inclinado", "3", "10", 60, "Controle a fase excêntrica."],
    ["Tríceps unilateral na polia", "3", "10–12", 60, "Cotovelos estáveis."],
    ["Elevação de joelhos na barra", "3", "10", 60, "Evite embalo excessivo."]
  ]
] as const;

function strengthExercises(index:number, priority:string) {
  const template = fullBodyTemplates[index % fullBodyTemplates.length];
  const extra = priority && priority !== "Equilibrado"
    ? ` Prioridade informada: ${priority}. Ajustar volume dessa região na revisão.`
    : "";
  return template.map(([name,sets,reps,rest,notes],i) => ({
    name,
    sets,
    reps,
    durationMinutes:0,
    restSeconds:rest,
    notes:i===0 ? `${notes}${extra}` : notes
  }));
}


function runningWorkout(session:any, weekNumber:number) {
  const type=String(session.sessionType||"Corrida");
  const progression=Math.max(0,weekNumber-1);

  if (/longão/i.test(type)) {
    const km=8+progression;
    return {
      details:`${km} km • intensidade confortável, predominantemente aeróbia. Ajustar conforme histórico e recuperação.`,
      exercise:{name:`Longão ${km} km`,sets:"1",reps:"Z2 / confortável",durationMinutes:70+progression*5,restSeconds:0,notes:"Priorize constância, hidratação e controle de esforço."}
    };
  }
  if (/tiro|interval/i.test(type)) {
    return {
      details:"Sessão intervalada • aquecimento + blocos rápidos + recuperação. Velocidade definida pela capacidade atual do atleta.",
      exercise:{name:"6 × 400 m",sets:"6",reps:"400 m forte controlado",durationMinutes:40,restSeconds:90,notes:"Recuperação leve entre os tiros. Não transformar todos os tiros em esforço máximo."}
    };
  }
  if (/ritmo|tempo/i.test(type)) {
    return {
      details:"Corrida de ritmo sustentado • esforço controlado e estável.",
      exercise:{name:"Bloco de ritmo",sets:"1",reps:"RPE 7/10",durationMinutes:40,restSeconds:0,notes:"Comece progressivamente e mantenha o ritmo sem sprint final obrigatório."}
    };
  }
  if (/regener/i.test(type)) {
    return {
      details:"Corrida regenerativa • intensidade baixa.",
      exercise:{name:"Rodagem regenerativa",sets:"1",reps:"Z1–Z2",durationMinutes:30,restSeconds:0,notes:"Sessão fácil para favorecer recuperação."}
    };
  }
  const km=5+Math.floor(progression/2);
  return {
    details:`${km} km • rodagem controlada. Intensidade compatível com conversa confortável.`,
    exercise:{name:`Rodagem ${km} km`,sets:"1",reps:"Z2 / confortável",durationMinutes:40,restSeconds:0,notes:"Mantenha esforço estável e técnica relaxada."}
  };
}

function hyroxWorkout(session:any) {
  const official=["SkiErg","Sled Push","Sled Pull","Burpee Broad Jumps","Row","Farmers Carry","Sandbag Lunges","Wall Balls"];
  const supplied=session.details?.stations||[];
  let stations=supplied.length?supplied:[];

  if(!stations.length&&/simulado completo/i.test(session.sessionType))stations=official;
  if(!stations.length&&/simulado parcial/i.test(session.sessionType))stations=official.slice(0,4);
  if(!stations.length&&/estaç/i.test(session.sessionType))stations=["SkiErg","Sled Push","Sled Pull","Wall Balls"];
  if(!stations.length&&/força/i.test(session.sessionType))stations=["Sled Push","Sled Pull","Farmers Carry","Sandbag Lunges"];
  if(!stations.length)stations=["Corrida em fadiga","SkiErg","Wall Balls"];

  return {
    details:`${session.sessionType}. Estrutura híbrida organizada em blocos de corrida e estações.`,
    exercises:stations.map((name:string)=>({
      name,
      sets:"1",
      reps:name==="Corrida em fadiga"?"Bloco de corrida":"Técnica / volume do dia",
      durationMinutes:name==="Corrida em fadiga"?8:6,
      restSeconds:60,
      notes:"Execução controlada, preservando técnica e transições."
    }))
  };
}

function genericSportWorkout(session:any) {
  const duration=session.modality==="Natação"?45:60;
  return {
    details:`${session.sessionType}. Sessão organizada de ${session.modality}, mantendo o foco definido na rotina.`,
    exercises:[{
      name:session.sessionType,
      sets:"1",
      reps:"Estrutura do dia",
      durationMinutes:duration,
      restSeconds:0,
      notes:"Ajustar volume e intensidade conforme resposta do atleta e orientação do plano."
    }]
  };
}

function normalizeRoutine(context:PlanContext) {
  const sessions = [...(context.routine?.sessions || [])].sort((a:any,b:any)=>a.dayOfWeek-b.dayOfWeek || a.orderInDay-b.orderInDay);
  const preferences = context.routine?.preferences || {};
  const desiredRestDays = Number(preferences.desiredRestDays ?? 1);
  const fullBody = sessions.filter((s:any)=>s.modality === "Musculação" && s.sessionType === "Full Body");

  // O mock de desenvolvimento aplica uma regra conservadora para não transformar 6–7 dias de Full Body em treino pesado diário.
  if (fullBody.length > 3) {
    const keepList = fullBody.slice(0,3);
    const removed = fullBody.slice(3);
    const keep = new Set(keepList.map((s:any)=>`${s.dayOfWeek}:${s.orderInDay}`));
    const normalized = sessions.filter((s:any) => {
      if (!(s.modality === "Musculação" && s.sessionType === "Full Body")) return true;
      return keep.has(`${s.dayOfWeek}:${s.orderInDay}`);
    });
    if (desiredRestDays > 0 && removed.length) {
      const chosen = removed.find((s:any)=>s.dayOfWeek===7) || removed[removed.length-1];
      normalized.push({
        dayOfWeek: chosen.dayOfWeek, orderInDay: 1, modality: "Descanso", sessionType: "Descanso",
        details: { stations: [], notes: "Descanso sugerido pelo planejamento para recuperar das sessões de corpo inteiro." }
      });
    }
    return normalized.sort((a:any,b:any)=>a.dayOfWeek-b.dayOfWeek || a.orderInDay-b.orderInDay);
  }
  return sessions;
}

function mockPlan(context: PlanContext): TrainingPlanPayload {
  const phaseList = phases(context.durationWeeks);
  const routine = normalizeRoutine(context);
  const preferences = context.routine?.preferences || {};
  const originalStrength = (context.routine?.sessions || []).filter((s:any)=>s.modality === "Musculação" && s.sessionType === "Full Body").length;
  const adjustedStrength = routine.filter((s:any)=>s.modality === "Musculação" && s.sessionType === "Full Body").length;
  const adjustmentNote = originalStrength > adjustedStrength
    ? ` A rotina cadastrada tinha ${originalStrength} sessões Full Body; o rascunho reduziu para ${adjustedStrength} sessões estruturadas por semana para preservar recuperação no modo de desenvolvimento.`
    : "";

  return {
    summary: `Plano de ${context.durationWeeks} semanas para ${polishPtBr(context.objectiveText)}.${adjustmentNote}`,
    durationWeeks: context.durationWeeks,
    phases: phaseList,
    weeks: Array.from({ length: context.durationWeeks }, (_, i) => {
      const weekNumber = i + 1;
      const phase = phaseList.find(p => weekNumber >= p.startWeek && weekNumber <= p.endWeek) || phaseList[0];
      let strengthIndex = 0;
      return {
        weekNumber,
        focus: phase.focus,
        sessions: routine.map((s: any) => {
          if (s.modality === "Musculação" && s.sessionType === "Full Body") {
            const index = strengthIndex++;
            return {
              dayOfWeek:s.dayOfWeek,
              modality:s.modality,
              sessionType:`Full Body ${["A","B","C"][index % 3]}`,
              title:`Musculação • Full Body ${["A","B","C"][index % 3]}`,
              details:`Semana ${weekNumber}. Sessão específica de corpo inteiro, com distribuição de padrões de movimento e recuperação entre treinos.`,
              exercises:strengthExercises(index, preferences.strengthPriority || "Equilibrado")
            };
          }
          if (s.modality === "Corrida") {
            const run=runningWorkout(s,weekNumber);
            return {
              dayOfWeek:s.dayOfWeek,
              modality:s.modality,
              sessionType:s.sessionType,
              title:`Corrida • ${s.sessionType}`,
              details:`Semana ${weekNumber}. ${run.details}`,
              exercises:[run.exercise]
            };
          }

          if (s.modality === "HYROX") {
            const hyrox=hyroxWorkout(s);
            return {
              dayOfWeek:s.dayOfWeek,
              modality:s.modality,
              sessionType:s.sessionType,
              title:`HYROX • ${s.sessionType}`,
              details:`Semana ${weekNumber}. ${hyrox.details}`,
              exercises:hyrox.exercises
            };
          }

          const generic=genericSportWorkout(s);
          return {
            dayOfWeek:s.dayOfWeek,
            modality:s.modality,
            sessionType:s.sessionType,
            title:`${s.modality} • ${s.sessionType}`,
            details:`Semana ${weekNumber}. ${generic.details}`,
            exercises:generic.exercises
          };
        })
      };
    })
  };
}

const modalityTypes: Record<string,string[]> = {
  "Musculação":["Full Body","AB","ABC","ABCD ou mais","Upper / Lower","Push / Pull / Legs","Quero que a IA sugira","Personalizado"],
  "Corrida":["Rodagem leve","Rodagem moderada","Ritmo / Tempo","Tiros / Intervalado","Fartlek","Subidas","Longão","Regenerativo","Prova / Simulado"],
  "HYROX":["Corrida em fadiga","Técnica das estações","Força específica","Sessão híbrida","Simulado parcial","Simulado completo"],
  "Futebol":["Treino completo","Técnico","Tático","Condicionamento físico","Jogo","Recreativo","Recuperação"],
  "Vôlei":["Treino completo","Técnico","Tático","Condicionamento físico","Jogo","Recreativo"],
  "Natação":["Técnica","Contínuo leve","Aeróbio / Endurance","Intervalado","Velocidade / Sprint","Regenerativo","Águas abertas","Prova / Simulado"],
  "Descanso":["Descanso"]
};

function inferSessionType(modality:string, slice:string) {
  if (modality==="Musculação") {
    if (slice.includes("full body")) return "Full Body";
    if (/\babc\b/.test(slice)) return "ABC";
    if (/\bab\b/.test(slice)) return "AB";
    if (slice.includes("upper") || slice.includes("lower")) return "Upper / Lower";
    if (slice.includes("push") || slice.includes("pull") || slice.includes("legs")) return "Push / Pull / Legs";
    return "Quero que a IA sugira";
  }
  if (modality==="Corrida") {
    if (slice.includes("long")) return "Longão";
    if (slice.includes("tiro") || slice.includes("interval")) return "Tiros / Intervalado";
    if (slice.includes("fartlek")) return "Fartlek";
    if (slice.includes("subida")) return "Subidas";
    if (slice.includes("ritmo") || slice.includes("tempo")) return "Ritmo / Tempo";
    if (slice.includes("regener")) return "Regenerativo";
    if (slice.includes("leve")) return "Rodagem leve";
    return "Rodagem moderada";
  }
  if (modality==="Futebol" || modality==="Vôlei") {
    if (slice.includes("jogo")) return "Jogo";
    if (slice.includes("recre")) return "Recreativo";
    if (slice.includes("técn") || slice.includes("tecn")) return "Técnico";
    if (slice.includes("tát") || slice.includes("tat")) return "Tático";
    return "Treino completo";
  }
  if (modality==="HYROX") {
    if (slice.includes("simulado")) return slice.includes("completo") ? "Simulado completo" : "Simulado parcial";
    if (slice.includes("estação") || slice.includes("estacao")) return "Técnica das estações";
    if (slice.includes("força") || slice.includes("forca")) return "Força específica";
    if (slice.includes("corrida")) return "Corrida em fadiga";
    return "Sessão híbrida";
  }
  return modalityTypes[modality]?.[0] || "Treino";
}

function mockRoutine(description:string): RoutineInterpretation {
  const text=description.toLowerCase();
  const found:RoutineInterpretation["sessions"]=[];
  const days:Array<[string,number]>=[["segunda",1],["terça",2],["terca",2],["quarta",3],["quinta",4],["sexta",5],["sábado",6],["sabado",6],["domingo",7]];
  const stations=["SkiErg","Sled Push","Sled Pull","Burpee Broad Jumps","Row","Farmers Carry","Sandbag Lunges","Wall Balls"];

  for(const [name,day] of days){
    const at=text.indexOf(name);
    if(at<0 || found.some(x=>x.dayOfWeek===day)) continue;
    const slice=text.slice(Math.max(0,at-60),at+130);
    const modality=slice.includes("hyrox")?"HYROX":slice.includes("corr")?"Corrida":slice.includes("futebol")?"Futebol":(slice.includes("vôlei")||slice.includes("volei"))?"Vôlei":slice.includes("nata")?"Natação":slice.includes("descans")?"Descanso":"Musculação";
    const selectedStations=stations.filter(s=>text.includes(s.toLowerCase()));
    found.push({dayOfWeek:day,orderInDay:1,modality,sessionType:inferSessionType(modality,slice),details:{stations:modality==="HYROX"?selectedStations:[],notes:""}});
  }

  return {summary:found.length?`Identifiquei ${found.length} dia(s) com atividade descrita.`:"Não consegui identificar uma rotina semanal completa.",sessions:found};
}

function openAIText(data:any) {
  if (typeof data?.output_text === "string") return data.output_text;
  for (const item of data?.output || []) for (const part of item?.content || []) if (part?.type === "output_text" && typeof part.text === "string") return part.text;
  throw new Error("A OpenAI não retornou texto estruturado.");
}

async function openAIStructured(env:Env,instructions:string,input:unknown,name:string,schema:unknown) {
  if (!env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY não configurada.");
  const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${env.OPENAI_API_KEY}`},body:JSON.stringify({model:env.OPENAI_MODEL || "gpt-6.2-sol",instructions,input:typeof input==="string"?input:JSON.stringify(input),text:{format:{type:"json_schema",name,strict:true,schema}}})});
  if(!response.ok) throw new Error(`OpenAI ${response.status}: ${await response.text()}`);
  return JSON.parse(openAIText(await response.json()));
}

async function anthropicStructured(env:Env,instructions:string,input:unknown,schema:unknown) {
  if (!env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY não configurada.");
  const response=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"content-type":"application/json","x-api-key":env.ANTHROPIC_API_KEY,"anthropic-version":"2026-10-21"},body:JSON.stringify({model:env.ANTHROPIC_MODEL || "claude-haiku-5-5",max_tokens:16000,system:instructions,messages:[{role:"user",content:typeof input==="string"?input:JSON.stringify(input)}],output_config:{format:{type:"json_schema",schema}}})});
  if(!response.ok) throw new Error(`Anthropic ${response.status}: ${await response.text()}`);
  const data:any=await response.json();
  const text=(data.content||[]).find((x:any)=>x.type==="text")?.text;
  if(!text) throw new Error("Anthropic não retornou saída estruturada.");
  return JSON.parse(text);
}

export async function interpretRoutine(env:Env,description:string):Promise<RoutineInterpretation>{
  if(env.AI_PROVIDER==="openai") return openAIStructured(env,routineInstructions,description,"routine_interpretation",routineInterpretationSchema);
  if(env.AI_PROVIDER==="anthropic") return anthropicStructured(env,routineInstructions,description,routineInterpretationSchema);
  return mockRoutine(description);
}

export async function generateTrainingPlan(env: Env, context: PlanContext):Promise<TrainingPlanPayload> {
  if(env.AI_PROVIDER==="openai") return openAIStructured(env,planInstructions,context,"training_plan",trainingPlanSchema);
  if(env.AI_PROVIDER==="anthropic") return anthropicStructured(env,planInstructions,context,trainingPlanSchema);
  return mockPlan(context);
}
