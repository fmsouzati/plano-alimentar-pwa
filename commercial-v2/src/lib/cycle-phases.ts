// Fases do ciclo: Iniciação, Desenvolvimento e Meta.
// Planos antigos (uma fase "Ciclo manual") recebem a divisão padrão em terços.
export type CyclePhase={name:string;startWeek:number;endWeek:number;focus:string};

export const PHASE_FOCUS:Record<string,string>={
  "Iniciação":"Adaptação, técnica e criação de rotina",
  "Desenvolvimento":"Progressão de carga e volume",
  "Meta":"Consolidação e chegada ao objetivo",
};

export function defaultPhases(weeks:number):CyclePhase[]{
  const n=Math.max(1,Math.round(weeks)||1);
  if(n<3)return [{name:"Iniciação",startWeek:1,endWeek:n,focus:PHASE_FOCUS["Iniciação"]}];
  const a=Math.round(n/3),b=Math.round(2*n/3);
  return [
    {name:"Iniciação",startWeek:1,endWeek:a,focus:PHASE_FOCUS["Iniciação"]},
    {name:"Desenvolvimento",startWeek:a+1,endWeek:b,focus:PHASE_FOCUS["Desenvolvimento"]},
    {name:"Meta",startWeek:b+1,endWeek:n,focus:PHASE_FOCUS["Meta"]},
  ];
}

export function cyclePhases(content:any):CyclePhase[]{
  const weeks=Number(content?.durationWeeks)||content?.weeks?.length||0;
  const phases=Array.isArray(content?.phases)?content.phases:[];
  const generic=phases.length<=1&&(!phases[0]||/ciclo manual/i.test(String(phases[0].name||"")));
  return generic?defaultPhases(weeks):phases;
}
