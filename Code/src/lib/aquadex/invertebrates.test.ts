import { describe, it, expect } from "vitest";
// @ts-ignore - node:fs is a Node builtin (not in the app lib set; see src/lib/testdb.ts)
import { existsSync } from "node:fs";
import invertebrates from "../../data/aquadex/invertebrates.json";
import invertebrateImages from "../../data/aquadex/invertebrateImages.json";
import fishJson from "../../data/vendor/fish.json";
import { buildKeys, duplicateReason } from "../../../scripts/import-aquadex-inverts.mjs";

interface InvertRec {
  slug: string;
  commonName: string;
  scientificName: string;
  synonyms: string[];
}
interface InvertImage {
  slug: string;
  file: string;
  thumb: string | null;
  alt: string;
  source: string;
}

const inverts = invertebrates as unknown as InvertRec[];
const images = invertebrateImages as unknown as InvertImage[];
const fish = fishJson as Array<{ slug?: string }>;

describe("Aquadex invertebrate import", () => {
  it("imports between 100 and 135 invertebrates", () => {
    expect(inverts.length).toBeGreaterThanOrEqual(100);
    expect(inverts.length).toBeLessThanOrEqual(135);
  });

  it("gives every invertebrate a unique slug", () => {
    const slugs = inverts.map((r) => r.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("never reuses a slug already owned by fish.json", () => {
    const fishSlugs = new Set(fish.map((r) => r.slug).filter((s): s is string => !!s));
    for (const r of inverts) {
      expect(fishSlugs.has(r.slug), r.slug).toBe(false);
    }
  });

  it("has no invertebrate that de-dup already classifies as a fish", () => {
    const keys = buildKeys(fish);
    for (const r of inverts) {
      const why = duplicateReason(
        { commonName: r.commonName, scientificName: r.scientificName, synonyms: r.synonyms },
        keys,
      );
      expect(why, `${r.slug} — ${why}`).toBeNull();
    }
  });

  it("gives every invertebrate an AquaDex photos entry", () => {
    const bySlug = new Map(images.map((e) => [e.slug, e]));
    for (const r of inverts) {
      const img = bySlug.get(r.slug);
      expect(img, `no image entry for ${r.slug}`).toBeDefined();
      expect(img!.source.startsWith("AquaDex"), `${r.slug} — ${img!.source}`).toBe(true);
    }
  });

  it("has the .webp on disk for every invertebrate image entry", () => {
    for (const e of images) {
      expect(existsSync("src-tauri/resources/species-images/" + e.file), e.file).toBe(true);
    }
  });
});
