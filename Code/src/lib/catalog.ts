export interface FishSpecies {
  name: string;
  scientificName: string | null;
  group: string;
  careLevel: string;
  diet: string;
  origin: string;
  temperament: string;
  swimZone: string;
  maxSizeCm: number | null;
  tempMinC: number | null;
  tempMaxC: number | null;
  phMin: number | null;
  phMax: number | null;
  tankMinL: number | null;
  isPredator: boolean;
  isFinNipper: boolean;
  isShoaling: boolean;
  minGroupSize: number | null;
  maxGroupSize: number | null;
  bioPoints: number | null;
  bioloadFactor: number | null;
  compatibilityScore: number | null;
  warningNotes: string;
  species?: string;
  slug?: string;
  body?: string;
  warn?: string;
  groupDisplay?: string;
  tempMin?: number | null;
  tempMax?: number | null;
  search?: string;
  image?: string;
  names?: Record<string, string>;
  family?: string;
  lifespanYears?: string;
  bestFoods?: string;
  tankMatesGood?: string;
  tankMatesAvoid?: string;
  aggressionLevel?: string;
  source?: string;
  ghMin?: number | null;
  ghMax?: number | null;
  khMin?: number | null;
  khMax?: number | null;
  isJoke?: boolean;
  conflicts?: Record<string, unknown>;
}

export interface Plant {
  name: string;
  image?: string;
  scientific?: string;
  category?: string;
  careLevel?: string;
  lighting?: string;
  co2?: boolean;
  growthRate?: string;
  maxHeightCm?: number | null;
  placement?: string;
  tempMinC?: number | null;
  tempMaxC?: number | null;
  phMin?: number | null;
  phMax?: number | null;
  sections?: { heading: string; paragraphs: string[]; items: string[] }[];
  faq?: { q: string; a: string }[];
}

export interface SpeciesPage {
  sections: { heading: string; paragraphs: string[]; items: string[] }[];
  faq: { q: string; a: string }[];
}

import fishJson from "../data/vendor/fish.json";
import plantJson from "../data/vendor/plants.json";
import tankJson from "../data/vendor/tanks.json";
import setupJson from "../data/vendor/setups.json";

import { toFish, toPlant } from "./mySpeciesMap";
import { mySpeciesRepo, type MySpecies } from "./repos/mySpecies";

async function mineSpecies(): Promise<MySpecies[]> {
  try {
    return await mySpeciesRepo.list();
  } catch {
    return [];
  }
}

export async function fishCatalog(): Promise<FishSpecies[]> {
  const mine = await mineSpecies();
  return [
    ...(fishJson as unknown as FishSpecies[]).filter((f) => !f.isJoke),
    ...mine.filter((r) => r.kind !== "plant").map(toFish),
  ];
}

export function isInvertebrate(name: string): boolean {
  const species = (fishJson as unknown as FishSpecies[]).find(
    (f) => f.name === name || f.species === name,
  );
  return (species?.group ?? "").startsWith("invert");
}

export async function plantCatalog(): Promise<Plant[]> {
  const mine = await mineSpecies();
  return [
    ...(plantJson as unknown as Plant[]),
    ...mine.filter((r) => r.kind === "plant").map(toPlant),
  ];
}

export function tankCatalog(): unknown[] {
  return tankJson as unknown[];
}

export function setupCatalog(): unknown[] {
  return setupJson as unknown[];
}

let pagesPromise: Promise<Record<string, SpeciesPage>> | null = null;

export async function speciesPage(slug: string): Promise<SpeciesPage | undefined> {
  pagesPromise ??= import("../data/vendor/speciesPages.json").then(
    (m) => (m.default ?? m) as unknown as Record<string, SpeciesPage>,
  );
  const page = (await pagesPromise)[slug];
  if (!page) return undefined;
  if (!page.sections.length && !page.faq.length) return undefined;
  return page;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  const src = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.length > 1 || (r.length === 1 && r[0] !== ""));
}

