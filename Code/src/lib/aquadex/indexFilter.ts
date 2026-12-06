import type { FishSpecies } from "../catalog";

export const BATCH = 72;

export const CARE_LEVELS = ["Easy", "Intermediate", "Advanced", "Expert", "Varies"] as const;
export const TEMPERAMENTS = ["Peaceful", "Semi-aggressive", "Aggressive"] as const;

export interface SpeciesFilter {
  q?: string;
  care?: string;
  temperament?: string;
  maxTankL?: number;
  group?: string;
}

export function normalizeCare(c: string | null | undefined): string {
  if (!c || String(c).trim() === "") return "Varies";
  const x = String(c).trim();
  if (CARE_LEVELS.includes(x as (typeof CARE_LEVELS)[number])) return x;
  const low = x.toLowerCase();
  if (low.indexOf("expert") !== -1 || low.indexOf("advanced") !== -1) {
    return low.indexOf("expert") !== -1 ? "Expert" : "Advanced";
  }
  if (low.indexOf("intermediate") !== -1) return "Intermediate";
  if (low.indexOf("easy") !== -1) return "Easy";
  return "Varies";
}

export function normalizeTemp(t: string | null | undefined): string {
  if (!t) return "Peaceful";
  const low = String(t).toLowerCase();
  if (low.indexOf("aggressive") !== -1 && low.indexOf("semi") === -1) return "Aggressive";
  if (low.indexOf("semi") !== -1 || low.indexOf("fin") !== -1) return "Semi-aggressive";
  return "Peaceful";
}

export function groupKey(f: FishSpecies): string {
  const g = (f.groupDisplay || f.group || "Other").trim();
  return g;
}

const GROUP_PATTERNS: Record<string, RegExp> = {
  "Tetra": /tetra/i,
  "Cichlid": /cichlid/i,
  "Catfish & Cory": /cory|catfish/i,
  "Livebearer & Killifish": /livebearer|killifish|guppy|molly|platy|swordtail/i,
  "Barb & Shark": /barb|shark/i,
  "Rasbora": /rasbora/i,
  "Gourami": /gourami/i,
  "Loach": /loach/i,
  "Shrimp": /shrimp/i,
  "Snail": /snail/i,
  "Goldfish": /goldfish/i,
  "Betta": /betta/i,
  "Danio & Minnow": /danio|minnow/i,
  "Rainbowfish": /rainbow/i,
};

const ANY_GROUP = /tetra|cichlid|cory|livebearer|killifish|barb|shark|rasbora|gourami|loach|shrimp|snail|goldfish|betta|danio|minnow|rainbow/i;

export function passesGroupFilter(fish: FishSpecies, sel: string | null | undefined): boolean {
  if (!sel || sel === "All") return true;
  const g = groupKey(fish);
  if (sel === g) return true;
  const pat = GROUP_PATTERNS[sel];
  if (pat && pat.test(g)) return true;
  if (sel === "Other" && !ANY_GROUP.test(g)) return true;
  return false;
}

