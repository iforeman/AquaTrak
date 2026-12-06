import { describe, it, expect } from "vitest";
import {
  parseCsv,
  fishCatalog,
  plantCatalog,
  tankCatalog,
  setupCatalog,
  speciesPage,
  type FishSpecies,
  type Plant,
  type SpeciesPage,
} from "./catalog";

describe("parseCsv", () => {
  it("keeps commas inside quoted fields as one field", () => {
    const rows = parseCsv('a,b,c\n1,"x, y",3\n');
    expect(rows[1]).toEqual(["1", "x, y", "3"]);
  });
});

const NUMERIC_FISH_FIELDS = [
  "maxSizeCm",
  "bioPoints",
  "phMin",
  "phMax",
  "tempMinC",
  "tempMaxC",
  "tempMin",
  "tempMax",
  "minGroupSize",
  "maxGroupSize",
  "tankMinL",
  "compatibilityScore",
  "bioloadFactor",
] as const;

describe("fishCatalog (vendor-merged)", () => {
  it("returns 816 non-joke species, each with a slug, no NaN numerics", async () => {
    const fish: FishSpecies[] = await fishCatalog();
    expect(fish).toHaveLength(816);
    for (const f of fish) {
      expect(typeof f.slug).toBe("string");
      expect(f.slug!.length).toBeGreaterThan(0);
      expect(f.isJoke).not.toBe(true);
      for (const k of NUMERIC_FISH_FIELDS) {
        const v = (f as unknown as Record<string, unknown>)[k];
        if (typeof v === "number") expect(Number.isNaN(v)).toBe(false);
      }
    }
  });

  it("records the provenance source on every fish", async () => {
    const fish: FishSpecies[] = await fishCatalog();
    expect(fish.every((f) => f.source === "app-aquatic.com scrape")).toBe(true);
  });
});

describe("plantCatalog / tankCatalog / setupCatalog", () => {
  it("returns 173 plants, 141 tanks, 14 setups", async () => {
    const plants: Plant[] = await plantCatalog();
    expect(plants).toHaveLength(173);
    expect(tankCatalog()).toHaveLength(141);
    expect(setupCatalog()).toHaveLength(14);
  });
});

describe("speciesPage", () => {
  it("resolves a real slug (neon-tetra) to sections + faq", async () => {
    const page: SpeciesPage | undefined = await speciesPage("neon-tetra");
    expect(page).toBeDefined();
    expect(page!.sections.length).toBeGreaterThan(0);
    expect(page!.faq.length).toBeGreaterThan(0);
  });

  it("returns undefined for a slot-less slug (golden-topminnow)", async () => {
    expect(await speciesPage("golden-topminnow")).toBeUndefined();
  });
});
