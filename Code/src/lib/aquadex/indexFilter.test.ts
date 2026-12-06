import { describe, it, expect, beforeAll } from "vitest";
import {
  filterSpecies,
  normalizeCare,
  normalizeTemp,
  groupKey,
  passesGroupFilter,
  BATCH,
  type SpeciesFilter,
  GROUPS,
  NO_FACETS,
  PH_LIMITS,
  TEMP_LIMITS,
  facetValues,
  activeFacetCount,
  matchesFacets,
  filterIndex,
  facetCounts,
  fitsWater,
  type Facets,
} from "./indexFilter";
import { fishCatalog, type FishSpecies } from "../catalog";
import type { IndexEntry } from "./catalog";

let fish: FishSpecies[] = [];

beforeAll(async () => {
  fish = await fishCatalog();
});

describe("filterSpecies", () => {
  it("exposes BATCH = 72 (the vendor appendBatch size)", () => {
    expect(BATCH).toBe(72);
  });

  it("an empty filter returns the full catalogue (816 non-joke)", () => {
    expect(filterSpecies(fish, {})).toHaveLength(816);
  });

  it("'All' sentinels on every dimension are no-ops", () => {
    const res = filterSpecies(fish, {
      care: "All",
      temperament: "All",
      group: "All",
    });
    expect(res).toHaveLength(816);
  });

  it("'neon' text search finds Neon Tetra and other neon species", () => {
    const res = filterSpecies(fish, { q: "neon" });
    expect(res.some((f) => f.name === "Neon Tetra")).toBe(true);
    expect(res.length).toBeGreaterThan(1);
  });

  it("text search matches scientific name and localized names", () => {
    expect(
      filterSpecies(fish, { q: "paracheirodon innesi" }).some((f) => f.name === "Neon Tetra"),
    ).toBe(true);
    expect(
      filterSpecies(fish, { q: "neonsalmler" }).some((f) => f.name === "Neon Tetra"),
    ).toBe(true);
  });

  it("care: 'Easy' returns only normalized-Easy species", () => {
    const res = filterSpecies(fish, { care: "Easy" });
    expect(res.length).toBe(301);
    expect(res.length).toBeGreaterThan(0);
    for (const f of res) {
      expect(normalizeCare(f.careLevel)).toBe("Easy");
    }
  });

  it("temperament: 'Aggressive' returns only normalized-Aggressive species", () => {
    const res = filterSpecies(fish, { temperament: "Aggressive" });
    expect(res.length).toBeGreaterThanOrEqual(100);
    for (const f of res) {
      expect(normalizeTemp(f.temperament)).toBe("Aggressive");
    }
  });

  it("temperament: 'Peaceful' excludes fin-nippers (which normalize to Semi-aggressive)", () => {
    const res = filterSpecies(fish, { temperament: "Peaceful" });
    for (const f of res) {
      expect(normalizeTemp(f.temperament)).not.toBe("Semi-aggressive");
      expect(normalizeTemp(f.temperament)).toBe("Peaceful");
    }
  });

  it("maxTankL is an upper bound on tankMinL (litres)", () => {
    const res = filterSpecies(fish, { maxTankL: 100 });
    expect(res.length).toBe(420);
    for (const f of res) {
      expect(Number(f.tankMinL) || 0).toBeLessThanOrEqual(100);
    }
  });

  it("group: 'Cichlid' returns only species filed under that group", () => {
    const res = filterSpecies(fish, { group: "Cichlid" });
    expect(res.length).toBe(146);
    for (const f of res) {
      expect(groupKey(f)).toBe("Cichlid");
    }
  });

  it("combines dimensions with AND (neon + Easy)", () => {
    const res = filterSpecies(fish, { q: "neon", care: "Easy" } as SpeciesFilter);
    expect(res.some((f) => f.name === "Neon Tetra")).toBe(true);
    for (const f of res) {
      expect(normalizeCare(f.careLevel)).toBe("Easy");
    }
  });
});

