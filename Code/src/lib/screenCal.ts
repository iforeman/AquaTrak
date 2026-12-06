import { settingsRepo } from "./repos/settings";

export const CM_PER_IN = 2.54;
export const CSS_PX_PER_MM = 96 / 25.4;
export const CARD_W_MM = 85.6;
export const CARD_H_MM = 53.98;
export const DEFAULT_PX_PER_MM = CSS_PX_PER_MM;

export const PX_PER_MM_MIN = 0.5;
export const PX_PER_MM_MAX = 20;

export const PX_PER_MM_KEY = "compat:pxPerMm";

export const MM_PER_CM = 10;

export function clampPxPerMm(v: number | null | undefined): number {
  if (typeof v !== "number" || Number.isNaN(v) || v <= 0) return DEFAULT_PX_PER_MM;
  return Math.min(PX_PER_MM_MAX, Math.max(PX_PER_MM_MIN, v));
}

export function readPxPerMm(
  raw: number | string | null | undefined,
): { pxPerMm: number; calibrated: boolean } {
  const n = typeof raw === "string" ? (raw.trim() === "" ? NaN : parseFloat(raw)) : raw;
  const inBand =
    typeof n === "number" && !Number.isNaN(n) && n > PX_PER_MM_MIN && n < PX_PER_MM_MAX;
  return { pxPerMm: clampPxPerMm(n), calibrated: inBand };
}

export function calibrate(v: number): number | null {
  if (!Number.isFinite(v) || v <= 0) return null;
  return v > PX_PER_MM_MIN && v < PX_PER_MM_MAX ? v : null;
}

export function mmToPx(mm: number, pxPerMm: number = DEFAULT_PX_PER_MM): number {
  return mm * pxPerMm;
}
export function pxToMm(px: number, pxPerMm: number = DEFAULT_PX_PER_MM): number {
  return px / pxPerMm;
}

export function cardOutlinePx(pxPerMm = DEFAULT_PX_PER_MM): { wPx: number; hPx: number } {
  return { wPx: CARD_W_MM * pxPerMm, hPx: CARD_H_MM * pxPerMm };
}

export function fitMmScale(longestMm: number, pxPerMm: number, availablePx = 360, gapPx = 8): number {
  if (!(longestMm > 0) || !(pxPerMm > 0)) return 1;
  const needed = longestMm * pxPerMm;
  const target = availablePx - 2 * gapPx;
  return needed <= target ? 1 : target / needed;
}

export async function loadScale(): Promise<{ pxPerMm: number; calibrated: boolean }> {
  const raw = await settingsRepo.get(PX_PER_MM_KEY, "");
  return readPxPerMm(raw);
}

export async function saveScale(pxPerMm: number): Promise<boolean> {
  const n = clampPxPerMm(pxPerMm);
  if (!Number.isFinite(n)) return false;
  try {
    await settingsRepo.set(PX_PER_MM_KEY, String(n));
    return true;
  } catch {
    return false;
  }
}
