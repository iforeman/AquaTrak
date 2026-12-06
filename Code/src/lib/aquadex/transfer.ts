import type { Specimen, Range } from "./specimen";
import type { IndexEntry } from "./catalog";
import type { MySpecies, MySpeciesInput } from "../repos/mySpecies";
import { EASES, TEMPERAMENTS, type SpecimenEdits } from "./specimenEdits";

export const FORMAT = "aquatrak-aquadex";
export const VERSION = 1;
export const UNITS = { length: "cm", temperature: "°C", hardness: "°dH", volume: "litres", tds: "ppm", sg: "specific gravity" };

export type FieldType = "text" | "number" | "list" | "choice" | "yesno";
export interface Field {
  key: string;
  label: string;
  type: FieldType;
  help: string;
  choices?: readonly string[];
  synonyms?: readonly string[];
  required?: boolean;
}

export const KINDS = ["fish", "invertebrate", "plant"] as const;
export type Kind = (typeof KINDS)[number];

export const FIELDS: readonly Field[] = [
  { key: "name", label: "Common name", type: "text", required: true, help: "Required. Matches an existing species (ignoring capitals).", synonyms: ["common name", "commonname", "species", "species name", "title"] },
  { key: "kind", label: "Kind", type: "choice", choices: KINDS, help: "fish, invertebrate or plant (also: shrimp, snail, crab → invertebrate). Blank uses the default you pick.", synonyms: ["type", "category", "group", "kingdom"] },
  { key: "scientific_name", label: "Scientific name", type: "text", help: "Genus species. Also used to match an existing species.", synonyms: ["binomial", "latin name", "scientific", "latin"] },
  { key: "other_names", label: "Other names", type: "list", help: "Separated by ; (semicolon).", synonyms: ["aka", "also known as", "synonyms", "trade names"] },
  { key: "family", label: "Family", type: "text", help: "e.g. Characidae.", synonyms: [] },
  { key: "order", label: "Order", type: "text", help: "e.g. Characiformes.", synonyms: [] },
  { key: "origin", label: "Origin", type: "text", help: "Where it comes from in the wild.", synonyms: ["distribution", "region", "native to"] },
  { key: "water_type", label: "Water type", type: "list", help: "freshwater; brackish; marine.", synonyms: ["water", "salinity type"] },
  { key: "max_size_cm", label: "Adult size / height (cm)", type: "number", help: "Centimetres. Plants: height.", synonyms: ["size", "max size", "size cm", "adult size", "height", "max height", "length"] },
  { key: "min_tank_l", label: "Minimum tank (litres)", type: "number", help: "Litres.", synonyms: ["min tank", "tank size", "minimum tank", "tank litres"] },
  { key: "group_min", label: "Group of at least", type: "number", help: "Smallest group to keep.", synonyms: ["group", "min group", "school size", "group size"] },
  { key: "ph_min", label: "pH min", type: "number", help: "0–14.", synonyms: ["ph low", "min ph", "phmin"] },
  { key: "ph_max", label: "pH max", type: "number", help: "0–14.", synonyms: ["ph high", "max ph", "phmax"] },
  { key: "temp_min_c", label: "Temperature min", type: "number", help: "°C in an AquaTrak file; pick °F below for a file in °F.", synonyms: ["temp min", "min temp", "temperature min", "tempmin", "temp low", "temp min c"] },
  { key: "temp_max_c", label: "Temperature max", type: "number", help: "°C in an AquaTrak file; pick °F below for a file in °F.", synonyms: ["temp max", "max temp", "temperature max", "tempmax", "temp high", "temp max c"] },
  { key: "gh_min", label: "GH min (°dH)", type: "number", help: "German degrees (°dH).", synonyms: ["gh low", "min gh", "dgh min", "hardness min"] },
  { key: "gh_max", label: "GH max (°dH)", type: "number", help: "German degrees (°dH).", synonyms: ["gh high", "max gh", "dgh max", "hardness max"] },
  { key: "kh_min", label: "KH min (°dH)", type: "number", help: "German degrees (°dH).", synonyms: ["kh low", "min kh", "dkh min"] },
  { key: "kh_max", label: "KH max (°dH)", type: "number", help: "German degrees (°dH).", synonyms: ["kh high", "max kh", "dkh max"] },
  { key: "sg_min", label: "Specific gravity min", type: "number", help: "Marine and brackish, e.g. 1.023.", synonyms: ["sg low", "salinity min"] },
  { key: "sg_max", label: "Specific gravity max", type: "number", help: "Marine and brackish, e.g. 1.026.", synonyms: ["sg high", "salinity max"] },
  { key: "tds_min", label: "TDS min (ppm)", type: "number", help: "ppm. Shrimp and snails.", synonyms: ["tds low", "min tds"] },
  { key: "tds_max", label: "TDS max (ppm)", type: "number", help: "ppm. Shrimp and snails.", synonyms: ["tds high", "max tds"] },
  { key: "temperament", label: "Temperament", type: "choice", choices: TEMPERAMENTS, help: "Peaceful, Semi-Aggressive or Aggressive.", synonyms: ["behaviour", "behavior", "aggression"] },
  { key: "care_level", label: "Care level", type: "choice", choices: EASES, help: "Beginner, Intermediate, Advanced or Expert (Easy / Moderate / Difficult are read too).", synonyms: ["care", "difficulty", "ease", "carelevel"] },
  { key: "diet", label: "Diet", type: "text", help: "e.g. Omnivore, flakes and frozen food.", synonyms: ["food", "feeding"] },
  { key: "swim_zone", label: "Swim zone", type: "text", help: "top, mid or bottom.", synonyms: ["zone", "level", "swimming level"] },
  { key: "lifespan_years", label: "Lifespan (years)", type: "text", help: "e.g. 5 or 5-8.", synonyms: ["lifespan", "life span", "age"] },
  { key: "placement", label: "Placement", type: "text", help: "Plants: Foreground, Mid-ground, Background or Floating.", synonyms: ["position", "plant position"] },
  { key: "light", label: "Light", type: "text", help: "Plants: Low, Medium or High.", synonyms: ["lighting", "light needs", "light requirement"] },
  { key: "growth", label: "Growth", type: "text", help: "Plants: Slow, Medium or Fast.", synonyms: ["growth rate", "growthrate"] },
  { key: "co2", label: "CO₂ needed", type: "yesno", help: "Plants: yes or no.", synonyms: ["co2", "co2 required", "needs co2", "co2 needed"] },
  { key: "appearance", label: "Appearance", type: "text", help: "What it looks like.", synonyms: ["description", "looks"] },
  { key: "habitat", label: "Habitat", type: "text", help: "Where it lives in the wild.", synonyms: ["biotope", "environment"] },
  { key: "notes", label: "Notes", type: "text", help: "Your notes; shown under My notes.", synonyms: ["note", "comments", "remarks", "my notes"] },
  { key: "images", label: "Pictures", type: "list", help: "Picture file names inside the ZIP (or picked with the file), separated by ;. The first is the portrait.", synonyms: ["image", "images", "photo", "photos", "picture", "pictures", "image file", "files"] },
];
export type FieldKey = (typeof FIELDS)[number]["key"];

