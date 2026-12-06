import { describe, it, expect, beforeAll } from "vitest";
import {
  bestCatalogMatch,
  candidatePrefill,
  normalizeName,
  tokenize,
  tokenOverlap,
  levenshtein,
} from "./fuzzy";
import { fishCatalog, type FishSpecies } from "./catalog";

const fish = (o: Partial<FishSpecies>): FishSpecies =>
  ({ name: "x", ...o } as unknown as FishSpecies);

describe("normalizeName", () => {
  it("lowercases, strips punctuation, collapses whitespace", () => {
    expect(normalizeName("NEON  Tetra,!  (fin)")).toBe("neon tetra fin");
  });
  it("returns '' for blank / punctuation-only input", () => {
    expect(normalizeName("   ")).toBe("");
    expect(normalizeName("!!!")).toBe("");
  });
});

describe("tokenize", () => {
  it("drops punctuation and empties", () => {
    expect(tokenize("Neon, Tetra! ")).toEqual(["neon", "tetra"]);
    expect(tokenize("!!!")).toEqual([]);
  });
});

describe("tokenOverlap (Jaccard)", () => {
  it("is 1 for the same name and 0 for disjoint names", () => {
    expect(tokenOverlap("Neon Tetra", "neon tetra")).toBe(1);
    expect(tokenOverlap("Neon Tetra", "Betta")).toBe(0);
  });
  it("splits shared tokens by union", () => {
    expect(tokenOverlap("Neon Tetra", "Red Neon Tetra")).toBeCloseTo(2 / 3, 5);
  });
});

describe("levenshtein", () => {
  it("knows the canonical cases", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(levenshtein("abc", "abc")).toBe(0);
    expect(levenshtein("abc", "")).toBe(3);
    expect(levenshtein("", "xy")).toBe(2);
  });
});

describe("bestCatalogMatch — tiers (hand-rolled catalog)", () => {
  const neon = fish({ name: "Neon Tetra" });
  const angel = fish({ name: "Angel Fish" });
  const betta = fish({ name: "Betta" });
  const discus = fish({ name: "Discus" });
  const catalog = [neon, angel, betta, discus];

  it("blank input is null", () => {
    expect(bestCatalogMatch("   ", catalog)).toBeNull();
    expect(bestCatalogMatch("!!!", catalog)).toBeNull();
  });

  it("tier 1: exact match is case- and punctuation-insensitive", () => {
    expect(bestCatalogMatch("NEON TETRA", catalog)).toBe(neon);
    expect(bestCatalogMatch("neon, tetra!! ", catalog)).toBe(neon);
  });

  it("tier 2: token overlap >= 0.5 when no exact match (adds a descriptor word)", () => {
    expect(bestCatalogMatch("Red Neon Tetra", catalog)).toBe(neon);
  });

  it("tier 3: Levenshtein <= 3 when overlap is below 0.5 (a single-letter typo)", () => {
    expect(bestCatalogMatch("Neon Tetar", catalog)).toBe(neon);
  });

  it("returns null when nothing is close enough", () => {
    expect(bestCatalogMatch("Nonexistent", catalog)).toBeNull();
  });

  it("ties on token overlap resolve to the earlier catalog entry", () => {
    const cat = [fish({ name: "Neon" }), fish({ name: "Tetra" })];
    expect(bestCatalogMatch("Neon Tetra", cat)).toBe(cat[0]);
  });

  it("an empty catalog matches nothing", () => {
    expect(bestCatalogMatch("Neon Tetra", [])).toBeNull();
  });
});

describe("bestCatalogMatch — real catalog", () => {
  let fish_: FishSpecies[] = [];

  beforeAll(async () => {
    fish_ = await fishCatalog();
  });

  it("resolves a punctuated, mixed-case real name to its catalog row", () => {
    const hit = bestCatalogMatch("Neon, Tetra!", fish_);
    expect(hit).not.toBeNull();
    expect(hit!.name).toBe("Neon Tetra");
  });

  it("returns null for a token-disjoint, distant gibberish name", () => {
    expect(bestCatalogMatch("zzzzzzzzzz", fish_)).toBeNull();
  });
});

describe("candidatePrefill (Stock photo-ID -> Simulate panel)", () => {
  const neon = fish({ name: "Neon Tetra", minGroupSize: 6 });
  const betta = fish({ name: "Betta", minGroupSize: null });
  const pleco = fish({ name: "Bristlenose Pleco", minGroupSize: 0 });
  const catalog = [neon, betta, pleco];

  it("prefills the matched species at its min group size", () => {
    expect(candidatePrefill("neon tetra", catalog)).toEqual({ species: neon, qty: 6 });
  });
  it("floors the quantity at 1 when there is no group size", () => {
    expect(candidatePrefill("Betta", catalog)?.qty).toBe(1);
    expect(candidatePrefill("Bristlenose Pleco", catalog)?.qty).toBe(1);
  });
  it("is null for an unmatched candidate (shown disabled)", () => {
    expect(candidatePrefill("Goldfish", catalog)).toBeNull();
  });
});
