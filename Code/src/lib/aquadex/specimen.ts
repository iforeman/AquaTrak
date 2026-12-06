import {
  IndexEntry,
  IndexOrigin,
  AquadexInvert,
  Category,
  WaterType,
  Ease,
  TemperamentFacet,
} from "./catalog";
import { FishSpecies, Plant } from "../catalog";
import hardnessJson from "../../data/aquadex/hardness.json";

export interface HardnessRecord {
  ghMin?: number;
  ghMax?: number;
  ghSource?: string;
  khMin?: number;
  khMax?: number;
  khSource?: string;
}
export const HARDNESS = (hardnessJson as { species: Record<string, HardnessRecord> }).species;

export type Range = { min: number; max: number } | null;

export interface SpecimenText {
  id: string;
  title: string;
  body: string;
}

export interface Specimen {
  slug: string;
  category: Category;
  origin: IndexOrigin;
  name: string;
  binomial: string;
  family: string | null;
  order: string | null;
  waterTypes: WaterType[];
  maxSizeCm: number | null;
  groupMin: number | null;
  minTankL: number | null;
  diet: string | null;
  temperamentLabel: TemperamentFacet | null;
  easeLabel: Ease | null;
  careStars: number | null;
  temperamentStars: number | null;
  placement: string | null;
  co2: boolean | null;
  lighting: string | null;
  growthRate: string | null;
  personality: string[];
  careTips: string[];
  ph: Range;
  tempC: Range;
  gh: Range;
  kh: Range;
  ghSource?: string | null;
  khSource?: string | null;
  sg: Range;
  habitat: string | null;
  appearance: string | null;
  otherNames: string[];
  texts: SpecimenText[];
  photo?: string | null;
}

function range(min: number | null | undefined, max: number | null | undefined): Range {
  if (min == null || max == null) return null;
  return { min, max };
}

function clean(list: string[] | undefined): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of list ?? []) {
    const s = String(raw ?? "").trim();
    if (s && !seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  return out;
}

function text(v: string | null | undefined): string | null {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
}

function capping(list: string[], n: number): string[] {
  return list.map((s) => s.trim()).filter((s) => s.length > 0).slice(0, n);
}

function firstItems(body: string | null | undefined, n: number): string[] {
  const out: string[] = [];
  for (const line of String(body ?? "").split(/\r?\n+/)) {
    let s = line.trim().replace(/^[-*•]\s+/, "").trim();
    if (!s) continue;
    for (const part of s.split(/(?<=[.!?])\s+/)) {
      const piece = part.trim();
      if (piece) {
        out.push(piece);
        if (out.length >= n) return out;
      }
    }
  }
  return out;
}

const CARE_STARS: Record<Ease, number> = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
  Expert: 4,
};

const TEMPERAMENT_STARS: Record<TemperamentFacet, number> = {
  Peaceful: 1,
  "Semi-Aggressive": 2,
  Aggressive: 3,
};

const AGGRESSION: Record<string, string> = {
  peaceful: "Peaceful",
  "semi-aggressive": "Semi-aggressive",
  aggressive: "Aggressive",
  high: "Aggressive",
  "highly-aggressive": "Highly aggressive",
  "very high": "Highly aggressive",
};

const INVERT_TEXTS: [string, string][] = [
  ["overview", "Overview"],
  ["identification", "Appearance"],
  ["habitat", "Natural Habitat"],
  ["behaviour", "Behaviour"],
  ["sexing", "Sexual Dimorphism"],
  ["tank_setup", "Care tips"],
  ["environment_specifics", "Environment & care"],
  ["diet", "Diet & Feeding"],
  ["feeding_regime", "Feeding regime"],
  ["breeding", "Breeding"],
  ["tank_compatibility", "Tank mates & compatibility"],
  ["notes", "Keeper's notes"],
];

function fishPersonality(f: FishSpecies): string[] {
  const out: string[] = [];
  const zone = text(f.swimZone);
  if (zone) out.push(`Swims: ${zone}`);
  if (f.isShoaling) {
    out.push(
      f.minGroupSize && f.minGroupSize > 1
        ? `Keep in groups of ${f.minGroupSize}+`
        : "Keep in groups",
    );
  }
  const ag = text(f.aggressionLevel);
  if (ag) out.push(AGGRESSION[ag.toLowerCase()] ?? ag);
  if (f.isFinNipper) out.push("Nips fins");
  if (f.isPredator) out.push("Predatory");
  return out;
}

function fishCareTips(f: FishSpecies): string[] {
  const out: string[] = [];
  if (f.bestFoods && f.bestFoods.trim()) out.push(f.bestFoods.trim());
  const good = text(f.tankMatesGood);
  if (good) out.push(`Good with: ${good}`);
  const avoid = text(f.tankMatesAvoid);
  if (avoid) out.push(`Avoid: ${avoid}`);
  const warn = text(f.warningNotes);
  if (warn) out.push(warn);
  return capping(out, 4);
}

