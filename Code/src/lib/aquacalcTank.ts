import type {
  AquaCalcApplyPayload,
  Dimensions,
  LenUnit,
  Shape,
} from "../vendor/aquacalc-pro";

export const DISPLACEMENT_KEYS = [
  "hardware_displacement",
  "decor_displacement",
  "livestock_displacement",
] as const;

const INCH = 2.54;

const DISPLACEMENT_SET = new Set<string>(DISPLACEMENT_KEYS);

const isDisplacement = (key: string): boolean => DISPLACEMENT_SET.has(key);

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function dimsToCm(dims: Dimensions, lenUnit: LenUnit): Dimensions {
  const out: Dimensions = {};
  for (const key of Object.keys(dims) as (keyof Dimensions)[]) {
    const v = dims[key];
    if (v == null) continue;
    out[key] = isDisplacement(key)
      ? v
      : lenUnit === "inch"
        ? round1(v * INCH)
        : v;
  }
  return out;
}

export function dimsFromCm(
  dimsCm: Dimensions,
  lenUnit: LenUnit,
): Partial<Record<keyof Dimensions, string>> {
  const out: Partial<Record<keyof Dimensions, string>> = {};
  for (const key of Object.keys(dimsCm) as (keyof Dimensions)[]) {
    const v = dimsCm[key];
    if (v == null) continue;
    const value = isDisplacement(key)
      ? v
      : lenUnit === "inch"
        ? round1(v / INCH)
        : v;
    out[key] = String(value);
  }
  return out;
}

export function boxCm(
  shape: Shape,
  d: Dimensions,
): { width_cm: number; depth_cm: number; height_cm: number } {
  const L = d.length ?? 0, W = d.width ?? 0, S = d.side ?? 0, R = d.radius ?? 0;
  const [w, dp]: [number, number] = (() => {
    switch (shape) {
      case "Cube": return [S || L, S || L];
      case "Hexagon": return [2 * S, Math.sqrt(3) * S]; // regular, point to point
      case "Octagon": return [(1 + Math.SQRT2) * S, (1 + Math.SQRT2) * S];
      case "Cylinder": return [2 * R, 2 * R];
      case "Flat-Back-Cylinder": return [2 * R, R + (d.straight_depth ?? 0)];
      case "Corner-Cylinder": return [R, R];
      case "Corner-Pentagon": return [d.l_side ?? 0, d.l_side ?? 0];
      case "L-Shaped": return [L, d.width2 ?? 0]; // A and D are the overall sizes
      case "Bow-Front": return [L, d.c_width ?? 0]; // the bow's centre is the deepest point
      default: return [L, W]; // Rectangle, Flat-Back-Hexagon, Corner-Prism
    }
  })();
  return { width_cm: round1(w), depth_cm: round1(dp), height_cm: d.height ?? (shape === "Cube" ? S || L : 0) };
}

export interface TankFields {
  shape: Shape;
  dims_json: string;
  vol_total_litres: number;
  vol_real_litres: number;
  vol_useful_litres: number;
  substrate_height_cm: number | null;
  notes: string;
}

export function tankFields(
  p: AquaCalcApplyPayload,
  lenUnit: LenUnit,
): TankFields {
  const dimsCm = dimsToCm(p.dims, lenUnit);
  return {
    shape: p.shape,
    dims_json: JSON.stringify(dimsCm),
    vol_total_litres: p.results.volumeL,
    vol_real_litres: p.results.realL,
    vol_useful_litres: p.results.usefulL,
    substrate_height_cm: dimsCm.substrate_depth ?? null,
    notes: p.notes,
  };
}

export function parseStoredDims(json: string | null): Dimensions {
  if (json == null) return {};
  try {
    const parsed: unknown = JSON.parse(json);
    return parsed && typeof parsed === "object" ? (parsed as Dimensions) : {};
  } catch {
    return {};
  }
}
