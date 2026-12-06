import { describe, it, expect } from "vitest";
import {
  FIELDS, autoMap, applyMapping, parseCsv, toCsv, picturesFor, planImport, specimenToRecord, recordToEdits,
  recordToMySpecies, readme, slugOf, type AquadexRecord,
} from "./transfer";
import type { Specimen } from "./specimen";
import type { IndexEntry } from "./catalog";
import type { MySpecies } from "../repos/mySpecies";
import io from "./transferIO.ts?raw";

const NEON = {
  slug: "neon-tetra", category: "fish", origin: "catalogue", name: "Neon Tetra", binomial: "Paracheirodon innesi",
  family: "Characidae", order: null, waterTypes: ["freshwater"], maxSizeCm: 4, groupMin: 6, minTankL: 60, diet: "Omnivore",
  temperamentLabel: "Peaceful", easeLabel: "Beginner", careStars: 1, temperamentStars: 1, placement: null, co2: null,
  lighting: null, growthRate: null, personality: [], careTips: [], ph: { min: 6, max: 7 }, tempC: { min: 20, max: 26 },
  gh: { min: 1, max: 10 }, kh: null, sg: null, habitat: "Blackwater streams", appearance: null, otherNames: ["Neon"], texts: [],
} as Specimen;
const entry = (commonName: string, scientificName: string, origin: IndexEntry["origin"] = "catalogue") =>
  ({ slug: slugOf(commonName), commonName, scientificName, origin, category: "fish" }) as IndexEntry;

describe("the file format", () => {
  it("every field has a key, label and help; keys are unique; name is required", () => {
    const keys = FIELDS.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const f of FIELDS) expect(f.label && f.help, f.key).toBeTruthy();
    expect(FIELDS.find((f) => f.key === "name")?.required).toBe(true);
  });

  it("a species becomes a record with every value, in the documented units", () => {
    const r = specimenToRecord(NEON, null, "Mine");
    expect(r).toMatchObject({
      slug: "neon-tetra", source: "Came with AquaTrak", name: "Neon Tetra", kind: "fish", scientific_name: "Paracheirodon innesi",
      other_names: "Neon", water_type: "freshwater", max_size_cm: 4, ph_min: 6, ph_max: 7, temp_min_c: 20, temp_max_c: 26,
      gh_min: 1, gh_max: 10, kh_min: null, temperament: "Peaceful", care_level: "Beginner", diet: "Omnivore", notes: "Mine",
    });
    for (const f of FIELDS) if (f.key !== "images") expect(f.key in r, f.key).toBe(true);
  });

  it("a species the user added is exported the same way, marked only in `source`", () => {
    const own = { origin: "Peru", tds_min: 100, tds_max: 200, swim_zone: "mid", lifespan_years: "5", notes: "n" } as MySpecies;
    const r = specimenToRecord({ ...NEON, origin: "mine" }, own);
    expect(r).toMatchObject({ source: "Added by you", origin: "Peru", tds_min: 100, swim_zone: "mid", notes: "n" });
  });

  it("CSV round-trips quotes, commas, new lines and accents; pictures are a ; list", () => {
    const rec = { ...specimenToRecord(NEON), name: 'Neon "Blue", Tetra', notes: "line 1\nline 2 é", images: [{ file: "images/neon-tetra/1.webp", role: "portrait" }, { file: "images/neon-tetra/2.jpg", role: "more" }] };
    const { headers, rows } = parseCsv(toCsv([rec as never]));
    expect(headers).toContain("ph_min");
    expect(rows[0]!.name).toBe('Neon "Blue", Tetra');
    expect(rows[0]!.notes).toBe("line 1\nline 2 é");
    expect(rows[0]!.images).toBe("images/neon-tetra/1.webp; images/neon-tetra/2.jpg");
    expect(rows[0]!.ph_max).toBe("7");
  });

  it("reads semicolon and tab separated files and drops a BOM", () => {
    expect(parseCsv("﻿Name;pH min\nNeon;6,5\n").rows).toEqual([{ Name: "Neon", "pH min": "6,5" }]);
    expect(parseCsv("Name\tKind\nNeon\tfish\n").rows[0]!.Kind).toBe("fish");
  });

  it("the README names every file and every column", () => {
    const t = readme(3, 5, "2026-11-13T10:00:00Z");
    for (const s of ["aquadex.json", "species.csv", "images/<slug>/", "°C", "°dH", ...FIELDS.map((f) => f.key)]) expect(t).toContain(s);
  });
});