export function filterSpecies(list: FishSpecies[], f: SpeciesFilter): FishSpecies[] {
  const q = (f.q ?? "").trim().toLowerCase();
  const care = f.care;
  const temp = f.temperament;
  const maxL = f.maxTankL;
  const group = f.group;

  return list.filter((fish) => {
    if (q) {
      const hay = [
        fish.name,
        fish.species,
        fish.scientificName,
        ...Object.values(fish.names ?? {}),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    if (care && care !== "All" && normalizeCare(fish.careLevel) !== care) return false;
    if (temp && temp !== "All" && normalizeTemp(fish.temperament) !== temp) return false;
    if (typeof maxL === "number" && (Number(fish.tankMinL) || 0) > maxL) return false;
    if (!passesGroupFilter(fish, group)) return false;
    return true;
  });
}

import type {
  Category,
  WaterType,
  Ease,
  TemperamentFacet,
  IndexEntry,
} from "./catalog";

export interface Facets {
  categories: Category[];
  waterTypes: WaterType[];
  ease: Ease[];
  temperament: TemperamentFacet[];
  phRange: [number, number];
  tempRange: [number, number];
}

export const PH_LIMITS: [number, number] = [4, 9];
export const TEMP_LIMITS: [number, number] = [15, 32];

export const NO_FACETS: Facets = {
  categories: [],
  waterTypes: [],
  ease: [],
  temperament: [],
  phRange: [PH_LIMITS[0], PH_LIMITS[1]],
  tempRange: [TEMP_LIMITS[0], TEMP_LIMITS[1]],
};

export type FacetKey = "categories" | "waterTypes" | "ease" | "temperament";

export const GROUPS = [
  {
    key: "categories",
    title: "Kingdom",
    values: [
      { value: "fish", label: "Fish" },
      { value: "plant", label: "Plants" },
      { value: "invertebrate", label: "Invertebrates" },
    ],
  },
  {
    key: "waterTypes",
    title: "Water type",
    values: [
      { value: "freshwater", label: "Freshwater" },
      { value: "brackish", label: "Brackish" },
      { value: "marine", label: "Seawater" },
    ],
  },
  {
    key: "ease",
    title: "Ease of care",
    values: [
      { value: "Beginner", label: "Beginner" },
      { value: "Intermediate", label: "Intermediate" },
      { value: "Advanced", label: "Advanced" },
      { value: "Expert", label: "Expert" },
    ],
  },
  {
    key: "temperament",
    title: "Temperament",
    values: [
      { value: "Peaceful", label: "Peaceful" },
      { value: "Semi-Aggressive", label: "Semi-Aggressive" },
      { value: "Aggressive", label: "Aggressive" },
    ],
  },
] as const;

export function facetValues(e: IndexEntry, key: FacetKey): string[] {
  switch (key) {
    case "categories":
      return [e.category];
    case "waterTypes":
      return e.waterTypes;
    case "ease":
      return e.ease ? [e.ease] : [];
    case "temperament":
      return e.temperament ? [e.temperament] : [];
    default:
      return [];
  }
}

function isNarrowed(range: [number, number], limits: [number, number]): boolean {
  return range[0] > limits[0] || range[1] < limits[1];
}

function overlapsKnown(
  min: number | null,
  max: number | null,
  lo: number,
  hi: number,
): boolean {
  if (min === null || max === null) return true;
  return min <= hi && lo <= max;
}

export function matchesFacets(e: IndexEntry, f: Facets, skip?: FacetKey): boolean {
  const keys: FacetKey[] = ["categories", "waterTypes", "ease", "temperament"];
  for (const k of keys) {
    if (k === skip) continue;
    const selected: string[] = f[k] as string[];
    if (selected.length === 0) continue;
    const own = facetValues(e, k);
    let hit = false;
    for (const v of own) {
      if (selected.includes(v)) {
        hit = true;
        break;
      }
    }
    if (!hit) return false;
  }
  if (isNarrowed(f.phRange, PH_LIMITS) && !overlapsKnown(e.phMin, e.phMax, f.phRange[0], f.phRange[1]))
    return false;
  if (isNarrowed(f.tempRange, TEMP_LIMITS) && !overlapsKnown(e.tempMinC, e.tempMaxC, f.tempRange[0], f.tempRange[1]))
    return false;
  return true;
}

export function activeFacetCount(f: Facets): number {
  let n = f.categories.length + f.waterTypes.length + f.ease.length + f.temperament.length;
  if (isNarrowed(f.phRange, PH_LIMITS)) n++;
  if (isNarrowed(f.tempRange, TEMP_LIMITS)) n++;
  return n;
}

export type NavFilter = "all" | Category;

export function kingdomParam(search: string): NavFilter | null {
  const k = new URLSearchParams(search).get("kingdom");
  if (k === "all" || k === "fish" || k === "plant" || k === "invertebrate") return k;
  return null;
}

export function filterIndex(
  rows: IndexEntry[],
  q: {
    filter: NavFilter;
    nameQuery?: string;
    sciQuery?: string;
    facets?: Facets;
    fits?: Set<string> | null;
  },
): IndexEntry[] {
  const name = (q.nameQuery ?? "").trim().toLowerCase();
  const sci = (q.sciQuery ?? "").trim().toLowerCase();
  const facets = q.facets ?? NO_FACETS;
  const fits = q.fits ?? null;

  let out = rows.filter((row) => {
    if (q.filter !== "all" && row.category !== q.filter) return false;
    if (name) {
      const inCommon = row.commonName.toLowerCase().includes(name);
      const inAlt = row.otherNames.some((o) => o.toLowerCase().includes(name));
      if (!inCommon && !inAlt) return false;
    }
    if (sci && !row.scientificName.toLowerCase().includes(sci)) return false;
    if (!matchesFacets(row, facets)) return false;
    if (fits && !fits.has(row.slug)) return false;
    return true;
  });

  if (name) {
    const rank = (row: IndexEntry): number => {
      const c = row.commonName.toLowerCase();
      if (c.startsWith(name)) return 0;
      if (c.includes(name)) return 1;
      return 2;
    };
    out = out.slice().sort((a, b) => rank(a) - rank(b));
  }
  return out;
}

export function facetCounts(rows: IndexEntry[], f: Facets): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const g of GROUPS) {
    for (const v of g.values) {
      const key = `${g.key}:${v.value}`;
      let n = 0;
      for (const row of rows) {
        if (!matchesFacets(row, f, g.key)) continue;
        const own = facetValues(row, g.key);
        if (own.includes(v.value)) n++;
      }
      counts[key] = n;
    }
  }
  return counts;
}

export function fitsWater(
  rows: IndexEntry[],
  reading: { ph: number | null; temperature: number | null },
): { fits: Set<string>; notChecked: Map<string, string[]> } {
  const fits = new Set<string>();
  const notChecked = new Map<string, string[]>();

  for (const row of rows) {
    let fitsRow = true;
    const missing: string[] = [];

    if (reading.ph !== null) {
      if (row.phMin === null || row.phMax === null) {
        missing.push("pH");
      } else if (reading.ph < row.phMin || reading.ph > row.phMax) {
        fitsRow = false;
      }
    }
    if (reading.temperature !== null) {
      if (row.tempMinC === null || row.tempMaxC === null) {
        missing.push("Temperature");
      } else if (reading.temperature < row.tempMinC || reading.temperature > row.tempMaxC) {
        fitsRow = false;
      }
    }

    if (fitsRow) fits.add(row.slug);
    if (missing.length) notChecked.set(row.slug, missing);
  }

  return { fits, notChecked };
}