export interface ImageRef {
  file: string;
  role: "portrait" | "more";
  caption?: string | null;
  credit?: string | null;
  licence?: string | null;
}

export type AquadexRecord = Record<string, unknown> & {
  name: string;
  kind: Kind;
  slug?: string;
  source?: string;
};

const rmin = (r: Range) => r?.min ?? null;
const rmax = (r: Range) => r?.max ?? null;

export function kindOf(s: Pick<Specimen, "category">): Kind {
  return s.category === "plant" ? "plant" : s.category === "invertebrate" ? "invertebrate" : "fish";
}

export function specimenToRecord(s: Specimen, own?: MySpecies | null, notes?: string | null): AquadexRecord {
  const plant = s.category === "plant";
  return {
    slug: s.slug,
    source: s.origin === "mine" ? "Added by you" : "Came with AquaTrak",
    name: s.name,
    kind: kindOf(s),
    scientific_name: s.binomial || null,
    other_names: s.otherNames.join("; ") || null,
    family: s.family,
    order: s.order,
    origin: own?.origin ?? null,
    water_type: s.waterTypes.join("; ") || null,
    max_size_cm: s.maxSizeCm,
    min_tank_l: s.minTankL,
    group_min: s.groupMin,
    ph_min: rmin(s.ph), ph_max: rmax(s.ph),
    temp_min_c: rmin(s.tempC), temp_max_c: rmax(s.tempC),
    gh_min: rmin(s.gh), gh_max: rmax(s.gh),
    kh_min: rmin(s.kh), kh_max: rmax(s.kh),
    sg_min: rmin(s.sg), sg_max: rmax(s.sg),
    tds_min: own?.tds_min ?? null, tds_max: own?.tds_max ?? null,
    temperament: plant ? null : s.temperamentLabel,
    care_level: s.easeLabel,
    diet: plant ? null : s.diet,
    swim_zone: own?.swim_zone ?? null,
    lifespan_years: own?.lifespan_years ?? null,
    placement: plant ? s.placement : null,
    light: plant ? s.lighting : null,
    growth: plant ? s.growthRate : null,
    co2: plant && s.co2 != null ? s.co2 : null,
    appearance: s.appearance,
    habitat: s.habitat,
    notes: (own ? own.notes : notes) || null,
  };
}

