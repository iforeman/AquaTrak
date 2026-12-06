import { aquadexIndex, aquadexInverts, plantSlug, type IndexEntry } from "./catalog";
import { fishCatalog, plantCatalog } from "../catalog";
import { toSpecimen, type Specimen } from "./specimen";
import { applyEdits, type SpecimenEdits } from "./specimenEdits";
import { getDb } from "../db";
import { mySpeciesRepo, type MySpecies } from "../repos/mySpecies";
import { parseEdits, specimenExtrasRepo } from "../repos/specimenExtras";
import { speciesImageSrc } from "../speciesImages";
import { plantImageSrc, plantEntry } from "../plantImages";
import { photoSrc } from "../tankPhotos";
import { sourceFor } from "../../components/SpeciesImage";
import { zip, unzip, isZip, type ZipEntry } from "../zip";
import { localIsoDate } from "../money";
import {
  FORMAT, VERSION, UNITS, FIELDS, IMAGE_EXT, readme, specimenToRecord, toCsv, parseCsv, planImport, picturesFor,
  recordToEdits, recordToMySpecies, slugOf, type AquadexRecord, type ImageRef, type PlanStep,
} from "./transfer";

const slugify = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
type Progress = (done: number, total: number, what: string) => void;

export async function loadSpecimens(only?: Set<string>): Promise<{ entry: IndexEntry; base: Specimen; specimen: Specimen; edits: SpecimenEdits; own: MySpecies | null }[]> {
  const [index, fish, plants, own, editRows] = await Promise.all([
    aquadexIndex(), fishCatalog(), plantCatalog(), mySpeciesRepo.list(),
    getDb().then((db) => db.select<{ slug: string; fields_json: string }[]>("SELECT slug, fields_json FROM specimen_edits", [])),
  ]);
  const fishBy = new Map(fish.map((f) => [f.slug || slugify(f.name), f]));
  const plantBy = new Map(plants.map((p) => [plantSlug(p.name), p]));
  const invertBy = new Map(aquadexInverts().map((r) => [r.slug, r]));
  const ownBy = new Map(own.map((r) => [r.name.toLowerCase(), r]));
  const editsBy = new Map(editRows.map((r) => [r.slug, parseEdits(r.fields_json)]));
  const out = [];
  for (const entry of index) {
    if (only && !only.has(entry.slug)) continue;
    const src = entry.category === "plant" ? { plant: plantBy.get(entry.slug) ?? plants.find((p) => slugify(p.name) === entry.slug) }
      : entry.origin === "aquadex" ? { invert: invertBy.get(entry.slug) }
      : { fish: fishBy.get(entry.slug) };
    if (!src.plant && !src.invert && !src.fish) continue;
    const base = toSpecimen(entry, src);
    const ownRow = entry.origin === "mine" ? ownBy.get(entry.commonName.toLowerCase()) ?? null : null;
    const edits = ownRow ? {} : editsBy.get(entry.slug) ?? {};
    out.push({ entry, base, specimen: applyEdits(base, edits), edits, own: ownRow });
  }
  return out;
}

async function bytesOf(url: string): Promise<{ data: Uint8Array; ext: string } | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const blob = await r.blob();
    const type = blob.type || (url.match(IMAGE_EXT)?.[1] ?? "");
    const ext = /png/i.test(type) ? "png" : /jpe?g/i.test(type) ? "jpg" : "webp";
    return { data: new Uint8Array(await blob.arrayBuffer()), ext };
  } catch {
    return null;
  }
}