describe("helpers", () => {
  it("passesGroupFilter treats 'All'/empty as a no-op", () => {
    for (const f of fish.slice(0, 10)) {
      expect(passesGroupFilter(f, "All")).toBe(true);
      expect(passesGroupFilter(f, undefined)).toBe(true);
    }
  });

  it("passesGroupFilter matches by keyword within a bucket", () => {
    const cat = fish.find((f) => groupKey(f) === "Catfish & Cory")!;
    expect(passesGroupFilter(cat, "Catfish & Cory")).toBe(true);
  });

  it("an impossible text query yields an empty result", () => {
    expect(filterSpecies(fish, { q: "zzz-no-such-species-zzz" })).toHaveLength(0);
  });
});

function entry(p: Partial<IndexEntry> = {}): IndexEntry {
  return {
    slug: "x",
    category: "fish",
    origin: "catalogue",
    commonName: "Neon",
    scientificName: "paracheirodon innesi",
    otherNames: [],
    family: null,
    waterTypes: ["freshwater"],
    ease: null,
    temperament: null,
    phMin: null,
    phMax: null,
    tempMinC: null,
    tempMaxC: null,
    ...p,
  };
}

function facet(p: Partial<Facets> = {}): Facets {
  return {
    categories: [],
    waterTypes: [],
    ease: [],
    temperament: [],
    phRange: [4, 9],
    tempRange: [15, 32],
    ...p,
  };
}

describe("PH_LIMITS / TEMP_LIMITS / NO_FACETS", () => {
  it("exposes the slider limits", () => {
    expect(PH_LIMITS).toEqual([4, 9]);
    expect(TEMP_LIMITS).toEqual([15, 32]);
  });

  it("NO_FACETS has empty lists and both ranges at their limits", () => {
    expect(NO_FACETS.categories).toEqual([]);
    expect(NO_FACETS.waterTypes).toEqual([]);
    expect(NO_FACETS.ease).toEqual([]);
    expect(NO_FACETS.temperament).toEqual([]);
    expect(NO_FACETS.phRange).toEqual([4, 9]);
    expect(NO_FACETS.tempRange).toEqual([15, 32]);
    expect(activeFacetCount(NO_FACETS)).toBe(0);
  });
});

describe("GROUPS", () => {
  it("lists the four facet groups in order, keyed by FacetKey", () => {
    expect(GROUPS.map((g) => g.key)).toEqual([
      "categories",
      "waterTypes",
      "ease",
      "temperament",
    ]);
    expect(GROUPS.map((g) => g.title)).toEqual([
      "Kingdom",
      "Water type",
      "Ease of care",
      "Temperament",
    ]);
  });

  it("Kingdom maps fish/plant/invertebrate to their display labels", () => {
    const g = GROUPS[0];
    expect(g.values).toEqual([
      { value: "fish", label: "Fish" },
      { value: "plant", label: "Plants" },
      { value: "invertebrate", label: "Invertebrates" },
    ]);
  });

  it("Water type maps fresh/brackish/marine, marine labelled Seawater", () => {
    const g = GROUPS[1];
    expect(g.values).toEqual([
      { value: "freshwater", label: "Freshwater" },
      { value: "brackish", label: "Brackish" },
      { value: "marine", label: "Seawater" },
    ]);
  });

  it("Ease of care and Temperament offer their value sets", () => {
    expect(GROUPS[2].values.map((v) => v.value)).toEqual([
      "Beginner",
      "Intermediate",
      "Advanced",
      "Expert",
    ]);
    expect(GROUPS[3].values.map((v) => v.value)).toEqual([
      "Peaceful",
      "Semi-Aggressive",
      "Aggressive",
    ]);
  });
});

describe("facetValues", () => {
  it("returns the single category and the water types", () => {
    const e = entry({ category: "plant", waterTypes: ["freshwater", "marine"] });
    expect(facetValues(e, "categories")).toEqual(["plant"]);
    expect(facetValues(e, "waterTypes")).toEqual(["freshwater", "marine"]);
  });

  it("packs a non-null ease/temperament into a one-item list, [] when null", () => {
    const withValues = entry({ ease: "Advanced", temperament: "Aggressive" });
    expect(facetValues(withValues, "ease")).toEqual(["Advanced"]);
    expect(facetValues(withValues, "temperament")).toEqual(["Aggressive"]);

    const empty = entry({ ease: null, temperament: null });
    expect(facetValues(empty, "ease")).toEqual([]);
    expect(facetValues(empty, "temperament")).toEqual([]);
  });
});

