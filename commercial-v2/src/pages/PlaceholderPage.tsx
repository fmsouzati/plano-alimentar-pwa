import { Button, Card, Shell } from "../components";
import { navigate } from "../lib/router";

const CONTENT:Record<string,{title:string;icon:string;text:string;source:string[]}> = {
  nutrition:{title:"Plano Alimentar",icon:"🍽️",text:"A estrutura de alimentação da sua PWA pessoal será migrada para cá em um bloco próprio.",source:["Refeições do dia","Metas e macros","Hidratação integrada"]},
  guide:{title:"Guia Flexível 80/20",icon:"🌿",text:"Este atalho já faz parte da navegação principal. O conteúdo será migrado sem misturar com a geração de treino.",source:["Substituições práticas","Refeições sociais","Regra 80/20"]},
  hydration:{title:"Hidratação",icon:"💧",text:"A área de hidratação entra em uma etapa própria, preservando lembretes e acompanhamento do app atual.",source:["Meta diária","Lembretes","Registro do dia"]},
};

export function PlaceholderPage({kind}:{kind:"nutrition"|"guide"|"hydration"}){
  const c=CONTENT[kind];
  return <Shell title={c.title}><div className="stack">
    <div className="placeholder-hero"><span>{c.icon}</span><div><div className="eyebrow">ÁREA PREPARADA</div><h1>{c.title}</h1><p>{c.text}</p></div></div>
    <Card><h2>O que vai entrar aqui</h2><div className="placeholder-items">{c.source.map(x=><div key={x}>✓ {x}</div>)}</div></Card>
    <Button variant="secondary" onClick={()=>navigate("/app")}>Voltar para o início</Button>
  </div></Shell>;
}