export async function exportPackage(slugs: Set<string> | null, withPictures: boolean, onProgress?: Progress): Promise<{ bytes: Uint8Array; species: number; pictures: number; missed: number }> {
  const list = await loadSpecimens(slugs ?? undefined);
  const photoRows = withPictures
    ? await getDb().then((db) => db.select<{ slug: string; photo_path: string; caption: string | null }[]>("SELECT slug, photo_path, caption FROM specimen_photos ORDER BY id", []))
    : [];
  const files: ZipEntry[] = [];
  const records: (AquadexRecord & { images: ImageRef[] })[] = [];
  let pictures = 0, missed = 0;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!item) continue;
    const { specimen: s, own, edits } = item;
    onProgress?.(i + 1, list.length, s.name);
    const rec = { ...specimenToRecord(s, own, edits.notes), images: [] as ImageRef[] };
    if (withPictures) {
      const sources: { url: string; credit?: string | null; caption?: string | null; builtin?: boolean }[] = [];
      const built = s.category === "plant" ? await plantImageSrc(s.name).catch(() => null) : await speciesImageSrc(s.slug, "full").catch(() => null);
      if (built) sources.push({ url: built, credit: s.category === "plant" ? plantEntry(s.name)?.source : sourceFor(s.slug), builtin: true });
      if (own?.photo_data) sources.push({ url: own.photo_data, credit: "Added by you" });
      for (const p of photoRows.filter((r) => r.slug === s.slug)) sources.push({ url: await photoSrc(p.photo_path), caption: p.caption, credit: "Added by you" });
      for (const src of sources) {
        const got = await bytesOf(src.url);
        if (!got) { missed++; continue; }
        const file = `images/${s.slug}/${rec.images.length + 1}.${got.ext}`;
        files.push({ name: file, data: got.data });
        rec.images.push({ file, role: rec.images.length ? "more" : "portrait", caption: src.caption ?? null, credit: src.credit ?? null, licence: src.builtin ? "see credit" : null, ...(src.builtin ? { builtin: true } : {}) } as ImageRef);
        pictures++;
      }
    }
    records.push(rec);
  }
  const exportedAt = new Date().toISOString();
  const enc = new TextEncoder();
  const json = { format: FORMAT, version: VERSION, app: "AquaTrak", exported_at: exportedAt, units: UNITS, count: records.length,
    fields: FIELDS.map(({ key, label, type, help, choices }) => ({ key, label, type, help, ...(choices ? { choices } : {}) })), species: records };
  const bytes = await zip([
    { name: "README.txt", data: enc.encode(readme(records.length, pictures, exportedAt)), compress: true },
    { name: "aquadex.json", data: enc.encode(JSON.stringify(json, null, 2)), compress: true },
    { name: "species.csv", data: enc.encode("﻿" + toCsv(records)), compress: true },
    ...files,
  ]);
  return { bytes, species: records.length, pictures, missed };
}

export function exportFileName(): string {
  return `aquatrak-aquadex-${localIsoDate()}.zip`;
}

export interface ImportSource {
  kind: "package" | "json" | "csv" | "my_species";
  headers: string[];
  rows: Record<string, string>[];
  pictures: Map<string, Uint8Array>;
  builtin: Set<string>;
  name: string;
}

const flat = (v: unknown): string => (v == null ? "" : Array.isArray(v) ? v.map((x) => (typeof x === "object" && x ? (x as { file?: string }).file ?? "" : String(x))).filter(Boolean).join("; ") : typeof v === "boolean" ? (v ? "yes" : "no") : String(v));

function fromJson(text: string, pictures: Map<string, Uint8Array>, name: string): ImportSource {
  const j = JSON.parse(text);
  const builtin = new Set<string>();
  if (j?.format === FORMAT && Array.isArray(j.species)) {
    const rows = j.species.map((r: Record<string, unknown>) => {
      for (const im of (r.images as (ImageRef & { builtin?: boolean })[] | undefined) ?? []) if (im?.builtin) builtin.add(im.file);
      return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, flat(v)]));
    });
    return { kind: "package", headers: ["slug", "source", ...FIELDS.map((f) => f.key)], rows, pictures, builtin, name };
  }
  if (String(j?.app ?? "").startsWith("AquaTrak") && j?.kind === "my_species" && Array.isArray(j.species)) {
    const rows = (j.species as MySpecies[]).map((r) => {
      const row: Record<string, string> = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, flat(v)]));
      row.kind = r.kind === "invert" ? "invertebrate" : r.kind;
      row.co2 = r.co2_required == null ? "" : r.co2_required ? "yes" : "no";
      if (r.photo_data?.startsWith("data:")) {
        const file = `my-species/${slugOf(r.name)}.jpg`;
        pictures.set(file, Uint8Array.from(atob(r.photo_data.split(",")[1] ?? ""), (c) => c.charCodeAt(0)));
        row.images = file;
      }
      delete row.photo_data;
      return row;
    });
    const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    return { kind: "my_species", headers, rows, pictures, builtin, name };
  }
  const list: Record<string, unknown>[] = Array.isArray(j) ? j : Array.isArray(j?.species) ? j.species : [];
  if (!list.length) throw new Error("This JSON file has no list of species in it");
  const rows = list.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, flat(v)])));
  return { kind: "json", headers: [...new Set(rows.flatMap((r) => Object.keys(r)))], rows, pictures, builtin, name };
}

