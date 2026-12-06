export const START_BPM_PER_L = 0.5;

export const GUIDE_BPM_PER_L = 1.6;

export function bubbleEstimate(
  litres: number,
): { startBpm: number; guideBpm: number } | null {
  if (litres <= 0) return null;
  const round = (x: number) => Math.max(1, Math.round(x));
  return {
    startBpm: round(litres * START_BPM_PER_L),
    guideBpm: round(litres * GUIDE_BPM_PER_L),
  };
}

export const CO2_CAVEAT =
  "Estimate assumes a carbonate-only buffer; peat, phosphate or pH-down products make it unreliable.";

export function co2FromPhKh(ph: number | null, kh: number | null): number | null {
  if (ph === null || kh === null || kh <= 0) return null;
  return Math.round(3 * kh * 10 ** (7 - ph) * 10) / 10;
}

export function co2Advice(
  ppm: number | null,
): "low" | "target" | "high" | "danger" | null {
  if (ppm === null) return null;
  if (ppm < 20) return "low";
  if (ppm <= 30) return "target";
  if (ppm <= 40) return "high";
  return "danger";
}