const CSV_COLS = ["slug", "source", ...FIELDS.map((f) => f.key)];

function csvCell(v: unknown): string {
  if (v == null) return "";
  let s = typeof v === "boolean" ? (v ? "yes" : "no") : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(records: (AquadexRecord & { images?: ImageRef[] | string | null })[]): string {
  const rows = records.map((r) =>
    CSV_COLS.map((k) => csvCell(k === "images" && Array.isArray(r.images) ? r.images.map((i) => i.file).join("; ") : r[k])).join(","));
  return [CSV_COLS.join(","), ...rows].join("\r\n") + "\r\n";
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const src = text.replace(/^﻿/, "");
  const first = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = [",", ";", "\t"].map((c) => [c, first.split(c).length] as const).sort((a, b) => b[1] - a[1])[0]?.[0] ?? ",";
  const table: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x !== "")) table.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== "")) table.push(row);
  const [head = [], ...body] = table;
  const headers = head.map((h) => h.trim());
  return { headers, rows: body.map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()]))) };
}

export type Mapping = Partial<Record<FieldKey, string | null>>;

const norm = (s: string) => s.toLowerCase().replace(/[°()]/g, "").replace(/[\s_\-./]+/g, "");

export function autoMap(headers: string[]): Mapping {
  const byNorm = new Map(headers.map((h) => [norm(h), h]));
  const used = new Set<string>();
  const out: Mapping = {};
  for (const pass of [0, 1]) {
    for (const f of FIELDS) {
      if (out[f.key]) continue;
      const names = pass === 0 ? [f.key, f.label] : [...(f.synonyms ?? [])];
      for (const n of names) {
        const h = byNorm.get(norm(n));
        if (h && !used.has(h)) { out[f.key] = h; used.add(h); break; }
      }
    }
  }
  for (const f of FIELDS) out[f.key] ??= null;
  return out;
}

export interface MapOptions {
  defaultKind: Kind;
  tempUnit: "C" | "F";
}

const KIND_WORDS: Record<string, Kind> = {
  fish: "fish", fishes: "fish", invertebrate: "invertebrate", invertebrates: "invertebrate", invert: "invertebrate",
  shrimp: "invertebrate", snail: "invertebrate", crab: "invertebrate", crayfish: "invertebrate", coral: "invertebrate",
  plant: "plant", plants: "plant", flora: "plant", moss: "plant",
};
const EASE_WORDS: Record<string, (typeof EASES)[number]> = {
  beginner: "Beginner", easy: "Beginner", intermediate: "Intermediate", moderate: "Intermediate", medium: "Intermediate",
  advanced: "Advanced", difficult: "Advanced", hard: "Advanced", expert: "Expert",
};

