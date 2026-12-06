import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { planImport, relPath, importPhotos, CAPTION } from "../../../scripts/import-local-photos.mjs";
import specimenSql from "../../../src-tauri/migrations/0023_specimen_extras.sql?raw";
import breedSql from "../../../src-tauri/migrations/0030_breeding_reports.sql?raw";

const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

describe("relPath", () => {
  it("matches the app's image store (image_store.rs image_rel_path)", () => {
    const h = "ab12" + "0".repeat(60);
    expect(relPath(h)).toBe(`images/ab/12/${h}.webp`);
  });
});

describe("planImport", () => {
  const images = [
    { file: "species/a__1.webp", app: [{ slug: "neon-tetra" }] },
    { file: "species/a__2.webp", app: [{ slug: "neon-tetra" }, { slug: "cardinal-tetra" }] },
    { file: "species/b__1.webp", app: [{ slug: "not-in-aquadex" }] },
    { file: "products/c__1.webp", app: [] },
  ];
  const hashes = new Map([["species/a__1.webp", "11" + "a".repeat(62)], ["species/a__2.webp", "22" + "b".repeat(62)], ["species/b__1.webp", "33" + "c".repeat(62)]]);
  it("plans one photo per known species and file, skipping ones already there", () => {
    const known = new Set(["neon-tetra", "cardinal-tetra"]);
    const existing = new Set([`neon-tetra|${relPath(hashes.get("species/a__1.webp")!)}`]);
    expect(planImport(images, hashes, known, existing)).toEqual([
      { slug: "neon-tetra", file: "species/a__2.webp", photo_path: relPath(hashes.get("species/a__2.webp")!) },
      { slug: "cardinal-tetra", file: "species/a__2.webp", photo_path: relPath(hashes.get("species/a__2.webp")!) },
    ]);
  });
});

describe("importPhotos", () => {
  it("copies the files content-addressed into app data and adds the rows, once", () => {
    const dir = mkdtempSync(join(tmpdir(), "aq-local-photos-"));
    const src = join(dir, "cu"); const appData = join(dir, "appdata");
    mkdirSync(join(src, "images/species"), { recursive: true }); mkdirSync(appData, { recursive: true });
    const bytes = new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4]);
    writeFileSync(join(src, "images/species/a__1.webp"), bytes);
    const db = new DatabaseSync(join(appData, "app_aquatic.db"));
    db.exec(specimenSql);
    db.exec(breedSql.match(/ALTER TABLE specimen_photos ADD COLUMN sex[^;]*;/)?.[0] ?? "ALTER TABLE specimen_photos ADD COLUMN sex TEXT;");
    const images = [{ file: "species/a__1.webp", app: [{ slug: "neon-tetra" }] }];

    const first = importPhotos({ db, appData, srcImages: join(src, "images"), images, known: new Set(["neon-tetra"]), now: "2026-12-04T00:00:00Z" });
    expect(first).toEqual({ added: 1, skipped: 0 });
    const path = relPath(sha(bytes));
    expect(existsSync(join(appData, path))).toBe(true);
    expect(new Uint8Array(readFileSync(join(appData, path)))).toEqual(bytes);
    const rows = db.prepare("SELECT slug, photo_path, caption, created_at FROM specimen_photos").all();
    expect(rows).toEqual([{ slug: "neon-tetra", photo_path: path, caption: CAPTION, created_at: "2026-12-04T00:00:00Z" }]);

    expect(importPhotos({ db, appData, srcImages: join(src, "images"), images, known: new Set(["neon-tetra"]), now: "2026-12-05T00:00:00Z" })).toEqual({ added: 0, skipped: 1 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM specimen_photos").get()).toEqual({ n: 1 });
    db.close();
  });
});
