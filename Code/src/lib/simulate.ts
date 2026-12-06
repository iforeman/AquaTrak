import { tankLoad, type TankLoadItem, type TankLoadResult } from "./tankLoad";
import { setContext, computeBottleneck, type Bottleneck, type StockItem } from "./stockEngine";
import { checkPair } from "./compatibility";
import type { FishSpecies } from "./catalog";

export interface SimStockEntry {
  species: string;
  qty: number;
  juvenile: boolean;
  fish: FishSpecies;
}

export interface SimulateInput {
  litres: number;
  plants: string; // tank.plants as stored; tankLoad falls back to "none" for unknown values
  filtrationMultiplier: number;
  stock: SimStockEntry[];
}

export interface SimNewIssue {
  name: string;
  level: "warn" | "bad";
  reason: string;
  fix: string;
}

export type SimLoad = Pick<TankLoadResult, "ratio" | "status">;

export interface SimulationResult {
  before: SimLoad;
  after: SimLoad;
  bottleneck: Bottleneck;
  newIssues: SimNewIssue[];
  spaceLimited: boolean;
}

function toTankLoadItem(e: SimStockEntry): TankLoadItem {
  return {
    bioPoints: e.fish.bioPoints ?? 0,
    qty: e.qty,
    juvenile: e.juvenile,
  };
}

function engineStock(entries: SimStockEntry[]): StockItem[] {
  return entries.map((e) => ({
    species: e.species,
    qty: e.qty,
    fish: { species: e.species, tankMinL: e.fish.tankMinL ?? 0, swimZone: e.fish.swimZone ?? "Mid" },
  }));
}

function isCandidate(e: SimStockEntry, candidate: FishSpecies): boolean {
  return e.species === candidate.name || e.species === candidate.species;
}

export function simulateAdd(
  input: SimulateInput,
  candidate: FishSpecies,
  qty: number,
): SimulationResult {
  const { litres, plants, filtrationMultiplier } = input;

  const loadInput = (stock: SimStockEntry[]) =>
    tankLoad({ litres, plants, filtrationMultiplier, items: stock.map(toTankLoadItem) });

  const before = loadInput(input.stock);

  const afterStock = input.stock.map((e) => ({ ...e }));
  const existing = afterStock.find((e) => isCandidate(e, candidate));
  if (existing) {
    existing.qty += qty;
  } else {
    afterStock.push({ species: candidate.name, qty, juvenile: false, fish: candidate });
  }
  const after = loadInput(afterStock);

  setContext({ stock: engineStock(afterStock) });
  const bottleneck = computeBottleneck({ litres }, after.ratio, filtrationMultiplier);
  const spaceLimited = bottleneck.factor === "Swimming space";

  const newIssues: SimNewIssue[] = [];
  for (const e of input.stock) {
    if (isCandidate(e, candidate)) continue;
    const v = checkPair(candidate, e.fish);
    if (v && (v.level === "warn" || v.level === "bad")) {
      newIssues.push({
        name: e.fish.name ?? e.species,
        level: v.level,
        reason: v.reason ?? "",
        fix: v.fix ?? "",
      });
    }
  }

  return { before, after, bottleneck, newIssues, spaceLimited };
}