function toNumber(v: string): number | null | "bad" {
  const s = v.trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : "bad";
}

export function applyMapping(rows: Record<string, string>[], mapping: Mapping, opts: MapOptions): {
  records: (AquadexRecord & { images: string[]; row: number })[];
  problems: { row: number; message: string }[];
} {
  const records: (AquadexRecord & { images: string[]; row: number })[] = [];
  const problems: { row: number; message: string }[] = [];
  rows.forEach((raw, i) => {
    const row = i + 2; // the spreadsheet row (1 is the header)
    const get = (k: string) => {
      const col = mapping[k];
      const v = col ? String(raw[col] ?? "").trim() : "";
      return /^'[=+\-@]/.test(v) ? v.slice(1) : v; // the ' Export puts before a formula-like cell
    };
    const name = get("name");
    if (!name) { problems.push({ row, message: "No common name: left out" }); return; }
    const rec = { name, kind: opts.defaultKind, images: [] as string[], row } as AquadexRecord & { images: string[]; row: number };
    for (const f of FIELDS) {
      if (f.key === "name" || f.key === "images") continue;
      const v = get(f.key);
      if (!v) continue;
      if (f.key === "kind") {
        const k = KIND_WORDS[v.toLowerCase()];
        if (k) rec.kind = k; else problems.push({ row, message: `${name}: kind "${v}" not understood, used ${opts.defaultKind}` });
      } else if (f.type === "number") {
        const n = toNumber(v);
        if (n === "bad") problems.push({ row, message: `${name}: ${f.label} "${v}" is not a number, left blank` });
        else rec[f.key] = n;
      } else if (f.type === "yesno") {
        rec[f.key] = /^(y|yes|true|1|needed|required)$/i.test(v);
      } else if (f.key === "care_level") {
        const e = EASE_WORDS[v.toLowerCase()];
        if (e) rec.care_level = e; else problems.push({ row, message: `${name}: care level "${v}" not understood, left blank` });
      } else if (f.key === "temperament") {
        const t = TEMPERAMENTS.find((x) => x.toLowerCase() === v.toLowerCase().replace(/\s+/g, "-") || x.toLowerCase() === v.toLowerCase());
        if (t) rec.temperament = t; else problems.push({ row, message: `${name}: temperament "${v}" not understood, left blank` });
      } else {
        rec[f.key] = v;
      }
    }
    if (opts.tempUnit === "F") {
      for (const k of ["temp_min_c", "temp_max_c"]) {
        if (typeof rec[k] === "number") rec[k] = Math.round((((rec[k] as number) - 32) * 5) / 9 * 10) / 10;
      }
    }
    for (const [a, b, label] of [["ph_min", "ph_max", "pH"], ["temp_min_c", "temp_max_c", "Temperature"], ["gh_min", "gh_max", "GH"], ["kh_min", "kh_max", "KH"]] as const) {
      if (typeof rec[a] === "number" && typeof rec[b] === "number" && (rec[a] as number) > (rec[b] as number)) {
        problems.push({ row, message: `${name}: ${label} min is above max, swapped` });
        [rec[a], rec[b]] = [rec[b], rec[a]];
      }
    }
    const pics = get("images");
    if (pics) rec.images = pics.split(/[;|\n]+/).map((x) => x.trim()).filter(Boolean);
    records.push(rec);
  });
  return { records, problems };
}

export const IMAGE_EXT = /\.(jpe?g|png|webp)$/i;

