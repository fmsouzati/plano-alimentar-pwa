import { useEffect, useMemo, useState } from "react";
import { Card, Empty, Pill, Shell } from "../components";
import { get } from "../lib/api";

type Metric="body_fat_pct"|"weight_kg"|"estimated_body_fat_kg"|"estimated_fat_free_mass_kg";
const META:Record<Metric,{label:string;unit:string;step:number}>={
  body_fat_pct:{label:"Gordura corporal",unit:"%",step:5},
  weight_kg:{label:"Peso corporal",unit:"kg",step:10},
  estimated_body_fat_kg:{label:"Massa de gordura",unit:"kg",step:5},
  estimated_fat_free_mass_kg:{label:"Massa sem gordura",unit:"kg",step:10}
};

export function EvolutionPage(){
  const [data,setData]=useState<any>({assessments:[],timeline:[]});
  const [metric,setMetric]=useState<Metric>("body_fat_pct");
  useEffect(()=>{get("/api/evolution").then(setData)},[]);

  const points=useMemo(
    ()=>data.assessments
      .filter((a:any)=>a[metric]!=null)
      .map((a:any)=>({date:a.assessment_date,value:Number(a[metric])})),
    [data,metric]
  );

  return <Shell title="Minha evolução"><div className="stack">
    <div>
      <div className="eyebrow">MINHA EVOLUÇÃO</div>
      <h1>Acompanhe sua história, não apenas o último número</h1>
      <p className="muted">Cada reavaliação entra na mesma linha do tempo para você comparar o mesmo protocolo ao longo dos ciclos.</p>
    </div>

    <Card>
      <div className="section-title">
        <div><div className="eyebrow">EVOLUÇÃO NO TEMPO</div><h2>{META[metric].label}</h2></div>
        <select value={metric} onChange={e=>setMetric(e.target.value as Metric)}>
          <option value="body_fat_pct">Gordura %</option>
          <option value="weight_kg">Peso</option>
          <option value="estimated_body_fat_kg">Massa de gordura</option>
          <option value="estimated_fat_free_mass_kg">Massa sem gordura</option>
        </select>
      </div>

      {points.length
        ? <LineChart points={points} unit={META[metric].unit} step={META[metric].step}/>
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

    <div className="benefit">
      <strong>Seu histórico acompanha você.</strong>
      <span>Mesmo que mude de plano, troque de Personal ou fique um tempo sem acompanhamento, suas avaliações anteriores continuam disponíveis.</span>
    </div>
  </div></Shell>;
}

function LineChart({points,unit,step}:{points:{date:string;value:number}[];unit:string;step:number}){
  const w=620,h=260,left=54,right=24,top=30,bottom=48;
  const vals=points.map(x=>x.value);
  const rawMax=Math.max(...vals,step);
  const axisMax=Math.ceil((rawMax*1.12)/step)*step;
  const plotW=w-left-right;
  const plotH=h-top-bottom;

  const coords=points.map((x,i)=>({
    x:left+(i*plotW)/Math.max(1,points.length-1),
    y:top+(1-(x.value/axisMax))*plotH,
    ...x
  }));

  const ticks=[0,.25,.5,.75,1].map(f=>({
    value:axisMax*f,
    y:top+(1-f)*plotH
  }));

  return <div className="chart-wrap">
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Gráfico de evolução">
      {ticks.map((tick,i)=><g key={i}>
        <line x1={left} y1={tick.y} x2={w-right} y2={tick.y} className="grid-line"/>
        <text x={left-8} y={tick.y+4} textAnchor="end" className="axis-label">{formatNumber(tick.value)}{unit}</text>
      </g>)}
      <line x1={left} y1={top} x2={left} y2={h-bottom} className="axis"/>
      <line x1={left} y1={h-bottom} x2={w-right} y2={h-bottom} className="axis"/>
      {coords.length>1&&<polyline points={coords.map(c=>`${c.x},${c.y}`).join(" ")} className="chart-line"/>}
      {coords.map((c,i)=><g key={i}>
        <circle cx={c.x} cy={c.y} r="6" className="chart-point"/>
        <text x={c.x} y={Math.max(14,c.y-12)} textAnchor="middle" className="point-label">{formatNumber(c.value)}{unit}</text>
        <text x={c.x} y={h-18} textAnchor="middle" className="date-label">{formatDate(c.date,true)}</text>
      </g>)}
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
