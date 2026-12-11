import { get } from "./api";

// Avisa o atleta quando o Personal envia uma solicitação de avaliação ou de rotina.
// Mesmo mecanismo dos lembretes de alimentação e treino: o app consulta o servidor
// e mostra a notificação pelo Service Worker. Cada solicitação avisa uma única vez.

type IntakeRequest={id:string;kind:"ASSESSMENT"|"ROUTINE";status:string};

let timer:number|undefined;
const onWake=()=>{if(document.visibilityState==="visible")void tick()};

function copy(kind:IntakeRequest["kind"]){
  return kind==="ASSESSMENT"
    ? {title:"📋 Seu Personal pediu sua avaliação",body:"Toque para preencher a avaliação inicial e enviar ao seu Personal."}
    : {title:"🗓️ Seu Personal pediu sua rotina",body:"Toque para contar como é a sua semana. Leva poucos minutos."};
}

async function show(title:string,body:string,tag:string,url:string){
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  try{
    if("serviceWorker" in navigator){
      const reg=await navigator.serviceWorker.getRegistration();
      if(reg){await reg.showNotification(title,{body,tag,icon:"/icon.svg",badge:"/icon.svg",data:{url}});return;}
    }
    const notification=new Notification(title,{body,tag,icon:"/icon.svg",data:{url}});
    notification.onclick=()=>{window.focus();window.location.href=url;notification.close()};
  }catch(err){console.warn("Falha ao exibir aviso de solicitação",err)}
}

async function tick(){
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  let requests:IntakeRequest[]=[];
  try{requests=(await get<{requests:IntakeRequest[]}>("/api/intake")).requests||[]}catch{return}
  for(const q of requests){
    if(q.status!=="PENDING")continue;
    const storage=`intake-notification:${q.id}`;
    if(localStorage.getItem(storage))continue;
    localStorage.setItem(storage,"1");
    const {title,body}=copy(q.kind);
    await show(title,body,storage,`/app/intake?request=${encodeURIComponent(q.id)}&kind=${q.kind}`);
  }
}

export async function enableRequestNotifications(){
  if(!("Notification" in window))return "Este navegador não suporta notificações.";
  const permission=await Notification.requestPermission();
  if(permission!=="granted")return "Permissão de notificação não concedida.";
  void tick();
  return "Pronto! Você vai receber um aviso quando o seu Personal pedir avaliação ou rotina, ou mandar mensagem.";
}

export function startRequestNotificationRuntime(){
  if(timer)return;
  void tick();
  timer=window.setInterval(()=>void tick(),60_000);
  document.addEventListener("visibilitychange",onWake);
  window.addEventListener("focus",onWake);
}

export function stopRequestNotificationRuntime(){
  if(timer){clearInterval(timer);timer=undefined}
  document.removeEventListener("visibilitychange",onWake);
  window.removeEventListener("focus",onWake);
}
