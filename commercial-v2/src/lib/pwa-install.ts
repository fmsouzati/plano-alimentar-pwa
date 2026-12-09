type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome:"accepted"|"dismissed";platform:string}>;
};

let deferredPrompt: InstallPromptEvent | null = null;

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
  });
}

export function isAppInstalled(){
  if(typeof window==="undefined")return false;
  return window.matchMedia?.("(display-mode: standalone)").matches
    || Boolean((window.navigator as Navigator & {standalone?:boolean}).standalone);
}

export async function promptInstallApp(){
  if(isAppInstalled())return "O Duke Personal já está instalado neste dispositivo.";

  if(deferredPrompt){
    const prompt=deferredPrompt;
    deferredPrompt=null;
    await prompt.prompt();
    const choice=await prompt.userChoice;
    return choice.outcome==="accepted"
      ? "Instalação iniciada."
      : "Instalação cancelada.";
  }

  const ua=navigator.userAgent||"";
  const ios=/iPad|iPhone|iPod/i.test(ua);
  const android=/Android/i.test(ua);
  const chrome=/Chrome|CriOS/i.test(ua) && !/Edg/i.test(ua);
  const edge=/Edg/i.test(ua);

  if(ios){
    return "No iPhone: abra o link no Safari, toque em Compartilhar e escolha “Adicionar à Tela de Início”. Navegadores internos de WhatsApp/Instagram podem não oferecer essa opção.";
  }
  if(android){
    return "No Android: abra no Chrome, toque no menu ⋮ e escolha “Adicionar à tela inicial” ou “Instalar app”.";
  }
  if(chrome){
    return "No Chrome do computador: procure o ícone de instalação na barra de endereço. Se não aparecer, abra ⋮ > Transmitir, salvar e compartilhar > Instalar página como app.";
  }
  if(edge){
    return "No Edge: abra ⋯ > Aplicativos > Instalar este site como um aplicativo.";
  }

  return "Este navegador não abriu o instalador automático. Abra o link no Chrome, Edge ou Safari e use a opção de instalar/adicionar à tela inicial.";
}