function plantPersonality(p: Plant): string[] {
  const out: string[] = [];
  const g = text(p.growthRate);
  if (g) out.push(`${g} grower`);
  const pl = text(p.placement);
  if (pl) out.push(pl);
  return out;
}

function plantCareTips(p: Plant): string[] {
  const out: string[] = [];
  const light = text(p.lighting);
  if (light) out.push(`${light} light`);
  if (p.co2 === true) out.push("CO₂ needed");
  else if (p.co2 === false) out.push("No CO₂ needed");
  return capping(out, 4);
}

function invertTexts(inv: AquadexInvert): SpecimenText[] {
  const texts = inv.texts ?? {};
  const out: SpecimenText[] = [];
  for (const [key, title] of INVERT_TEXTS) {
    const body = text(texts[key]);
    if (body) out.push({ id: `sec-${key}`, title, body });
  }
  return out;
}

function invertCareTips(inv: AquadexInvert): string[] {
  const texts = inv.texts ?? {};
  const setup = capping(firstItems(texts.tank_setup, 2), 4);
  if (setup.length) return setup;
  return capping(firstItems(texts.environment_specifics, 2), 4);
}

export function toSpecimen(
  e: IndexEntry,
  src: { fish?: FishSpecies; plant?: Plant; invert?: AquadexInvert },
): Specimen {
  const s: Specimen = {
    slug: e.slug,
    category: e.category,
    origin: e.origin,
    photo: e.origin === "mine" ? (src.fish?.image ?? src.plant?.image ?? null) : null,
    name: e.commonName,
    binomial: e.scientificName,
    family: e.family,
    order: null,
    waterTypes: e.waterTypes,
    maxSizeCm: null,
    groupMin: null,
    minTankL: null,
    diet: null,
    temperamentLabel: e.temperament,
    easeLabel: e.ease,
    careStars: e.ease ? CARE_STARS[e.ease] : null,
    temperamentStars: e.temperament ? TEMPERAMENT_STARS[e.temperament] : null,
    placement: null,
    co2: null,
    lighting: null,
    growthRate: null,
    personality: [],
    careTips: [],
    ph: range(e.phMin, e.phMax),
    tempC: range(e.tempMinC, e.tempMaxC),
    gh: null,
    kh: null,
    sg: null,
    habitat: null,
    appearance: null,
    otherNames: clean(e.otherNames),
    texts: [],
  };

  if (src.invert) {
    const inv = src.invert;
    s.order = inv.order;
    s.maxSizeCm = inv.maxSizeCm;
    s.groupMin = inv.groupMin;
    s.minTankL = inv.minTankL;
    s.diet = inv.diet;
    s.gh = range(inv.ghMin, inv.ghMax);
    s.kh = range(inv.khMin, inv.khMax);
    const h = HARDNESS[`aquadex:${inv.slug}`];
    if (!s.gh && h?.ghSource) { s.gh = range(h.ghMin, h.ghMax); s.ghSource = h.ghSource; }
    if (!s.kh && h?.khSource) { s.kh = range(h.khMin, h.khMax); s.khSource = h.khSource; }
    s.sg = range(inv.sgMin, inv.sgMax);
    s.personality = capping(firstItems(inv.texts?.behaviour, 2), 4);
    s.careTips = invertCareTips(inv);
    s.appearance = text(inv.texts?.identification);
    s.habitat = text(inv.texts?.habitat);
    s.texts = invertTexts(inv);
    return s;
  }

  if (src.plant) {
    const p = src.plant;
    s.maxSizeCm = p.maxHeightCm ?? null;
    s.placement = p.placement ?? null;
    s.co2 = p.co2 ?? null;
    s.lighting = p.lighting ?? null;
    s.growthRate = p.growthRate ?? null;
    s.personality = plantPersonality(p);
    s.careTips = plantCareTips(p);
    return s;
  }

  if (src.fish) {
    const f = src.fish;
    s.maxSizeCm = f.maxSizeCm;
    s.groupMin = f.minGroupSize;
    s.minTankL = f.tankMinL;
    s.diet = f.diet;
    s.habitat = f.origin;
    if (e.waterTypes.includes("marine")) s.sg = { min: 1.023, max: 1.026 };
    const h = HARDNESS[f.name];
    if (h) {
      s.gh = range(h.ghMin, h.ghMax);
      s.kh = range(h.khMin, h.khMax);
      s.ghSource = h.ghSource ?? null;
      s.khSource = h.khSource ?? null;
    }
    if (!s.gh) s.gh = range(f.ghMin ?? null, f.ghMax ?? null);
    if (!s.kh) s.kh = range(f.khMin ?? null, f.khMax ?? null);
    s.personality = fishPersonality(f);
    s.careTips = fishCareTips(f);
    return s;
  }

  return s;
}
