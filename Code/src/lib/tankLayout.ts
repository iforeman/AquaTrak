export type Zone = "top" | "mid" | "bottom";

export interface LayoutFishInput {
  species: string;
  qty: number;
  swimZone?: string | null;
  maxSizeCm?: number | null;
}

export interface LaidOutFish {
  name: string;
  x: number; // cm from the left wall, 0..width
  y: number; // cm down from the surface, 0..height
  len: number; // max_size_cm
  zone: Zone;
  label: boolean;
}

export interface TankLayout {
  fish: LaidOutFish[];
  warnings: string[];
  more: number;
}

const ZONE_ORDER: Zone[] = ["top", "mid", "bottom"];

const CENTER: Record<Zone, number> = {
  top: 1 / 6,
  mid: 1 / 2,
  bottom: 5 / 6,
};

export function zoneOf(swimZone?: string | null): Zone {
  const z = (swimZone ?? "").trim().toLowerCase();
  if (z.startsWith("top")) return "top";
  if (z.includes("bottom")) return "bottom";
  return "mid";
}

function num(n: number): string {
  return String(Math.round(n * 10) / 10);
}

export const DRAW_CAP = 30;

export function layout(
  tank: { width_cm: number; height_cm: number },
  stock: LayoutFishInput[],
  fmtLen: (cm: number) => string = (cm) => `${num(cm)} cm`,
): TankLayout {
  const width = Math.max(0, Number(tank.width_cm) || 0);
  const height = Math.max(0, Number(tank.height_cm) || 0);

  type One = { name: string; zone: Zone; len: number; entry: number };
  const firsts: One[] = [];
  const rest: One[] = [];
  stock.forEach((e, entry) => {
    const qty = Math.max(0, Math.floor(Number(e.qty) || 0));
    const zone = zoneOf(e.swimZone);
    const len = Number.isFinite(e.maxSizeCm) ? (e.maxSizeCm as number) : 0;
    for (let k = 0; k < qty; k++) (k === 0 ? firsts : rest).push({ name: e.species, zone, len, entry });
  });
  const individuals = [...firsts, ...rest];

  const drawn = individuals.slice(0, DRAW_CAP);
  const more = individuals.length - drawn.length;

  const groups: Record<Zone, One[]> = { top: [], mid: [], bottom: [] };
  for (const f of drawn) groups[f.zone].push(f);

  const fish: LaidOutFish[] = [];
  for (const zone of ZONE_ORDER) {
    const list = groups[zone].sort((a, b) => a.entry - b.entry);
    const n = list.length;
    const y = height * CENTER[zone];
    for (let i = 0; i < n; i++) {
      const item = list[i]!; // in range: i < n === list.length
      fish.push({
        name: item.name,
        x: width * (i + 0.5) / n,
        y,
        len: item.len,
        zone,
        label: i === 0 || list[i - 1]?.name !== item.name,
      });
    }
  }

  const quarter = width / 4;
  const warnings: string[] = [];
  const warned = new Set<string>();
  for (const e of stock) {
    const ms = e.maxSizeCm;
    if (ms == null) continue;
    if (ms > quarter && !warned.has(e.species)) {
      warned.add(e.species);
      warnings.push(
        `${e.species} max size ${fmtLen(ms)} exceeds one quarter of the tank length (${fmtLen(quarter)})`,
      );
    }
  }

  return { fish, warnings, more };
}
