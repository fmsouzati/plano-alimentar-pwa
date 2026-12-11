import type { ReactNode } from "react";

// Formatação simples para descrições: **negrito**, _itálico_ e listas com "- " ou "• ".
// Nada de HTML: o texto é sempre exibido como texto, então não há risco de código injetado.

function inline(text:string,keyBase:string):ReactNode[]{
  const out:ReactNode[]=[];
  const re=/(\*\*[^*\n]+\*\*|_[^_\n]+_)/g;
  let last=0;let m:RegExpExecArray|null;let i=0;
  while((m=re.exec(text))){
    if(m.index>last)out.push(text.slice(last,m.index));
    const t=m[0];
    out.push(t.startsWith("**")?<strong key={`${keyBase}-${i++}`}>{t.slice(2,-2)}</strong>:<em key={`${keyBase}-${i++}`}>{t.slice(1,-1)}</em>);
    last=m.index+t.length;
  }
  if(last<text.length)out.push(text.slice(last));
  return out;
}

export function RichText({text,className=""}:{text:string;className?:string}){
  const lines=String(text||"").split("\n");
  const blocks:ReactNode[]=[];
  let list:string[]=[];
  const flush=(k:number)=>{if(list.length){blocks.push(<ul key={`ul-${k}`}>{list.map((l,j)=><li key={j}>{inline(l,`li-${k}-${j}`)}</li>)}</ul>);list=[]}};
  lines.forEach((raw,k)=>{
    const line=raw.trimEnd();
    const item=/^\s*(?:[-•*])\s+(.*)$/.exec(line);
    if(item){list.push(item[1]);return}
    flush(k);
    if(!line.trim()){blocks.push(<div key={`sp-${k}`} className="rich-space"/>);return}
    blocks.push(<p key={`p-${k}`}>{inline(line,`p-${k}`)}</p>);
  });
  flush(lines.length);
  return <div className={`rich-text ${className}`}>{blocks}</div>;
}

export const EMOJIS=["💪","🔥","🏃","🏋️","🚴","🧘","⏰","📍","🎉","✅","💧","🙌","🥇","☀️","🌧️","📣"];

// Aplica uma formatação no trecho selecionado do campo de texto e devolve o novo valor e a seleção.
export function applyFormat(el:HTMLTextAreaElement,kind:"bold"|"italic"|"list"|"emoji",emoji=""):{value:string;cursor:number}{
  const {value,selectionStart:s,selectionEnd:e}=el;
  const sel=value.slice(s,e);
  if(kind==="emoji"){const v=value.slice(0,s)+emoji+value.slice(e);return {value:v,cursor:s+emoji.length}}
  if(kind==="list"){
    const start=value.lastIndexOf("\n",s-1)+1;
    const block=value.slice(start,e||s);
    const changed=(block||"").split("\n").map(l=>/^\s*[-•]\s+/.test(l)?l:`• ${l}`).join("\n");
    const v=value.slice(0,start)+changed+value.slice(e||s);
    return {value:v,cursor:start+changed.length};
  }
  const mark=kind==="bold"?"**":"_";
  const inner=sel||(kind==="bold"?"texto em negrito":"texto em itálico");
  const v=value.slice(0,s)+mark+inner+mark+value.slice(e);
  return {value:v,cursor:s+mark.length+inner.length+mark.length};
}
