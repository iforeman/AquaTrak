import { pairVerdict, type PairFish } from "./stockEngine";
import type { FishSpecies } from "./catalog";

export interface Tank {
  litres: number;
  brand: string;
  model: string;
}

export type PlantsLevel = "none" | "lightly" | "mid" | "heavily";

export const DIVISORS: Record<PlantsLevel, number> = {
  none: 5.0,
  lightly: 4.7,
  mid: 4.5,
  heavily: 4.3,
};

export const TARGET_RATIO = 0.85;
export const L_TO_GAL = 0.264172;

export interface StockItem {
  species: string;
  bioPoints: number;
  tankMinL: number;
  maxSizeCm?: number;
  qty: number;
}

export interface SpeciesRef {
  species?: string;
}

export interface RequiredLitres {
  litres: number;
  totalBioload: number;
  maxTankMin: number;
}

export function calculateTankSize(
  stock: StockItem[],
  plants: PlantsLevel = "none",
): RequiredLitres | null {
  if (stock.length === 0) return null;
  const divisor = DIVISORS[plants] || 5.0;
  let totalBioload = 0;
  let maxTankMin = 0;
  stock.forEach((s) => {
    totalBioload += (s.bioPoints || 1) * s.qty;
    const tm = s.tankMinL || 0;
    if (tm > maxTankMin) maxTankMin = tm;
  });
  const litresFromBioload = (totalBioload / TARGET_RATIO) * divisor;
  const litresNeeded = Math.max(litresFromBioload, maxTankMin, 20);
  return {
    litres: Math.ceil(litresNeeded / 5) * 5,
    totalBioload,
    maxTankMin,
  };
}

export function findNearestTanks(litres: number, catalog: readonly Tank[]): Tank[] {
  const sorted = [...catalog].sort((a, b) => (a.litres || 0) - (b.litres || 0));
  const matches = sorted.filter((t) => (t.litres || 0) >= litres);
  return matches.slice(0, 5);
}

function hasAlgaeEater(stockList: SpeciesRef[]): boolean {
  return stockList.some((s) =>
    /otocinclus|siamese algae|bristlenose|pleco|ancistrus|sae/.test(
      String(s.species || "").toLowerCase(),
    ),
  );
}
function hasDetritusEater(stockList: SpeciesRef[]): boolean {
  return stockList.some((s) =>
    /corydoras|cory\b|dwarf cory/.test(String(s.species || "").toLowerCase()),
  );
}
function hasSnail(stockList: SpeciesRef[]): boolean {
  return stockList.some((s) =>
    /nerite|mystery snail|ramshorn|mts|malaysian trumpet|assassin snail/.test(
      String(s.species || "").toLowerCase(),
    ),
  );
}
function hasShrimp(stockList: SpeciesRef[]): boolean {
  return stockList.some((s) =>
    /shrimp|amano|cherry shrimp|ghost shrimp|neocaridina|caridina/.test(
      String(s.species || "").toLowerCase(),
    ),
  );
}

export function getCleanupCrewRecommendations(
  litres: number,
  stockList: SpeciesRef[],
): string[] {
  const gal = litres * L_TO_GAL;
  const recs: string[] = [];
  const hasAlg = hasAlgaeEater(stockList);
  const hasDet = hasDetritusEater(stockList);
  const hasSn = hasSnail(stockList);
  const hasShr = hasShrimp(stockList);

  if (!hasSn) {
    const neriteCount = Math.max(1, Math.min(4, Math.ceil(gal / 10)));
    recs.push(`${neriteCount} nerite snail(s) - algae on glass`);
  }
  if (!hasShr && litres >= 40) {
    const amanoCount = Math.max(2, Math.min(6, Math.ceil(gal / 5)));
    recs.push(`${amanoCount} amano shrimp - hair algae, biofilm`);
  }
  if (!hasAlg && litres >= 80) {
    recs.push("4-6 otocinclus - algae specialists (need mature tank)");
  }
  if (!hasAlg && litres >= 100 && !/bristlenose|pleco|ancistrus/.test(stockList.map((s) => s.species || "").join(" ").toLowerCase())) {
    recs.push("1 bristlenose pleco - algae + veg (provide hiding spots)");
  }
  if (!hasDet && litres >= 60) {
    recs.push("6+ corydoras - detritus, substrate sifting");
  }
  if (litres <= 60 && !hasShr && !hasSn) {
    recs.push("Neocaridina (cherry) shrimp - small tanks, graze biofilm");
  }
  return recs;
}

export interface Clash { a: string; b: string; level: string; reason: string; fix?: string }

export function stockClashes(names: readonly string[], catalog: readonly FishSpecies[]): Clash[] {
  const fish = names
    .map((n) => catalog.find((f) => f.name === n || f.species === n))
    .filter((f): f is FishSpecies => !!f);
  const out: Clash[] = [];
  for (let i = 0; i < fish.length; i++)
    for (let j = i + 1; j < fish.length; j++) {
      const fa = fish[i], fb = fish[j];
      if (!fa || !fb) continue;
      const v = pairVerdict(fa as unknown as PairFish, fb as unknown as PairFish);
      if (v.level !== "ok") out.push({ a: fa.name, b: fb.name, ...v });
    }
  return out;
}