describe("activeFacetCount", () => {
  it("counts every selected list value", () => {
    expect(
      activeFacetCount(
        facet({
          categories: ["fish", "plant"],
          waterTypes: ["marine"],
        }),
      ),
    ).toBe(3);
  });

  it("adds one per range narrower than its limits", () => {
    expect(activeFacetCount(facet({ phRange: [6, 8] }))).toBe(1);
    expect(activeFacetCount(facet({ tempRange: [20, 24] }))).toBe(1);
    expect(activeFacetCount(facet({ phRange: [6, 8], tempRange: [20, 24] }))).toBe(2);
  });

  it("a range exactly at its limits is not counted", () => {
    expect(activeFacetCount(facet({ phRange: [4, 9], tempRange: [15, 32] }))).toBe(0);
  });
});

describe("matchesFacets", () => {
  const fish = entry({
    slug: "f",
    category: "fish",
    waterTypes: ["freshwater"],
    ease: "Beginner",
    temperament: "Peaceful",
    phMin: 7,
    phMax: 8,
    tempMinC: 20,
    tempMaxC: 26,
  });
  const plant = entry({
    slug: "p",
    category: "plant",
    waterTypes: ["marine"],
    ease: null,
    temperament: null,
  });

  it("empty facets pass everything, including rows with no range", () => {
    expect(matchesFacets(fish, NO_FACETS)).toBe(true);
    expect(matchesFacets(plant, NO_FACETS)).toBe(true);
  });

  it("a non-empty list must contain one of the entry's values", () => {
    expect(matchesFacets(fish, facet({ categories: ["fish"] }))).toBe(true);
    expect(matchesFacets(plant, NO_FACETS)).toBe(true);
    expect(matchesFacets(plant, facet({ categories: ["fish"] }))).toBe(false);
  });

  it("the skip key always passes even when the entry does not match it", () => {
    expect(matchesFacets(plant, facet({ categories: ["fish"] }), "categories")).toBe(true);
    expect(matchesFacets(plant, facet({ categories: ["fish"] }), "waterTypes")).toBe(false);
  });

  it("a narrowed range passes when the entry's range is unknown", () => {
    expect(matchesFacets(plant, facet({ phRange: [7, 8] }))).toBe(true);
  });

  it("a known range must overlap the narrowed facet range", () => {
    expect(
      matchesFacets(
        fish,
        facet({ phRange: [7, 8] }),
      ),
    ).toBe(true);
    expect(
      matchesFacets(
        { ...fish, phMin: 5, phMax: 6 },
        facet({ phRange: [7, 8] }),
      ),
    ).toBe(false);
  });

  it("the skip key is a list key and does not bypass the ranges", () => {
    expect(
      matchesFacets(
        { ...fish, phMin: 5, phMax: 6 },
        facet({ phRange: [7, 8] }),
        "categories",
      ),
    ).toBe(false);
  });
});