describe("safety (24-issues-05 review)", () => {
  it("a text cell that looks like a formula is kept as text in the CSV, and comes back unchanged on import", () => {
    const rec = { ...specimenToRecord(NEON), name: "=HYPERLINK(\"x\")", diet: "+cmd", notes: "-bullet", family: "@x", max_size_cm: -1 };
    const { rows } = parseCsv(toCsv([rec as never]));
    expect(rows[0]!.name).toBe("'=HYPERLINK(\"x\")");
    expect(rows[0]!.diet).toBe("'+cmd");
    expect(rows[0]!.max_size_cm).toBe("-1"); // numbers are not text: left alone
    const back = applyMapping(rows, autoMap(Object.keys(rows[0]!)), { defaultKind: "fish", tempUnit: "C" }).records[0];
    expect(back).toMatchObject({ name: "=HYPERLINK(\"x\")", diet: "+cmd", notes: "-bullet", family: "@x" });
  });

  it("picture matching never builds a pattern from file data", () => {
    const files = ["pics/a.b-2.jpg", "pics/x-y-3.png", "pics/aaaa.jpg"];
    expect(picturesFor({ name: "nothing", slug: "(a+)+$" }, files)).toEqual([]); // a regex-like slug is just text
    expect(picturesFor({ name: "X Y" }, files)).toEqual(["pics/x-y-3.png"]);
  });
});

describe("matching columns", () => {
  it("matches our own keys, labels and the usual other names", () => {
    const m = autoMap(["Common Name", "Latin", "Min pH", "pH max", "Temp Min", "temp_max_c", "Difficulty", "Photos", "Needs CO2", "Zzz"]);
    expect(m).toMatchObject({ name: "Common Name", scientific_name: "Latin", ph_min: "Min pH", ph_max: "pH max", temp_min_c: "Temp Min",
      temp_max_c: "temp_max_c", care_level: "Difficulty", images: "Photos", co2: "Needs CO2" });
    expect(Object.values(m)).not.toContain("Zzz");
    expect(m.family).toBeNull();
  });

  it("a column is used once", () => {
    const m = autoMap(["name", "species"]);
    expect(m.name).toBe("name");
    expect(Object.values(m).filter((v) => v === "name")).toHaveLength(1);
  });

  it("turns rows into records: kinds, numbers (decimal comma), care words, yes/no, °F, swapped ranges, problems", () => {
    const rows = [
      { N: "Cherry Shrimp", K: "shrimp", P1: "6,5", P2: "8", T1: "68", T2: "82", C: "easy", CO: "", Pic: "a.jpg; b.png" },
      { N: "Java Fern", K: "plant", P1: "7", P2: "6", T1: "", T2: "", C: "whatever", CO: "yes", Pic: "" },
      { N: "", K: "fish", P1: "", P2: "", T1: "", T2: "", C: "", CO: "", Pic: "" },
      { N: "Odd", K: "dragon", P1: "abc", P2: "", T1: "", T2: "", C: "", CO: "", Pic: "" },
    ];
    const map = { name: "N", kind: "K", ph_min: "P1", ph_max: "P2", temp_min_c: "T1", temp_max_c: "T2", care_level: "C", co2: "CO", images: "Pic" };
    const { records, problems } = applyMapping(rows, map, { defaultKind: "fish", tempUnit: "F" });
    expect(records).toHaveLength(3);
    expect(records[0]).toMatchObject({ name: "Cherry Shrimp", kind: "invertebrate", ph_min: 6.5, ph_max: 8, temp_min_c: 20, temp_max_c: 27.8, care_level: "Beginner", images: ["a.jpg", "b.png"] });
    expect(records[1]).toMatchObject({ kind: "plant", ph_min: 6, ph_max: 7, co2: true });
    expect(records[2]).toMatchObject({ name: "Odd", kind: "fish" });
    const msgs = problems.map((p) => `${p.row} ${p.message}`).join("\n");
    expect(msgs).toContain("4 No common name");
    expect(msgs).toContain('kind "dragon" not understood');
    expect(msgs).toContain('pH min "abc" is not a number');
    expect(msgs).toContain("pH min is above max, swapped");
    expect(msgs).toContain('care level "whatever" not understood');
  });
});

