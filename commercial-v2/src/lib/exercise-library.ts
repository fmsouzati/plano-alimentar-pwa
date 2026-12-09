// Biblioteca de exercícios para a prescrição do Personal.
// Inclui os exercícios do treino Full Body A/B/C migrado da PWA pessoal original
// (com séries, repetições e descanso de referência) e opções comuns por grupo muscular.

export type LibraryExercise={name:string;sets?:string;reps?:string;restSeconds?:number;fromOriginal?:boolean};
export const MUSCLE_GROUPS:{group:string;icon:string;exercises:LibraryExercise[]}[]=[
  {group:"Peito",icon:"🫁",exercises:[
    {name:"Supino inclinado com halteres",sets:"3",reps:"6–10",restSeconds:120,fromOriginal:true},
    {name:"Supino inclinado",sets:"3",reps:"6–8",restSeconds:120,fromOriginal:true},
    {name:"Crossover baixo → cima (peitoral superior)",sets:"3",reps:"12–15",restSeconds:60,fromOriginal:true},
    {name:"Voador / Peck Deck",sets:"2",reps:"12–15",restSeconds:60,fromOriginal:true},
    {name:"Supino reto com barra"},{name:"Supino reto com halteres"},{name:"Crucifixo com halteres"},{name:"Flexão de braço"}]},
  {group:"Costas",icon:"🔙",exercises:[
    {name:"Puxada frontal",sets:"3",reps:"8–10",restSeconds:90,fromOriginal:true},
    {name:"Remada baixa/apoiada",sets:"3",reps:"8–12",restSeconds:90,fromOriginal:true},
    {name:"Remada",sets:"3",reps:"6–10",restSeconds:90,fromOriginal:true},
    {name:"Pull down na corda",sets:"2",reps:"12–15",restSeconds:60,fromOriginal:true},
    {name:"Barra fixa"},{name:"Remada curvada com barra"},{name:"Remada unilateral com halter"}]},
  {group:"Ombros",icon:"🏔️",exercises:[
    {name:"Desenvolvimento com halteres",sets:"3",reps:"8–10",restSeconds:90,fromOriginal:true},
    {name:"Elevação lateral unilateral",sets:"3",reps:"12–15",restSeconds:60,fromOriginal:true},
    {name:"Crucifixo inverso",sets:"2",reps:"12–15",restSeconds:60,fromOriginal:true},
    {name:"Elevação lateral com halteres"},{name:"Elevação frontal"},{name:"Face pull"}]},
  {group:"Bíceps",icon:"💪",exercises:[
    {name:"Rosca Scott unilateral",sets:"3",reps:"10–12",restSeconds:60,fromOriginal:true},
    {name:"Rosca no banco inclinado",sets:"3",reps:"10",restSeconds:60,fromOriginal:true},
    {name:"Rosca direta na polia",sets:"3",reps:"8–10",restSeconds:75,fromOriginal:true},
    {name:"Rosca direta com barra"},{name:"Rosca martelo"},{name:"Rosca alternada com halteres"}]},
  {group:"Tríceps",icon:"🦾",exercises:[
    {name:"Tríceps francês na polia",sets:"3",reps:"8–10",restSeconds:75,fromOriginal:true},
    {name:"Extensão de tríceps unilateral na polia",sets:"3",reps:"10–12",restSeconds:60,fromOriginal:true},
    {name:"Tríceps barra reta na polia",sets:"3",reps:"15",restSeconds:60,fromOriginal:true},
    {name:"Tríceps corda"},{name:"Tríceps testa"},{name:"Mergulho no banco"}]},
  {group:"Supersérie",icon:"🔁",exercises:[
    {name:"Supersérie • Rosca direta na polia + tríceps barra reta na polia",sets:"3 + 3",reps:"8–10 + 15",restSeconds:75,fromOriginal:true}]},
  {group:"Quadríceps",icon:"🦵",exercises:[
    {name:"Leg Press ou agachamento",sets:"3",reps:"8–12",restSeconds:120,fromOriginal:true},
    {name:"Leg Press / Hack",sets:"3",reps:"8–10",restSeconds:120,fromOriginal:true},
    {name:"Búlgaro ou Hack",sets:"3",reps:"8–10",restSeconds:120,fromOriginal:true},
    {name:"Agachamento livre"},{name:"Cadeira extensora"},{name:"Afundo"}]},
  {group:"Posterior e glúteos",icon:"🍑",exercises:[
    {name:"RDL / Stiff",sets:"2",reps:"8–10",restSeconds:120,fromOriginal:true},
    {name:"Flexora",sets:"3",reps:"10–12",restSeconds:90,fromOriginal:true},
    {name:"Elevação pélvica"},{name:"Mesa flexora"},{name:"Cadeira abdutora"}]},
  {group:"Panturrilha",icon:"🦶",exercises:[
    {name:"Panturrilha em pé / máquina",sets:"3",reps:"12–15",restSeconds:60,fromOriginal:true},
    {name:"Panturrilha sentado"}]},
  {group:"Core / abdômen",icon:"🎯",exercises:[
    {name:"Cable Crunch",sets:"3",reps:"10–15",restSeconds:60,fromOriginal:true},
    {name:"Elevação de joelhos na barra",sets:"3",reps:"10",restSeconds:60,fromOriginal:true},
    {name:"Prancha"},{name:"Abdominal supra"},{name:"Pallof press"}]},
  {group:"Cardio / condicionamento",icon:"🏃",exercises:[
    {name:"Esteira"},{name:"Bicicleta"},{name:"Remo ergométrico"},{name:"Escada"},{name:"Burpee"}]},
];
export const SET_OPTIONS=["2","3","4","5"];
export const REP_OPTIONS=["6–8","8–10","8–12","10–12","12–15","15–20"];
export const REST_OPTIONS=[45,60,75,90,120,180];
export function restLabel(sec:number){return sec>=60?`${Math.floor(sec/60)}min${sec%60?` ${sec%60}s`:""}`:`${sec}s`}
