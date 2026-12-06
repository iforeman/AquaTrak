import { qtyOf } from "./logbook";

export interface LifeStats {
  alive: number;
  bought: number;
  lastBought: string | null;
  born: number;
  dead: number;
  sold: number;
}

export interface PlantStats {
  alive: number;
  bought: number;
  lastBought: string | null;
  multiplied: number;
  removed: number;
  sold: number;
}

export interface StatEvent {
  kind: string | null;
  title: string;
  occurred_at: string;
}

function sumFor(kind: string, events: StatEvent[]): number {
  let total = 0;
  for (const e of events) {
    if (e.kind === kind) total += qtyOf(e.title);
  }
  return total;
}

function newestOf(kind: string, events: StatEvent[]): string | null {
  let bestTime = -Infinity;
  let best: string | null = null;
  for (const e of events) {
    if (e.kind !== kind) continue;
    const t = Date.parse(e.occurred_at);
    if (Number.isFinite(t) && t > bestTime) {
      bestTime = t;
      best = e.occurred_at;
    }
  }
  return best;
}

export function lifeStats(
  alive: number,
  events: StatEvent[],
  prefix: "fish" | "invert",
): LifeStats {
  return {
    alive,
    bought: sumFor(`${prefix}_purchase`, events),
    lastBought: newestOf(`${prefix}_purchase`, events),
    born: sumFor(`${prefix}_birth`, events),
    dead: sumFor(`${prefix}_death`, events),
    sold: sumFor(`${prefix}_sale`, events),
  };
}

export function plantStats(alive: number, events: StatEvent[]): PlantStats {
  return {
    alive,
    bought: sumFor("plant_purchase", events),
    lastBought: newestOf("plant_purchase", events),
    multiplied: sumFor("plant_multiplied", events),
    removed: sumFor("plant_removal", events),
    sold: sumFor("plant_sale", events),
  };
}

export const DENSITY_BANDS: { label: string; maxCm: number; ratio: number }[] = [
  { label: "<=5 cm", maxCm: 5, ratio: 1 },
  { label: "<=9 cm", maxCm: 9, ratio: 2 },
  { label: ">9 cm", maxCm: Infinity, ratio: 3 },
];

export interface DensityRow {
  label: string;
  ratio: number;
  quantity: number;
  totalCm: number;
  totalLitres: number;
}

export function fishDensity(fish: { qty: number; sizeCm: number }[]): DensityRow[] {
  return DENSITY_BANDS.map((band, i) => {
    const lower = i === 0 ? -Infinity : DENSITY_BANDS[i - 1]?.maxCm ?? -Infinity;
    let quantity = 0;
    let totalCm = 0;
    for (const f of fish) {
      if (f.sizeCm > lower && f.sizeCm <= band.maxCm) {
        quantity += f.qty;
        totalCm += f.qty * f.sizeCm;
      }
    }
    return {
      label: band.label,
      ratio: band.ratio,
      quantity,
      totalCm,
      totalLitres: totalCm * band.ratio,
    };
  });
}
