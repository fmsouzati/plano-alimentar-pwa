import { useEffect,useState } from "react";
import { Card,Empty,Shell } from "../components";
import { get } from "../lib/api";
export function GuidePage(){
  const [data,setData]=useState<any>(null);useEffect(()=>{get("/api/nutrition").then(setData)},[]);
  if(!data)return <Shell title="Guia 80/20"><div className="skeleton tall"/></Shell>;
  const guide=data.plan?.content?.guide||[];
  return <Shell title="Guia Flexível 80/20"><div className="stack"><div><div className="eyebrow">GUIA FLEXÍVEL</div><h1>80/20 na prática</h1><p className="muted">As substituições e regras sociais foram preservadas da sua PWA pessoal.</p></div>{guide.length?<div className="guide-grid">{guide.map((g:any)=><Card key={g.title}><h2>{g.title}</h2><ul className="clean-list">{g.items.map((x:string)=><li key={x}>{x}</li>)}</ul></Card>)}</div>:<Card><Empty title="Guia não disponível" text="Nenhum guia foi associado ao plano atual."/></Card>}</div></Shell>
}
