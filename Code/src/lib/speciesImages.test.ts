import { describe, it, expect } from "vitest";
// @ts-ignore - node:fs is a Node builtin (not in the app lib set; see src/lib/testdb.ts)
import fs from "node:fs";
// @ts-ignore - node:path is a Node builtin
import path from "node:path";
import { imagePath, type SpeciesImageEntry } from "./speciesImages";
import { altFor } from "../components/SpeciesImage";
import manifest from "../data/vendor/speciesImages.json";
import slugMap from "../data/vendor/slugMap.json";

const onDisk = new Set(
  Object.keys(import.meta.glob("../../src-tauri/resources/species-images/*.webp")).map((k) => k.split("/").pop()),
);

const env = ((globalThis as Record<string, unknown>).process as { env?: Record<string, string> } | undefined)?.env ?? {};
const MISSING_SRC =
  env.MISSING_SRC ||
  "/Volumes/Ians_Data-Fast_Disk/Users/Ian_Ext/Local-Project/rework-Aquadex/source/App-Aquatic/missing-image";
const creditsFile = path.join(MISSING_SRC, "credits.json");
const credits: { slug: string }[] | null = fs.existsSync(creditsFile)
  ? JSON.parse(fs.readFileSync(creditsFile, "utf8"))
  : null;

describe("imagePath", () => {
  it("joins a dir and a file with exactly one slash", () => {
    expect(imagePath("/a/b", "x.webp")).toBe("/a/b/x.webp");
    expect(imagePath("species-images", "x.webp")).toBe("species-images/x.webp");
    expect(imagePath("a/b", "c.webp")).toBe("a/b/c.webp");
  });

  it("does not invent a directory separator for empty pieces", () => {
    expect(imagePath("", "x.webp")).toBe("/x.webp");
    expect(imagePath("a/b", "")).toBe("a/b/");
  });
});

describe("speciesImages.json manifest", () => {
  const data = manifest as SpeciesImageEntry[];

  it("is a non-empty non-duplicate array of well-formed entries", () => {
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);

    const slugs = data.map((e: SpeciesImageEntry) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("every entry has the required fields and a real .webp file", () => {
    for (const e of data as SpeciesImageEntry[]) {
      expect(typeof e.slug).toBe("string");
      expect(typeof e.file).toBe("string");
      expect(e.file.endsWith(".webp")).toBe(true);
      expect(typeof e.alt).toBe("string");
      expect(e.alt.length).toBeGreaterThan(0);
      expect(e.source).toMatch(/^(app-aquatic\.com scrape|Wikimedia Commons|Aquariogest atlas)/);
      if (e.thumb !== null && e.thumb !== undefined) {
        expect(e.thumb.endsWith(".webp")).toBe(true);
      }
    }
  });

  it("entries are sorted by slug", () => {
    const slugs = data.map((e: SpeciesImageEntry) => e.slug);
    const sorted = [...slugs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    expect(slugs).toEqual(sorted);
  });

  it("covers the catalogue: >= 700 known slugs incl. Neon Tetra, every file on disk", () => {
    expect(onDisk.size).toBeGreaterThanOrEqual(1400);
    const known = new Set(Object.values(slugMap as Record<string, string>));
    expect(data.length).toBeGreaterThanOrEqual(700);
    expect(data.some((e) => e.slug === (slugMap as Record<string, string>)["Neon Tetra"])).toBe(true);
    for (const e of data) {
      expect(known.has(e.slug), e.slug).toBe(true);
      expect(onDisk.has(e.file), e.file).toBe(true);
      if (e.thumb) expect(onDisk.has(e.thumb), e.thumb).toBe(true);
    }
  });
});

describe("speciesImages.json + missing-image backfill", () => {
  const data = manifest as SpeciesImageEntry[];

  it("every value in slugMap.json has a manifest entry (816)", () => {
    const manifestSlugs = new Set(data.map((e: SpeciesImageEntry) => e.slug));
    const slugMapValues = Object.values(slugMap as Record<string, string>);
    expect(slugMapValues.length).toBe(816);
    expect(data.length).toBe(816);
    for (const s of slugMapValues) {
      expect(manifestSlugs.has(s), s).toBe(true);
    }
  });

  it("only credit-sourced slugs carry a 'Wikimedia Commons' source", () => {
    if (!credits) return;
    const wm = new Set(
      data
        .filter((e: SpeciesImageEntry) => e.source.startsWith("Wikimedia Commons"))
        .map((e) => e.slug),
    );
    const credited = new Set(credits.map((c) => c.slug));
    credited.delete("red-beckford-pencilfish"); // its 240px credit photo was replaced from Aquariogest
    expect(wm).toEqual(credited);
  });

  it("every manifest file and thumb exists in the resource bundle", () => {
    for (const e of data as SpeciesImageEntry[]) {
      expect(onDisk.has(e.file), e.file).toBe(true);
      if (e.thumb !== null && e.thumb !== undefined) {
        expect(onDisk.has(e.thumb), e.thumb).toBe(true);
      }
    }
  });
});

describe("altFor", () => {
  it("returns the manifest alt text for a known slug", () => {
    expect(altFor("adolfos-cory")).toContain("Corydoras adolfoi");
  });

  it("returns an empty string for an unknown slug", () => {
    expect(altFor("no-such-slug")).toBe("");
  });
});