describe("filterIndex", () => {
  const rows: IndexEntry[] = [
    entry({
      slug: "neon",
      category: "fish",
      commonName: "Neon Tetra",
      scientificName: "paracheirodon innesi",
      otherNames: ["neon"],
      waterTypes: ["freshwater"],
      ease: "Beginner",
    }),
    entry({
      slug: "discus",
      category: "fish",
      commonName: "Red Discus",
      scientificName: "symphysodon",
      otherNames: [],
      waterTypes: ["freshwater"],
      ease: "Advanced",
      temperament: "Aggressive",
    }),
    entry({
      slug: "shrimp",
      category: "invertebrate",
      commonName: "Cherax",
      scientificName: "cherax quadricarinatus",
      otherNames: ["mysis shrimp"],
      waterTypes: ["marine"],
      ease: "Expert",
    }),
    entry({
      slug: "anubias",
      category: "plant",
      commonName: "Anubias",
      scientificName: "anubias barteri",
      otherNames: [],
      waterTypes: ["freshwater"],
      ease: "Beginner",
    }),
  ];

  it("'all' keeps every row in input order when facets are empty", () => {
    expect(filterIndex(rows, { filter: "all" }).map((r) => r.slug)).toEqual([
      "neon",
      "discus",
      "shrimp",
      "anubias",
    ]);
  });

  it("the Kingdom tab keeps only that category", () => {
    expect(filterIndex(rows, { filter: "fish" }).map((r) => r.slug)).toEqual([
      "neon",
      "discus",
    ]);
    expect(filterIndex(rows, { filter: "plant" }).map((r) => r.slug)).toEqual(["anubias"]);
    expect(filterIndex(rows, { filter: "invertebrate" }).map((r) => r.slug)).toEqual(["shrimp"]);
  });

  it("nameQuery matches commonName or otherNames, case-insensitively", () => {
    const byCommon = filterIndex(rows, { filter: "all", nameQuery: "discus" });
    expect(byCommon.map((r) => r.slug)).toEqual(["discus"]);

    const byAlt = filterIndex(rows, { filter: "all", nameQuery: "mysis" });
    expect(byAlt.map((r) => r.slug)).toEqual(["shrimp"]);

    expect(filterIndex(rows, { filter: "all", nameQuery: "  NEON  " }).map((r) => r.slug)).toEqual([
      "neon",
    ]);
  });

  it("sciQuery matches the scientific name", () => {
    expect(filterIndex(rows, { filter: "all", sciQuery: "symphys" }).map((r) => r.slug)).toEqual([
      "discus",
    ]);
    expect(filterIndex(rows, { filter: "all", sciQuery: "no-such-genus" })).toHaveLength(0);
  });

  it("facets and a fits allow-list further restrict the result", () => {
    const byFacet = filterIndex(rows, {
      filter: "all",
      facets: facet({ waterTypes: ["marine"] }),
    });
    expect(byFacet.map((r) => r.slug)).toEqual(["shrimp"]);

    const byFits = filterIndex(rows, { filter: "all", fits: new Set(["neon", "anubias"]) });
    expect(byFits.map((r) => r.slug)).toEqual(["neon", "anubias"]);
    expect(filterIndex(rows, { filter: "all", fits: null }).map((r) => r.slug)).toHaveLength(4);
  });

  it("with a nameQuery, names starting with it come first, then those containing it", () => {
    const sortRows: IndexEntry[] = [
      entry({ slug: "red-neon", category: "fish", commonName: "Red Neon" }),
      entry({ slug: "neon-tetra", category: "fish", commonName: "Neon Tetra" }),
      entry({ slug: "discus", category: "fish", commonName: "Discus", otherNames: ["neon variant"] }),
      entry({ slug: "blue-neon", category: "fish", commonName: "Blue Neon" }),
    ];
    const res = filterIndex(sortRows, { filter: "all", nameQuery: "neon" });
    expect(res.map((r) => r.slug)).toEqual([
      "neon-tetra",
      "red-neon",
      "blue-neon",
      "discus",
    ]);
  });
});

describe("facetCounts", () => {
  const rows: IndexEntry[] = [
    entry({ slug: "f1", category: "fish", waterTypes: ["freshwater"], ease: "Beginner", temperament: "Peaceful" }),
    entry({ slug: "f2", category: "fish", waterTypes: ["marine"], ease: "Beginner", temperament: "Aggressive" }),
    entry({ slug: "p1", category: "plant", waterTypes: ["freshwater"], ease: "Beginner", temperament: null }),
    entry({
      slug: "i1",
      category: "invertebrate",
      waterTypes: ["brackish"],
      ease: "Advanced",
      temperament: "Semi-Aggressive",
    }),
  ];

  it("keys counts as 'key:value' over every row, with zeros for absent values", () => {
    const c = facetCounts(rows, NO_FACETS);
    expect(c["categories:fish"]).toBe(2);
    expect(c["categories:plant"]).toBe(1);
    expect(c["categories:invertebrate"]).toBe(1);
    expect(c["waterTypes:freshwater"]).toBe(2);
    expect(c["waterTypes:marine"]).toBe(1);
    expect(c["waterTypes:brackish"]).toBe(1);
    expect(c["ease:Beginner"]).toBe(3);
    expect(c["ease:Advanced"]).toBe(1);
    expect(c["ease:Intermediate"]).toBe(0);
    expect(c["ease:Expert"]).toBe(0);
    expect(c["temperament:Peaceful"]).toBe(1);
    expect(c["temperament:Aggressive"]).toBe(1);
    expect(c["temperament:Semi-Aggressive"]).toBe(1);
  });

  it("counts each facet over the rows that match every OTHER facet", () => {
    const c = facetCounts(rows, facet({ categories: ["fish"] }));
    expect(c["waterTypes:freshwater"]).toBe(1);
    expect(c["waterTypes:marine"]).toBe(1);
    expect(c["waterTypes:brackish"]).toBe(0);
    expect(c["ease:Beginner"]).toBe(2);
    expect(c["temperament:Peaceful"]).toBe(1);
    expect(c["temperament:Semi-Aggressive"]).toBe(0);
  });
});