export async function readImport(picked: File[]): Promise<ImportSource> {
  const pictures = new Map<string, Uint8Array>();
  let main: { name: string; text: string; type: "json" | "csv" } | null = null;
  const dec = new TextDecoder();
  for (const f of picked) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (isZip(bytes)) {
      const files = await unzip(bytes);
      const names = [...files.keys()];
      const pick = names.find((n) => n.split("/").pop() === "aquadex.json") ?? names.find((n) => n.toLowerCase().endsWith(".json")) ?? names.find((n) => n.toLowerCase().endsWith(".csv"));
      for (const n of names) if (IMAGE_EXT.test(n)) pictures.set(n, files.get(n)!);
      if (pick && !main) main = { name: `${f.name} › ${pick}`, text: dec.decode(files.get(pick)!), type: pick.toLowerCase().endsWith(".csv") ? "csv" : "json" };
    } else if (IMAGE_EXT.test(f.name)) {
      pictures.set(f.name, bytes);
    } else if (!main && /\.json$/i.test(f.name)) {
      main = { name: f.name, text: dec.decode(bytes), type: "json" };
    } else if (!main && /\.(csv|txt|tsv)$/i.test(f.name)) {
      main = { name: f.name, text: dec.decode(bytes), type: "csv" };
    }
  }
  if (!main) throw new Error("Pick an Aquadex .zip, a .json or a .csv file (pictures can be picked with it)");
  if (main.type === "json") return fromJson(main.text, pictures, main.name);
  const { headers, rows } = parseCsv(main.text);
  if (!headers.length || !rows.length) throw new Error("This CSV file has no rows");
  return { kind: "csv", headers, rows, pictures, builtin: new Set(), name: main.name };
}

export { planImport };

export interface ImportResult {
  added: number;
  updated: number;
  pictures: number;
  failed: string[];
}

const mime = (path: string) => (/\.png$/i.test(path) ? "image/png" : /\.webp$/i.test(path) ? "image/webp" : "image/jpeg");

async function addPictures(slug: string, files: string[], src: ImportSource): Promise<number> {
  let n = 0;
  const db = await getDb();
  for (const f of files) {
    if (src.builtin.has(f)) continue;
    const data = src.pictures.get(f);
    if (!data) continue;
    const path = await specimenExtrasRepo.addPhoto(slug, new File([data as BlobPart], f.split("/").pop()!, { type: mime(f) }));
    const rows = await db.select<{ id: number }[]>("SELECT id FROM specimen_photos WHERE slug = $1 AND photo_path = $2 ORDER BY id", [slug, path]);
    if (rows.length > 1) await specimenExtrasRepo.removePhoto(rows[rows.length - 1]!.id); // in range: rows.length > 1 here
    else n++;
  }
  return n;
}

export async function runImport(steps: PlanStep[], src: ImportSource, onProgress?: Progress): Promise<ImportResult> {
  const result: ImportResult = { added: 0, updated: 0, pictures: 0, failed: [] };
  const own = new Map((await mySpeciesRepo.list()).map((r) => [r.name.toLowerCase(), r]));
  const bases = new Map((await loadSpecimens(new Set(steps.flatMap((s) => (s.action === "update" ? [s.entry.slug] : []))))).map((x) => [x.entry.slug, x]));
  const files = [...src.pictures.keys()];
  const later: { name: string; rec: AquadexRecord & { images?: string[] } }[] = [];
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (!step) continue;
    const rec = step.rec as AquadexRecord & { images?: string[] };
    onProgress?.(i + 1, steps.length, rec.name);
    try {
      if (step.action === "update" && step.entry.origin !== "mine") {
        const b = bases.get(step.entry.slug);
        if (!b) throw new Error("not found");
        await specimenExtrasRepo.saveEdits(step.entry.slug, recordToEdits(rec, b.base, b.edits));
        result.updated++;
        result.pictures += await addPictures(step.entry.slug, picturesFor({ ...rec, slug: step.entry.slug }, files), src);
      } else {
        const prev = step.action === "update" ? own.get(step.entry.commonName.toLowerCase()) ?? null : null;
        await mySpeciesRepo.save(recordToMySpecies(rec, prev));
        if (prev) result.updated++; else result.added++;
        later.push({ name: rec.name, rec });
      }
    } catch (e) {
      result.failed.push(`${rec.name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (later.length) {
    const index = await aquadexIndex();
    for (const { name, rec } of later) {
      const entry = index.find((e) => e.commonName.toLowerCase() === name.toLowerCase());
      if (entry) result.pictures += await addPictures(entry.slug, picturesFor({ ...rec, slug: rec.slug ?? entry.slug }, files), src);
    }
  }
  return result;
}

export type { AquadexRecord };
