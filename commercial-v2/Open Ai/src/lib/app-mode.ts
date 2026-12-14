import { useEffect, useState } from "react";

export type AppMode = "athlete" | "trainer";

const KEY = "athlete-platform:app-mode";
const EVENT = "athlete-platform:app-mode-change";

export function getStoredAppMode():AppMode|null{
  const value=localStorage.getItem(KEY);
  return value==="athlete"||value==="trainer"?value:null;
}

export function setStoredAppMode(mode:AppMode){
  localStorage.setItem(KEY,mode);
  window.dispatchEvent(new CustomEvent(EVENT,{detail:mode}));
}

export function useAppMode(hasTrainer:boolean,hasAthlete:boolean){
  const fallback:AppMode=hasTrainer?"trainer":"athlete";
  const [mode,setModeState]=useState<AppMode>(()=>{
    const stored=getStoredAppMode();
    if(stored==="trainer"&&!hasTrainer)return "athlete";
    if(stored==="athlete"&&!hasAthlete)return "trainer";
    return stored||fallback;
  });

  useEffect(()=>{
    if(mode==="trainer"&&!hasTrainer)setModeState("athlete");
    if(mode==="athlete"&&!hasAthlete)setModeState("trainer");
  },[mode,hasTrainer,hasAthlete]);

  useEffect(()=>{
    const handler=(event:Event)=>{
      const next=(event as CustomEvent<AppMode>).detail;
      if(next==="athlete"||next==="trainer")setModeState(next);
    };
    window.addEventListener(EVENT,handler);
    return()=>window.removeEventListener(EVENT,handler);
  },[]);

  function setMode(next:AppMode){
    setModeState(next);
    setStoredAppMode(next);
  }

  return {mode,setMode};
}