describe("fitsWater", () => {
  const full = entry({ slug: "full", phMin: 6.5, phMax: 7.5, tempMinC: 22, tempMaxC: 26 });
  const noPh = entry({ slug: "no-ph", tempMinC: 22, tempMaxC: 26 }); // no pH range
  const noTemp = entry({ slug: "no-temp", phMin: 6.5, phMax: 7.5 }); // no temperature range
  const noRange = entry({ slug: "no-range" });
  const outPh = entry({ slug: "out-ph", phMin: 5, phMax: 6 }); // pH out of range, no temp range
  const outTemp = entry({ slug: "out-temp", phMin: 6, phMax: 8, tempMinC: 10, tempMaxC: 12 });
  const rows = [full, noPh, noTemp, noRange, outPh, outTemp];

  it("keeps a row only when every known reading lands inside its range", () => {
    const { fits } = fitsWater(rows, { ph: 7.0, temperature: 24 });
    expect(fits.has("full")).toBe(true);
    expect(fits.has("no-ph")).toBe(true);
    expect(fits.has("no-temp")).toBe(true);
    expect(fits.has("no-range")).toBe(true);
    expect(fits.has("out-ph")).toBe(false);
    expect(fits.has("out-temp")).toBe(false);
    expect(fits.size).toBe(4);
  });

  it("notes the readings a row has no range for, without excluding it", () => {
    const { notChecked } = fitsWater(rows, { ph: 7.0, temperature: 24 });
    expect(notChecked.has("full")).toBe(false);
    expect(notChecked.get("no-ph")).toEqual(["pH"]);
    expect(notChecked.get("no-temp")).toEqual(["Temperature"]);
    expect(notChecked.get("no-range")).toEqual(["pH", "Temperature"]);
    expect(notChecked.get("out-ph")).toEqual(["Temperature"]);
  });

  it("an out-of-range reading excludes the row even when the other is unknown", () => {
    const { fits, notChecked } = fitsWater([outPh], { ph: 7.0, temperature: 24 });
    expect(fits.has("out-ph")).toBe(false);
    expect(notChecked.get("out-ph")).toEqual(["Temperature"]);
  });

  it("inclusion is inclusive of the range boundaries", () => {
    expect(fitsWater([full], { ph: 6.5, temperature: 22 }).fits.has("full")).toBe(true);
    expect(fitsWater([full], { ph: 7.5, temperature: 26 }).fits.has("full")).toBe(true);
    expect(fitsWater([full], { ph: 6.4, temperature: 25 }).fits.has("full")).toBe(false);
    expect(fitsWater([full], { ph: 7.6, temperature: 25 }).fits.has("full")).toBe(false);
  });

  it("a null reading (pH or temperature) is a no-op", () => {
    const all = fitsWater(rows, { ph: null, temperature: null });
    expect(all.fits.size).toBe(6);
    expect(all.notChecked.size).toBe(0);
    const phOnly = fitsWater(rows, { ph: 7.0, temperature: null });
    expect(phOnly.fits.has("no-range")).toBe(true);
    expect(phOnly.fits.has("out-ph")).toBe(false);
  });
});

