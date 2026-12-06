// Pure free-ammonia (NH3) math, ported from Nyagua's AppUtil.calcNh3. No React,

export function freeAmmonia(
  totalPpm: number | null,
  ph: number | null,
  tempC: number | null,
): number | null {
  if (totalPpm == null || ph == null || tempC == null || totalPpm < 0) return null;
  return Math.round((totalPpm / (1 + 10 ** (0.0902 - ph + 2730 / (273.2 + tempC)))) * 10000) / 10000;
}

export type Nh3Level = "ok" | "alert" | "alarm" | "toxic" | "deadly";

export function nh3Level(nh3: number): Nh3Level {
  if (nh3 < 0.02) return "ok";
  if (nh3 < 0.05) return "alert";
  if (nh3 < 0.2) return "alarm";
  if (nh3 < 0.5) return "toxic";
  return "deadly";
}

export const NH3_LABEL: Record<Nh3Level, string> = {
  ok: "Safe",
  alert: "Alert",
  alarm: "Alarm",
  toxic: "Toxic",
  deadly: "Deadly",
};
