import type { ReadingLevel } from "./waterGuide";

export type RangeParam =
  | "nitrite"
  | "nitrate"
  | "conductivity"
  | "co2"
  | "ph"
  | "gh"
  | "kh"
  | "iron"
  | "oxygen";

export interface WaterRange {
  param: RangeParam;
  label: string;
  unit: string;
  safeMin: number;
  safeMax: number;
  cautionMin: number;
  cautionMax: number;
}

export const WATER_RANGES: WaterRange[] = [
  { param: "nitrite", label: "Nitrite", unit: "ppm", safeMin: 0, safeMax: 0, cautionMin: 0, cautionMax: 0.25 },
  { param: "nitrate", label: "Nitrate", unit: "ppm", safeMin: 0, safeMax: 20, cautionMin: 0, cautionMax: 40 },
  { param: "conductivity", label: "Conductivity", unit: "µS/cm", safeMin: 200, safeMax: 500, cautionMin: 100, cautionMax: 800 },
  { param: "co2", label: "CO₂", unit: "ppm", safeMin: 0, safeMax: 30, cautionMin: 0, cautionMax: 40 },
  { param: "ph", label: "pH", unit: "", safeMin: 6.5, safeMax: 7.5, cautionMin: 6, cautionMax: 8 },
  { param: "gh", label: "GH", unit: "°dH", safeMin: 4, safeMax: 12, cautionMin: 3, cautionMax: 18 },
  { param: "kh", label: "KH", unit: "°KH", safeMin: 4, safeMax: 8, cautionMin: 2, cautionMax: 12 },
  { param: "iron", label: "Iron", unit: "ppm", safeMin: 0, safeMax: 0.2, cautionMin: 0, cautionMax: 0.5 },
  { param: "oxygen", label: "Oxygen", unit: "mg/l", safeMin: 6, safeMax: 20, cautionMin: 4, cautionMax: 20 },
];

export function salinityToSg(ppt: number): number {
  return Math.round((1 + ppt * 0.00075) * 1000) / 1000;
}

export function rangeFor(param: RangeParam): WaterRange | undefined {
  return WATER_RANGES.find((r) => r.param === param);
}

export function rangeLevel(param: RangeParam, value: number): ReadingLevel {
  const range = rangeFor(param);
  if (!range) return "danger";
  if (value >= range.safeMin && value <= range.safeMax) return "safe";
  if (value >= range.cautionMin && value <= range.cautionMax) return "caution";
  return "danger";
}

export function trendOf(
  values: (number | null)[],
): "rising" | "falling" | "steady" | null {
  const clean = values.filter((v): v is number => v !== null);
  if (clean.length < 4) return null;

  const half = Math.floor(clean.length / 2);
  const older = clean.slice(0, half);
  const newer = clean.slice(clean.length - half);

  const olderMean = older.reduce((a, b) => a + b, 0) / older.length;
  const newerMean = newer.reduce((a, b) => a + b, 0) / newer.length;

  const diff = newerMean - olderMean;
  const threshold = Math.max(0.05 * Math.abs(olderMean), 0.1);
  if (Math.abs(diff) <= threshold) return "steady";
  return diff > 0 ? "rising" : "falling";
}
