import { freeAmmonia, nh3Level, NH3_LABEL } from "./ammonia";

export type ReadingLevel = "safe" | "caution" | "danger";

export interface ReadingAssessment {
  param: string;
  level: ReadingLevel;
  text: string;
}

export interface ReadingForAssessment {
  ammonia?: number | null;
  nitrite?: number | null;
  nitrate?: number | null;
  ph?: number | null;
  temperature?: number | null;
}

export interface StockSpeciesLike {
  name?: string;
  phMin?: number | null;
  phMax?: number | null;
  tempMinC?: number | null;
  tempMaxC?: number | null;
}

const num = (v: number | null | undefined): number | null =>
  v == null || !isFinite(v) ? null : v;

const assessTrace = (param: string, raw: number | null | undefined): ReadingAssessment | null => {
  const v = num(raw);
  if (v == null) return null;
  let level: ReadingLevel;
  let text: string;
  if (v === 0) {
    level = "safe";
    text = `${param} is at a safe level.`;
  } else if (v <= 0.25) {
    level = "caution";
    text = `${param} is present as a trace — increase water changes and watch the biofilter.`;
  } else {
    level = "danger";
    text = `${param} is high and toxic to fish — do an immediate water change.`;
  }
  return { param, level, text };
};

const assessAmmonia = (reading: ReadingForAssessment): ReadingAssessment | null => {
  const total = num(reading.ammonia);
  if (total == null) return null;
  const nh3 = freeAmmonia(total, num(reading.ph), num(reading.temperature));
  if (nh3 == null) {
    const t = assessTrace("Ammonia", total);
    return t && total > 0
      ? { ...t, text: `${t.text} (Total ammonia only: add pH and temperature to work out free NH3.)` }
      : t;
  }
  const lvl = nh3Level(nh3);
  const level: ReadingLevel = lvl === "ok" ? "safe" : lvl === "alert" || lvl === "alarm" ? "caution" : "danger";
  const text =
    total === 0
      ? "Ammonia is at a safe level."
      : level === "safe"
        ? `Free ammonia (NH3) is ${nh3.toFixed(4)} ppm at this pH and temperature: safe.`
        : level === "caution"
          ? `Free ammonia (NH3) is ${nh3.toFixed(4)} ppm (${NH3_LABEL[lvl]}) — increase water changes and watch the biofilter.`
          : `Free ammonia (NH3) is ${nh3.toFixed(4)} ppm (${NH3_LABEL[lvl]}) and toxic to fish — do an immediate water change.`;
  return { param: "Ammonia", level, text };
};

const assessNitrate = (raw: number | null | undefined): ReadingAssessment | null => {
  const v = num(raw);
  if (v == null) return null;
  let level: ReadingLevel;
  let text: string;
  if (v < 20) {
    level = "safe";
    text = "Nitrate is within a safe range.";
  } else if (v <= 40) {
    level = "caution";
    text = "Nitrate is climbing — a partial water change is a good idea.";
  } else {
    level = "danger";
    text = "Nitrate is high — do a water change to bring it down.";
  }
  return { param: "Nitrate", level, text };
};

type Side = "low" | "high";
const rangeAssess = (
  param: string,
  raw: number | null | undefined,
  species: StockSpeciesLike[],
  pickMin: (s: StockSpeciesLike) => number | null | undefined,
  pickMax: (s: StockSpeciesLike) => number | null | undefined,
  tolerance: number,
): ReadingAssessment | null => {
  const v = num(raw);
  if (v == null || v <= 0) return null;

  const floors: number[] = [];
  const ceilings: number[] = [];
  for (const s of species) {
    const min = num(pickMin(s));
    const max = num(pickMax(s));
    if (min != null) floors.push(min);
    if (max != null) ceilings.push(max);
  }
  if (floors.length === 0 && ceilings.length === 0) return null;

  const low = floors.length ? Math.max(...floors) : null;
  const high = ceilings.length ? Math.min(...ceilings) : null;

  if (low != null && high != null && low > high) {
    return {
      param,
      level: "caution",
      text: `Your fish need different ${param === "pH" ? "pH" : "temperature"} ranges — no single value suits all of them.`,
    };
  }

  let outside = 0;
  let side: Side = "low";
  if (low != null && v < low) {
    outside = low - v;
    side = "low";
  } else if (high != null && v > high) {
    outside = v - high;
    side = "high";
  }

  let level: ReadingLevel;
  let text: string;
  if (outside === 0) {
    level = "safe";
    text = `${param} is within the range your fish prefer.`;
  } else if (outside > tolerance) {
    level = "danger";
    text =
      side === "low"
        ? `${param} is well below your fish's preferred range — ease it up gradually.`
        : `${param} is well above your fish's preferred range — ease it back toward the middle.`;
  } else {
    level = "caution";
    text =
      side === "low"
        ? `${param} is just below your fish's preferred range — nudge it up slowly.`
        : `${param} is just above your fish's preferred range — nudge it down slowly.`;
  }
  return { param, level, text };
};

const PH_TOLERANCE = 0.5;
const TEMP_TOLERANCE = 2;

export function assessReading(
  reading: ReadingForAssessment,
  stockSpecies: StockSpeciesLike[] = [],
): ReadingAssessment[] {
  const out: ReadingAssessment[] = [];

  const outOfStock = stockSpecies.length === 0;

  const ammonia = assessAmmonia(reading);
  const nitrite = assessTrace("Nitrite", reading.nitrite);
  const nitrate = assessNitrate(reading.nitrate);
  const ph = outOfStock
    ? null
    : rangeAssess("pH", reading.ph, stockSpecies, (s) => s.phMin, (s) => s.phMax, PH_TOLERANCE);
  const temperature = outOfStock
    ? null
    : rangeAssess("Temperature", reading.temperature, stockSpecies, (s) => s.tempMinC, (s) => s.tempMaxC, TEMP_TOLERANCE);

  for (const a of [ammonia, nitrite, nitrate, ph, temperature]) {
    if (a) out.push(a);
  }
  return out;
}
