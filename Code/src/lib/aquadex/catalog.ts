import { fishCatalog, plantCatalog } from "../catalog";
import { normalizeCare, normalizeTemp } from "./indexFilter";
import { plantEntry } from "../plantImages";
import invertsJson from "../../data/aquadex/invertebrates.json";

export type Category = "fish" | "plant" | "invertebrate";
export type WaterType = "freshwater" | "brackish" | "marine";
export type Ease = "Beginner" | "Intermediate" | "Advanced" | "Expert";
export type TemperamentFacet = "Peaceful" | "Semi-Aggressive" | "Aggressive";
export type IndexOrigin = "catalogue" | "plants" | "aquadex" | "mine";

export interface AquadexInvert {
  slug: string;
  commonName: string;
  scientificName: string;
  family: string | null;
  order: string | null;
  className: string | null;
  waterTypes: string[];
  phMin: number | null;
  phMax: number | null;
  tempMinC: number | null;
  tempMaxC: number | null;
  ghMin: number | null;
  ghMax: number | null;
  khMin: number | null;
  khMax: number | null;
  sgMin: number | null;
  sgMax: number | null;
  maxSizeCm: number | null;
  minTankL: number | null;
  difficulty: string | null;
  temperament: string | null;
  diet: string | null;
  groupMin: number | null;
  texts: Record<string, string> | null;
  synonyms: string[];
  otherNames: string[];
}

export interface IndexEntry {
  slug: string;
  category: Category;
  origin: IndexOrigin;
  commonName: string;
  scientificName: string;
  otherNames: string[];
  family: string | null;
  waterTypes: WaterType[];
  ease: Ease | null;
  temperament: TemperamentFacet | null;
  phMin: number | null;
  phMax: number | null;
  tempMinC: number | null;
  tempMaxC: number | null;
}

function slugify(name: string): string {
  return String(name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function plantSlug(name: string): string {
  return plantEntry(name)?.slug || slugify(name);
}

function careEase(care: string | null | undefined): Ease | null {
  switch (normalizeCare(care)) {
    case "Easy":
      return "Beginner";
    case "Intermediate":
      return "Intermediate";
    case "Advanced":
      return "Advanced";
    case "Expert":
      return "Expert";
    default:
      return null;
  }
}

function careTemperament(temperament: string | null | undefined): TemperamentFacet | null {
  switch (normalizeTemp(temperament)) {
    case "Peaceful":
      return "Peaceful";
    case "Semi-aggressive":
      return "Semi-Aggressive";
    case "Aggressive":
      return "Aggressive";
    default:
      return null;
  }
}

function invertEase(difficulty: string | null | undefined): Ease | null {
  switch (String(difficulty ?? "").trim().toLowerCase()) {
    case "very_easy":
    case "just_add_water":
    case "easy":
      return "Beginner";
    case "moderate":
    case "varies":
      return "Intermediate";
    case "challenging":
    case "difficult":
      return "Advanced";
    case "very_difficult":
      return "Expert";
    default:
      return null;
  }
}

function invertTemperament(temperament: string | null | undefined): TemperamentFacet | null {
  switch (String(temperament ?? "").trim().toLowerCase()) {
    case "peaceful":
      return "Peaceful";
    case "semi_aggressive":
      return "Semi-Aggressive";
    case "aggressive":
    case "highly_aggressive":
      return "Aggressive";
    default:
      return null;
  }
}

function invertWaterTypes(raw: string[] | undefined): WaterType[] {
  const out: WaterType[] = [];
  for (const w of raw ?? []) {
    const s = String(w).trim().toLowerCase();
    if (s === "seawater" || s === "marine") out.push("marine");
    else if (s === "brackish") out.push("brackish");
    else if (s === "freshwater") out.push("freshwater");
  }
  return out;
}

export function aquadexInverts(): AquadexInvert[] {
  return invertsJson as unknown as AquadexInvert[];
}

export async function aquadexIndex(): Promise<IndexEntry[]> {
  const [fish, plants, inverts] = await Promise.all([
    fishCatalog(),
    plantCatalog(),
    Promise.resolve(aquadexInverts()),
  ]);

  const entries: IndexEntry[] = [];

  for (const f of fish) {
    entries.push({
      slug: f.slug || slugify(f.name),
      category: String(f.group ?? "").startsWith("invert") ? "invertebrate" : "fish",
      origin: f.source === "mine" ? "mine" : "catalogue",
      commonName: f.name,
      scientificName: f.scientificName ?? "",
      otherNames: Object.values(f.names ?? {}),
      family: f.family ?? null,
      waterTypes: f.source !== "mine" && (f.phMin ?? 0) >= 8.1 ? ["marine"] : ["freshwater"],
      ease: careEase(f.careLevel),
      temperament: careTemperament(f.temperament),
      phMin: f.phMin,
      phMax: f.phMax,
      tempMinC: f.tempMinC,
      tempMaxC: f.tempMaxC,
    });
  }

  for (const p of plants) {
    entries.push({
      slug: plantSlug(p.name),
      category: "plant",
      origin: p.category === "mine" ? "mine" : "plants",
      commonName: p.name,
      scientificName: p.scientific ?? "",
      otherNames: [],
      family: null,
      waterTypes: ["freshwater"],
      ease: careEase(p.careLevel),
      temperament: null,
      phMin: p.phMin ?? null,
      phMax: p.phMax ?? null,
      tempMinC: p.tempMinC ?? null,
      tempMaxC: p.tempMaxC ?? null,
    });
  }

  for (const r of inverts) {
    entries.push({
      slug: r.slug,
      category: "invertebrate",
      origin: "aquadex",
      commonName: r.commonName,
      scientificName: r.scientificName,
      otherNames: r.otherNames ?? [],
      family: r.family ?? null,
      waterTypes: invertWaterTypes(r.waterTypes),
      ease: invertEase(r.difficulty),
      temperament: invertTemperament(r.temperament),
      phMin: r.phMin ?? null,
      phMax: r.phMax ?? null,
      tempMinC: r.tempMinC ?? null,
      tempMaxC: r.tempMaxC ?? null,
    });
  }

  entries.sort((a, b) => a.commonName.localeCompare(b.commonName));
  return entries;
}