describe("pictures", () => {
  const files = ["images/neon-tetra/2.webp", "images/neon-tetra/1.webp", "pics/Cherry Shrimp.jpg", "pics/cherry-shrimp-2.png", "pics/other.jpg", "notes.txt"];
  it("named files first, in the order given", () => {
    expect(picturesFor({ name: "X", images: ["other.jpg", "images/neon-tetra/1.webp", "missing.jpg"] }, files)).toEqual(["pics/other.jpg", "images/neon-tetra/1.webp"]);
  });
  it("else the species' images/<slug>/ folder, in order", () => {
    expect(picturesFor({ name: "Neon Tetra" }, files)).toEqual(["images/neon-tetra/1.webp", "images/neon-tetra/2.webp"]);
  });
  it("else files named after the species, the plain name first", () => {
    expect(picturesFor({ name: "Cherry Shrimp" }, files)).toEqual(["pics/Cherry Shrimp.jpg", "pics/cherry-shrimp-2.png"]);
    expect(picturesFor({ name: "Nobody" }, files)).toEqual([]);
  });
});

describe("the import plan", () => {
  const index = [entry("Neon Tetra", "Paracheirodon innesi"), entry("My Fish", "Mea piscis", "mine"), entry("Java Fern", "Microsorum pteropus", "plants")];
  const rec = (name: string, sci = "") => ({ name, kind: "fish", scientific_name: sci || null }) as AquadexRecord;

  it("updates a species already there (by common or scientific name, any capitals), adds the rest; one origin for all", () => {
    const plan = planImport([rec("neon tetra"), rec("Cardinal", "MICROSORUM PTEROPUS"), rec("my fish"), rec("Brand New")], index);
    expect(plan.map((p) => `${p.action}:${p.action === "update" ? p.entry.slug : p.rec.name}`)).toEqual([
      "update:neon-tetra", "update:java-fern", "update:my-fish", "add:Brand New",
    ]);
  });

  it("a name twice in the file: the later row wins", () => {
    const plan = planImport([{ ...rec("New One"), diet: "a" }, { ...rec("new one"), diet: "b" }], index);
    expect(plan).toHaveLength(1);
    expect(plan[0]!.rec.diet).toBe("b");
  });

  it("an update to a species that came with the app keeps only real changes, over earlier edits", () => {
    const e = recordToEdits({ name: "Neon Tetra", kind: "fish", ph_min: 6, ph_max: 7.5, diet: "Omnivore", family: "", notes: "From file", care_level: "Intermediate" } as AquadexRecord, NEON, { habitat: "Mine" });
    expect(e).toEqual({ habitat: "Mine", ph: { min: 6, max: 7.5 }, easeLabel: "Intermediate", notes: "From file" });
  });

  it("an update to a species the user added keeps its values where the file is blank", () => {
    const prev = { id: 4, kind: "fish", name: "My Fish", diet: "Flakes", ph_min: 6, ph_max: 7, notes: "old", photo_data: "data:x" } as MySpecies;
    const out = recordToMySpecies({ name: "My Fish", kind: "fish", ph_max: 7.4, diet: null } as AquadexRecord, prev);
    expect(out).toMatchObject({ id: 4, kind: "fish", diet: "Flakes", ph_min: 6, ph_max: 7.4, notes: "old", photo_data: "data:x" });
    expect(recordToMySpecies({ name: "Moss", kind: "invertebrate" } as AquadexRecord).kind).toBe("invert");
  });
});

describe("saving", () => {
  it("leaves out pictures the package marks as built in, and never stores the same picture twice", () => {
    expect(io).toContain("if (src.builtin.has(f)) continue;");
    expect(io).toContain("SELECT id FROM specimen_photos WHERE slug = $1 AND photo_path = $2 ORDER BY id");
  });
  it("reads the package, a lone json, a csv, any zip with one of them, and the older My species file", () => {
    for (const s of ['n.split("/").pop() === "aquadex.json"', 'kind: "package"', 'kind: "my_species"', 'kind: "csv"', "pictures.set(f.name, bytes)"]) expect(io).toContain(s);
  });
});
