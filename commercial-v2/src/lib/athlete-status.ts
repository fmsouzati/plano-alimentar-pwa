// Situação do aluno na carteira do Personal, em linguagem simples.
export type AthleteStatus={label:string;tone:"ok"|"ready"|"waiting"|"todo"};
export function athleteStatus(a:any):AthleteStatus{
  if(a?.plan_status==="ACTIVE")return {label:"Treino ativo",tone:"ok"};
  if(a?.plan_status==="DRAFT"||a?.plan_status==="UNDER_REVIEW")return {label:"Treino em rascunho • revisar e liberar",tone:"ready"};
  if(Number(a?.pending_intakes)>0)return {label:"Aguardando o aluno preencher",tone:"waiting"};
  if(Number(a?.routine_received)>0&&Number(a?.assessment_received)>0)return {label:"✓ Avaliação e rotina recebidas • prescrever treino",tone:"ready"};
  if(Number(a?.assessment_received)>0)return {label:"Avaliação recebida • falta a rotina",tone:"todo"};
  if(Number(a?.routine_received)>0)return {label:"Rotina recebida • falta a avaliação",tone:"todo"};
  return {label:"Solicite avaliação e rotina",tone:"todo"};
}
