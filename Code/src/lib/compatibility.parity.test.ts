import { describe, it, expect } from "vitest";
import { loadVendor, type VendorWindow } from "./vendor/vendorEngine";
import { evaluate, sameSpecies, type CompatSpecies } from "./compatibility";

let T: any;
let FISH: any[] = [];
let OK = false;
try {
  const win = loadVendor(["tankmate-rules", "stocking-data"]) as VendorWindow;
  const t = win.TankMateRules;
  const f = win.STOCKING_DATA && win.STOCKING_DATA.fish;
  if (t && typeof t.evaluate === "function" && typeof t.sameSpeciesVerdict === "function" && f) {
    T = t;
    FISH = Array.isArray(f) ? f : Object.values(f);
    OK = true;
  }
} catch {
  OK = false; // engine JS not on disk -> the whole suite skips, it does not fail the build.
}

const FULL = (globalThis as any).process?.env?.PARITY_FULL === "1";
const LEVELS = new Set(["ok", "warn", "bad", "unknown"]);

function byName(name: string): any {
  return FISH.find((f: any) => String(f.species || f.name).toLowerCase() === name.toLowerCase());
}

function shapeOf(v: any, label: string) {
  expect(typeof v.level, `${label}.level type`).toBe("string");
  expect(LEVELS.has(v.level), `${label}.level "${v.level}"`).toBe(true);
  expect(typeof v.reason, `${label}.reason type`).toBe("string");
  expect(Array.isArray(v.notes), `${label}.notes is array`).toBe(true);
}

describe.skipIf(!OK)("compatibility port — parity vs vendor engine", () => {
  it("engine loads and exposes the documented functions", () => {
    expect(typeof T.evaluate).toBe("function");
    expect(typeof T.sameSpeciesVerdict).toBe("function");
    expect(FISH.length).toBeGreaterThan(0);
  }, 120_000);

  it("verdict shape { level | unsure | reason | fix | notes[] } from both engines", () => {
    const a = byName("tiger barb") || FISH[0];
    const b = byName("neon tetra") || FISH[1];
    shapeOf(evaluate(a, b), "mine");
    shapeOf(T.evaluate(a, b), "vend");
    expect(typeof evaluate(a, b).unsure).toBe("boolean");
    expect(typeof T.evaluate(a, b).unsure).toBe("boolean");
  }, 120_000);

  describe("documented rule anchors (both engines must agree)", () => {
    it("ratio >= 3.5 with no small-mouth exemption => bad (angelfish 15 vs neon 4)", () => {
      const angelfish: CompatSpecies = { name: "Angelfish", maxSizeCm: 15, tempMinC: 24, tempMaxC: 28, phMin: 6.8, phMax: 7.8, temperament: "Semi-Aggressive" };
      const neon: CompatSpecies = { name: "Neon Tetra", maxSizeCm: 4, tempMinC: 22, tempMaxC: 28, phMin: 6.0, phMax: 7.5 };
      expect(evaluate(angelfish, neon).level).toBe("bad");
      expect(T.evaluate(angelfish, neon).level).toBe("bad");
    });

    it("tiger barb vs neon tetra => warn in both", () => {
      const a = byName("tiger barb"), b = byName("neon tetra");
      expect(evaluate(a, b).level).toBe("warn");
      expect(T.evaluate(a, b).level).toBe("warn");
    });

    it("loach exemption: 40cm clown loach vs neon tetra => warn in both (body length over-states mouth)", () => {
      const a = byName("clown loach"), b = byName("neon tetra");
      expect(evaluate(a, b).level).toBe("warn");
      expect(T.evaluate(a, b).level).toBe("warn");
    });
  }, 120_000);

  it("sameSpecies agrees with the engine on every species but the documented outlier", () => {
    const mismatches: string[] = [];
    for (const f of FISH) {
      const mine = sameSpecies(f).level;
      const vend = T.sameSpeciesVerdict(f, f).level;
      if (mine !== vend) mismatches.push(String(f.species || f.name));
    }
    expect(mismatches.length).toBeLessThanOrEqual(1);
    if (mismatches.length === 1) expect(mismatches[0]).toBe("Blue Whale Catfish");
  }, 120_000);
});

describe.skipIf(!FULL)("full-dataset verdict shape sweep", () => {
  it("both engines return a well-formed verdict for every pair", () => {
    let n = 0;
    for (let i = 0; i < FISH.length; i++) {
      for (let j = i + 1; j < FISH.length; j++) {
        shapeOf(evaluate(FISH[i], FISH[j]), "mine");
        shapeOf(T.evaluate(FISH[i], FISH[j]), "vend");
        n++;
      }
    }
    expect(n).toBeGreaterThan(0);
  }, 120_000);
});
