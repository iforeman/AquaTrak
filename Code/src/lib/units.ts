export const L_PER_US_GAL = 3.785411784;
export const L_PER_UK_GAL = 4.54609;
export const CM_PER_IN = 2.54;
export const PPM_PER_DH = 17.848;

export type VolumeUnit = "L" | "usgal" | "ukgal";
export type LengthUnit = "cm" | "in";
export type TempUnit = "C" | "F";
export type HardnessUnit = "dH" | "ppm";

const LITRES_PER: Record<VolumeUnit, number> = {
  L: 1,
  usgal: L_PER_US_GAL,
  ukgal: L_PER_UK_GAL,
};

const CM_PER: Record<LengthUnit, number> = {
  cm: 1,
  in: CM_PER_IN,
};

export function volumeToDisplay(litres: number, unit: VolumeUnit): number {
  return litres / LITRES_PER[unit];
}
export function volumeFromDisplay(value: number, unit: VolumeUnit): number {
  return value * LITRES_PER[unit];
}

export function lengthToDisplay(cm: number, unit: LengthUnit): number {
  return cm / CM_PER[unit];
}
export function lengthFromDisplay(value: number, unit: LengthUnit): number {
  return value * CM_PER[unit];
}

export function tempToDisplay(celsius: number, unit: TempUnit): number {
  return unit === "C" ? celsius : (celsius * 9) / 5 + 32;
}
export function tempFromDisplay(value: number, unit: TempUnit): number {
  return unit === "C" ? value : ((value - 32) * 5) / 9;
}

export function hardnessToDisplay(dh: number, unit: HardnessUnit): number {
  return unit === "dH" ? dh : dh * PPM_PER_DH;
}
export function hardnessFromDisplay(value: number, unit: HardnessUnit): number {
  return unit === "dH" ? value : value / PPM_PER_DH;
}

const VOLUME_LABEL: Record<VolumeUnit, string> = { L: "L", usgal: "US gal", ukgal: "UK gal" };
const LENGTH_LABEL: Record<LengthUnit, string> = { cm: "cm", in: "in" };
const TEMP_LABEL: Record<TempUnit, string> = { C: "°C", F: "°F" };

function trim(n: number, dp: number): string {
  return Number(n.toFixed(dp)).toString();
}

export function formatVolume(litres: number, unit: VolumeUnit): string {
  return `${trim(volumeToDisplay(litres, unit), 2)} ${VOLUME_LABEL[unit]}`;
}
export function formatLength(cm: number, unit: LengthUnit): string {
  return `${trim(lengthToDisplay(cm, unit), 1)} ${LENGTH_LABEL[unit]}`;
}
export function formatTemp(celsius: number, unit: TempUnit): string {
  return `${trim(tempToDisplay(celsius, unit), 1)} ${TEMP_LABEL[unit]}`;
}

export function hardnessLabel(unit: HardnessUnit, kind: "gh" | "kh"): string {
  if (unit === "ppm") return "mg/L";
  return kind === "gh" ? "°dH" : "°KH";
}
export function formatHardness(dh: number, unit: HardnessUnit, kind: "gh" | "kh"): string {
  const dp = unit === "dH" ? 1 : 0;
  return `${trim(hardnessToDisplay(dh, unit), dp)} ${hardnessLabel(unit, kind)}`;
}
