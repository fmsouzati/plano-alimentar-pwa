export interface BodyInput {
  referenceSex?: "male" | "female" | null;
  weightKg?: number | null;
  heightCm?: number | null;
  neckCm?: number | null;
  abdomenCm?: number | null;
  waistCm?: number | null;
  hipCm?: number | null;
}
const inch = (cm: number) => cm / 2.54;

export function estimateBodyComposition(input: BodyInput) {
  const weight = Number(input.weightKg), height = Number(input.heightCm), neck = Number(input.neckCm);
  if (!input.referenceSex || !weight || !height || !neck) return null;

  let bodyFat = NaN;
  if (input.referenceSex === "male") {
    const abdomen = Number(input.abdomenCm);
    if (!abdomen || abdomen <= neck) return null;
    bodyFat = 86.01 * Math.log10(inch(abdomen) - inch(neck)) - 70.041 * Math.log10(inch(height)) + 36.76;
  } else {
    const waist = Number(input.waistCm), hip = Number(input.hipCm);
    if (!waist || !hip || waist + hip <= neck) return null;
    bodyFat = 163.205 * Math.log10(inch(waist) + inch(hip) - inch(neck)) - 97.684 * Math.log10(inch(height)) - 78.387;
  }
  if (!Number.isFinite(bodyFat) || bodyFat < 2 || bodyFat > 70) return null;

  const bodyFatPct = Math.round(bodyFat * 10) / 10;
  const estimatedBodyFatKg = Math.round((weight * bodyFatPct / 100) * 10) / 10;
  const estimatedFatFreeMassKg = Math.round((weight - estimatedBodyFatKg) * 10) / 10;
  return { bodyFatPct, estimatedBodyFatKg, estimatedFatFreeMassKg };
}
