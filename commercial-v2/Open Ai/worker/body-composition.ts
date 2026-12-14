export type CompositionMethod =
  | "US_NAVY"
  | "SKINFOLD_3"
  | "SKINFOLD_7"
  | "BIOIMPEDANCE"
  | "MANUAL";

export interface BodyInput {
  method?: CompositionMethod | string | null;
  referenceSex?: "male" | "female" | null;
  ageYears?: number | null;
  weightKg?: number | null;
  heightCm?: number | null;
  neckCm?: number | null;
  abdomenCm?: number | null;
  waistCm?: number | null;
  hipCm?: number | null;
  measuredBodyFatPct?: number | null;
  skinfolds?: Record<string, number | null | undefined> | null;
}

const inch = (cm: number) => cm / 2.54;
const round1 = (value:number) => Math.round(value * 10) / 10;

function result(weight:number,bodyFat:number){
  if(!Number.isFinite(bodyFat)||bodyFat<2||bodyFat>70||!weight)return null;
  const bodyFatPct=round1(bodyFat);
  const estimatedBodyFatKg=round1(weight*bodyFatPct/100);
  const estimatedFatFreeMassKg=round1(weight-estimatedBodyFatKg);
  return {bodyFatPct,estimatedBodyFatKg,estimatedFatFreeMassKg};
}

function skinfoldSum(skinfolds:Record<string,number|null|undefined>|null|undefined,keys:string[]){
  if(!skinfolds)return null;
  const values=keys.map(key=>Number(skinfolds[key]));
  if(values.some(value=>!Number.isFinite(value)||value<=0))return null;
  return values.reduce((sum,value)=>sum+value,0);
}

function siriFromDensity(density:number){
  if(!Number.isFinite(density)||density<=0)return NaN;
  return 495/density-450;
}

export function estimateBodyComposition(input: BodyInput) {
  const method=(input.method||"US_NAVY") as CompositionMethod;
  const weight=Number(input.weightKg);
  if(!weight)return null;

  if(method==="BIOIMPEDANCE"||method==="MANUAL"){
    return result(weight,Number(input.measuredBodyFatPct));
  }

  if(method==="SKINFOLD_3"||method==="SKINFOLD_7"){
    const age=Number(input.ageYears);
    if(!input.referenceSex||!age||age<16||age>100)return null;

    const keys=method==="SKINFOLD_7"
      ? ["chest","midaxillary","triceps","subscapular","abdomen","suprailiac","thigh"]
      : input.referenceSex==="male"
        ? ["chest","abdomen","thigh"]
        : ["triceps","suprailiac","thigh"];

    const sum=skinfoldSum(input.skinfolds,keys);
    if(!sum)return null;

    let density=NaN;
    if(method==="SKINFOLD_3"){
      density=input.referenceSex==="male"
        ? 1.10938-(0.0008267*sum)+(0.0000016*sum*sum)-(0.0002574*age)
        : 1.0994921-(0.0009929*sum)+(0.0000023*sum*sum)-(0.0001392*age);
    }else{
      density=input.referenceSex==="male"
        ? 1.112-(0.00043499*sum)+(0.00000055*sum*sum)-(0.00028826*age)
        : 1.097-(0.00046971*sum)+(0.00000056*sum*sum)-(0.00012828*age);
    }
    return result(weight,siriFromDensity(density));
  }

  const height=Number(input.heightCm),neck=Number(input.neckCm);
  if(!input.referenceSex||!height||!neck)return null;

  let bodyFat=NaN;
  if(input.referenceSex==="male"){
    const abdomen=Number(input.abdomenCm);
    if(!abdomen||abdomen<=neck)return null;
    bodyFat=86.01*Math.log10(inch(abdomen)-inch(neck))-70.041*Math.log10(inch(height))+36.76;
  }else{
    const waist=Number(input.waistCm),hip=Number(input.hipCm);
    if(!waist||!hip||waist+hip<=neck)return null;
    bodyFat=163.205*Math.log10(inch(waist)+inch(hip)-inch(neck))-97.684*Math.log10(inch(height))-78.387;
  }

  return result(weight,bodyFat);
}
