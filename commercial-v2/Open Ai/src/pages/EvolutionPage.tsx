import { useEffect, useMemo, useState } from "react";
import { Card, Empty, Pill, Shell } from "../components";
import { get } from "../lib/api";

type Metric="weight_kg"|"estimated_body_fat_kg"|"estimated_fat_free_mass_kg";
const META:Record<Metric,{label:string;unit:string;step:number}>={
  estimated_fat_free_mass_kg:{label:"Massa magra",unit:"kg",step:10},
  estimated_body_fat_kg:{label:"Massa de gordura",unit:"kg",step:5},
  weight_kg:{label:"Peso",unit:"kg",step:10}
};

export function EvolutionPage(){
  const [data,setData]=useState<any>({assessments:[],timeline:[]});
  const params=new URLSearchParams(window.location.search);
  const athleteId=params.get("athlete");
  const viewingAnotherAthlete=!!athleteId;
  const [metric,setMetric]=useState<Metric>("estimated_fat_free_mass_kg");
  useEffect(()=>{
    const query=athleteId?`?athleteUserId=${encodeURIComponent(athleteId)}`:"";
    get(`/api/evolution${query}`).then(setData);
  },[athleteId]);

  const points=useMemo(
    ()=>data.assessments
      .filter((a:any)=>a[metric]!=null)
      .map((a:any)=>({date:a.assessment_date,value:Number(a[metric])})),
    [data,metric]
  );

  return <Shell title={viewingAnotherAthlete?"Evolução do aluno":"Minha evolução"}><div className="stack">
    <div className="evolution-heading">
      <div className="eyebrow">{viewingAnotherAthlete?"EVOLUÇÃO DO ALUNO":"MINHA EVOLUÇÃO"}</div>
      <h1>Evolução no tempo</h1>
    </div>

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">EVOLUÇÃO NO TEMPO</div><h2>{META[metric].label}</h2></div>
        <select value={metric} onChange={e=>setMetric(e.target.value as Metric)}>
          <option value="estimated_fat_free_mass_kg">Massa magra</option>
          <option value="estimated_body_fat_kg">Massa de gordura</option>
          <option value="weight_kg">Peso</option>
        </select>
      </div>

      {points.length
        ? <BarChart points={points} unit={META[metric].unit} step={META[metric].step}/>
        : <Empty title="Ainda não há dados suficientes" text="Faça sua primeira avaliação para começar o gráfico."/>}

      {points.length>=2&&<div className="insight">{summary(points,META[metric].unit,META[metric].label)}</div>}
    </Card>

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">LINHA DO TEMPO</div><h2>Histórico do atleta</h2></div>
        <Pill>{data.timeline.length} eventos</Pill>
      </div>
      {data.timeline.length
        ? <div className="timeline">{data.timeline.map((e:any,i:number)=><div className="timeline-row" key={`${e.event_date}-${i}`}>
            <div className="timeline-dot"/>
            <div><strong>{e.title}</strong><small>{formatDate(e.event_date)} • {e.description}</small></div>
          </div>)}</div>
        : <Empty title="Sua história está começando" text="Avaliações, planos e vínculos aparecerão aqui."/>}
    </Card>

  </div></Shell>;
}

function BarChart({points,unit,step}:{points:{date:string;value:number}[];unit:string;step:number}){
  const w=620,h=270,left=54,right=24,top=30,bottom=52;
  const vals=points.map(x=>x.value);
  const rawMax=Math.max(...vals,step);
  const axisMax=Math.ceil((rawMax*1.12)/step)*step;
  const plotW=w-left-right;
  const plotH=h-top-bottom;
  const slot=plotW/Math.max(1,points.length);
  const barW=Math.min(72,slot*.58);

  const ticks=[0,.25,.5,.75,1].map(f=>({
    value:axisMax*f,
    y:top+(1-f)*plotH
  }));

  return <div className="chart-wrap">
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Gráfico de barras da evolução">
      {ticks.map((tick,i)=><g key={i}>
        <line x1={left} y1={tick.y} x2={w-right} y2={tick.y} className="grid-line"/>
        <text x={left-8} y={tick.y+4} textAnchor="end" className="axis-label">{formatNumber(tick.value)}{unit}</text>
      </g>)}
      <line x1={left} y1={top} x2={left} y2={h-bottom} className="axis"/>
      <line x1={left} y1={h-bottom} x2={w-right} y2={h-bottom} className="axis"/>

      {points.map((point,i)=>{
        const center=left+slot*i+slot/2;
        const height=Math.max(2,(point.value/axisMax)*plotH);
        const y=h-bottom-height;
        return <g key={`${point.date}-${i}`}>
          <rect x={center-barW/2} y={y} width={barW} height={height} rx="8" className="chart-bar"/>
          <text x={center} y={Math.max(14,y-10)} textAnchor="middle" className="point-label">{formatNumber(point.value)}{unit}</text>
          <text x={center} y={h-19} textAnchor="middle" className="date-label">{formatDate(point.date,true)}</text>
        </g>;
      })}
    </svg>
  </div>;
}

function summary(points:{value:number}[],unit:string,label:string){
  const first=points[0].value,last=points.at(-1)!.value,delta=last-first,pct=first?Math.abs(delta/first*100):0;
  return `${label}: ${formatNumber(first)}${unit} → ${formatNumber(last)}${unit}. Variação ${delta>0?"+":""}${formatNumber(delta)}${unit} (${pct.toFixed(1).replace(".",",")}% em relação ao início).`;
}

function formatDate(value:string,short=false){
  if(!value)return "—";
  const [y,m,d]=value.slice(0,10).split("-");
  return short?`${d}/${m}/${y.slice(2)}`:`${d}/${m}/${y}`;
}
function formatNumber(value:number){
  return Number.isInteger(value)?String(value):value.toFixed(1).replace(".",",");
}