export function slugOf(name: string): string {
  return name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const base = (p: string) => p.split("/").pop()!.toLowerCase();
const stem = (p: string) => base(p).replace(IMAGE_EXT, "");

export function picturesFor(rec: { name: string; slug?: string; scientific_name?: unknown; images?: string[] }, files: string[]): string[] {
  const pics = files.filter((f) => IMAGE_EXT.test(f));
  if (rec.images?.length) {
    const out: string[] = [];
    for (const want of rec.images) {
      const w = want.replace(/^\.?\//, "").toLowerCase();
      const hit = pics.find((f) => f.toLowerCase() === w) ?? pics.find((f) => f.toLowerCase().endsWith("/" + w)) ?? pics.find((f) => base(f) === base(w));
      if (hit && !out.includes(hit)) out.push(hit);
    }
    return out;
  }
  const keys = [rec.slug ? slugOf(rec.slug) : null, slugOf(rec.name), typeof rec.scientific_name === "string" ? slugOf(rec.scientific_name) : null].filter(Boolean) as string[];
  const inFolder = pics.filter((f) => keys.some((k) => f.toLowerCase().includes(`images/${k}/`))).sort();
  if (inFolder.length) return inFolder;
  return pics
    .filter((f) => {
      const s = slugOf(stem(f));
      return keys.some((k) => s === k || (s.startsWith(k + "-") && /^\d+$/.test(s.slice(k.length + 1))));
    })
    .sort((a, b) => stem(a).length - stem(b).length || a.localeCompare(b));
}

export type PlanStep =
  | { action: "update"; rec: AquadexRecord; entry: IndexEntry }
  | { action: "add"; rec: AquadexRecord };

export function planImport(records: AquadexRecord[], index: IndexEntry[]): PlanStep[] {
  const byName = new Map(index.map((e) => [e.commonName.toLowerCase(), e]));
  const bySci = new Map(index.filter((e) => e.scientificName).map((e) => [e.scientificName.toLowerCase(), e]));
  const seen = new Map<string, number>();
  const out: PlanStep[] = [];
  for (const rec of records) {
    const key = rec.name.toLowerCase();
    const sci = typeof rec.scientific_name === "string" ? rec.scientific_name.toLowerCase() : "";
    const entry = byName.get(key) ?? (sci ? bySci.get(sci) : undefined);
    const step: PlanStep = entry ? { action: "update", rec, entry } : { action: "add", rec };
    const at = seen.get(entry?.slug ?? key);
    if (at != null) out[at] = step;
    else { seen.set(entry?.slug ?? key, out.length); out.push(step); }
  }
  return out;
}

const num = (v: unknown) => (typeof v === "number" ? v : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function recordToMySpecies(rec: AquadexRecord, prev?: MySpecies | null): MySpeciesInput {
  const pick = <T,>(v: T | null, old: T | null | undefined) => (v ?? old ?? null) as T | null;
  const plant = rec.kind === "plant";
  return {
    id: prev?.id,
    kind: plant ? "plant" : rec.kind === "invertebrate" ? "invert" : "fish",
    name: rec.name,
    scientific_name: pick(str(rec.scientific_name), prev?.scientific_name),
    other_names: pick(str(rec.other_names), prev?.other_names),
    family: pick(str(rec.family), prev?.family),
    origin: pick(str(rec.origin), prev?.origin),
    notes: str(rec.notes) ?? prev?.notes ?? "",
    max_size_cm: pick(num(rec.max_size_cm), prev?.max_size_cm),
    ph_min: pick(num(rec.ph_min), prev?.ph_min), ph_max: pick(num(rec.ph_max), prev?.ph_max),
    gh_min: pick(num(rec.gh_min), prev?.gh_min), gh_max: pick(num(rec.gh_max), prev?.gh_max),
    kh_min: pick(num(rec.kh_min), prev?.kh_min), kh_max: pick(num(rec.kh_max), prev?.kh_max),
    temp_min_c: pick(num(rec.temp_min_c), prev?.temp_min_c), temp_max_c: pick(num(rec.temp_max_c), prev?.temp_max_c),
    tds_min: pick(num(rec.tds_min), prev?.tds_min), tds_max: pick(num(rec.tds_max), prev?.tds_max),
    swim_zone: pick(str(rec.swim_zone), prev?.swim_zone),
    temperament: pick(str(rec.temperament), prev?.temperament),
    care_level: pick(str(rec.care_level), prev?.care_level),
    diet: pick(str(rec.diet), prev?.diet),
    min_tank_l: pick(num(rec.min_tank_l), prev?.min_tank_l),
    group_min: pick(num(rec.group_min), prev?.group_min),
    lifespan_years: pick(str(rec.lifespan_years), prev?.lifespan_years),
    placement: pick(str(rec.placement), prev?.placement),
    light: pick(str(rec.light), prev?.light),
    growth: pick(str(rec.growth), prev?.growth),
    co2_required: typeof rec.co2 === "boolean" ? (rec.co2 ? 1 : 0) : prev?.co2_required ?? null,
    photo_data: prev?.photo_data ?? null,
  };
}

const RANGES = [["ph", "ph_min", "ph_max"], ["tempC", "temp_min_c", "temp_max_c"], ["gh", "gh_min", "gh_max"], ["kh", "kh_min", "kh_max"], ["sg", "sg_min", "sg_max"]] as const;

export function recordToEdits(rec: AquadexRecord, s: Specimen, prev: SpecimenEdits = {}): SpecimenEdits {
  const e: SpecimenEdits = { ...prev };
  const text: [keyof SpecimenEdits & keyof Specimen, string][] = [
    ["binomial", "scientific_name"], ["family", "family"], ["diet", "diet"], ["habitat", "habitat"], ["appearance", "appearance"],
    ["placement", "placement"], ["lighting", "light"], ["growthRate", "growth"],
  ];
  for (const [k, f] of text) {
    const v = str(rec[f]);
    if (v != null && v !== s[k]) (e as Record<string, unknown>)[k] = v;
  }
  if (str(rec.name) && rec.name !== s.name) e.name = rec.name;
  for (const [k, f] of [["maxSizeCm", "max_size_cm"], ["groupMin", "group_min"], ["minTankL", "min_tank_l"]] as const) {
    const v = num(rec[f]);
    if (v != null && v !== s[k]) e[k] = v;
  }
  for (const [k, a, b] of RANGES) {
    const lo = num(rec[a]), hi = num(rec[b]);
    if (lo == null && hi == null) continue;
    const cur = s[k];
    const next = { min: lo ?? cur?.min ?? hi!, max: hi ?? cur?.max ?? lo! };
    if (!cur || cur.min !== next.min || cur.max !== next.max) e[k] = next;
  }
  const t = str(rec.temperament) as Specimen["temperamentLabel"];
  if (t && t !== s.temperamentLabel) e.temperamentLabel = t;
  const ease = str(rec.care_level) as Specimen["easeLabel"];
  if (ease && ease !== s.easeLabel) e.easeLabel = ease;
  const notes = str(rec.notes);
  if (notes) e.notes = notes;
  return e;
}

export function readme(count: number, pictures: number, exportedAt: string): string {
  const cols = FIELDS.map((f) => `  ${f.key.padEnd(16)} ${f.label}. ${f.help}`).join("\n");
  return `AquaTrak Aquadex export
=======================
Exported ${exportedAt}: ${count} species, ${pictures} pictures.

Files
  aquadex.json   every species with every value (format "${FORMAT}", version ${VERSION}). AquaTrak reads this one.
  species.csv    the same species as a spreadsheet: one row each, UTF-8, comma separated, "quoted" when needed.
  images/<slug>/ each species' pictures (WebP, JPEG or PNG). The first one listed is its portrait.
  README.txt     this file.

Units: lengths in cm, temperatures in °C, GH and KH in °dH, volumes in litres, TDS in ppm.
Blank means not known. Lists (other names, water type, pictures) are separated by ; (semicolon).

Columns (species.csv) and keys (aquadex.json)
  slug             the species' address in AquaTrak (information only)
  source           "Came with AquaTrak" or "Added by you" (information only)
${cols}

In aquadex.json each species also has "images": [{ "file": "images/<slug>/1.webp", "role": "portrait" or "more",
"caption", "credit", "licence" }].

Importing (Aquadex > Import)
  Pick this .zip (or aquadex.json, or species.csv with its pictures). Every column is matched to an AquaTrak field
  and you can change any match. Each row is matched to the Aquadex by common name, then scientific name: a
  species already there is updated (blank cells change nothing), a new one is added. Pictures are added under
  More pictures; a species with no photo gets the first one as its portrait.
`;
}
