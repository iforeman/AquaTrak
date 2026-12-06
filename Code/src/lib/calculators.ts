import { co2FromPhKh } from "./co2";

const round1 = (x: number) => Math.round(x * 10) / 10;
const round2 = (x: number) => Math.round(x * 100) / 100;

export const WALL = { glass: 0.0025, acrylic: 0.0004 } as const;
export const STAND = { wood: 0.0002, felt: 0.00009, rubber: 0.00005, open: 0.025 } as const;

export type HeaterInput = {
  widthCm: number;
  depthCm: number;
  waterCm: number;
  wallCm: number;
  deltaC: number;
  wall: keyof typeof WALL;
  stand: keyof typeof STAND;
};

export function heaterWatts(i: HeaterInput): {
  maintain: number;
  reach: number;
} | null {
  const { widthCm: W, depthCm: D, waterCm: H, wallCm: t, deltaC: dT, wall, stand } = i;
  if (W <= 0 || D <= 0 || H <= 0 || t <= 0) return null;

  const wallK = WALL[wall];
  const standK = STAND[stand];
  const area = 2 * W * H + 2 * H * D + W * D + (standK / wallK) * W * D;

  const maintain = round1((0.23889 * wallK * area * dT) / t);
  const reach = round1((0.3371 * wallK * area * dT) / (0.9 * t));
  return { maintain, reach };
}

export function flowSpeed(
  litresPerHour: number,
  sectionCm2: number,
): number | null {
  if (sectionCm2 <= 0) return null;
  return round1(litresPerHour / 3.6 / sectionCm2);
}

export function co2From(ph: number | null, kh: number | null): number | null {
  if (ph === null || kh === null || ph <= 0 || kh <= 0) return null;
  return co2FromPhKh(ph, kh);
}

export function phFrom(kh: number | null, co2: number | null): number | null {
  if (kh === null || co2 === null || kh <= 0 || co2 <= 0) return null;
  return round2(7 + Math.log10((3 * kh) / co2));
}

export function khFrom(ph: number | null, co2: number | null): number | null {
  if (ph === null || co2 === null || co2 <= 0) return null;
  return round2(co2 / 3 / 10 ** (7 - ph));
}

type UnitTable = Record<string, number>;
export const CONVERT: {
  length: UnitTable;
  volume: UnitTable;
  mass: UnitTable;
} = {
  length: { cm: 1, in: 2.54, ft: 30.48 }, // cm per unit
  volume: {
    l: 1,
    usgal: 3.785411784,
    ukgal: 4.54609,
    ml: 0.001,
    cuin: 0.016387064,
    tsp: 0.00492892,
  },
  mass: { mg: 0.001, g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 },
};

export function convert(
  kind: keyof typeof CONVERT,
  value: number,
  from: string,
  to: string,
): number {
  const table = CONVERT[kind];
  return (value * (table[from] ?? NaN)) / (table[to] ?? NaN);
}

export function convertTemp(
  value: number,
  from: "C" | "F" | "K",
  to: "C" | "F" | "K",
): number {
  const toC = (v: number, u: "C" | "F" | "K") =>
    u === "C" ? v : u === "F" ? (v - 32) / 1.8 : v - 273.15;
  const fromC = (c: number, u: "C" | "F" | "K") =>
    u === "C" ? c : u === "F" ? c * 1.8 + 32 : c + 273.15;
  return fromC(toC(value, from), to);
}
