import { describe, it, expect } from "vitest";
import fishJson from "../data/vendor/fish.json";
import tankJson from "../data/vendor/tanks.json";
import {
  calculateTankSize,
  findNearestTanks,
  getCleanupCrewRecommendations,
  type StockItem,
  type PlantsLevel,
  type Tank,
  type RequiredLitres,
} from "./tankSize";
// @ts-ignore
import vm from "node:vm";
// @ts-ignore
import { readFileSync } from "node:fs";

const AQ_SRC: string =
  (globalThis as any).process?.env?.AQUATIC_SOURCE ??
  "/Volumes/Ians_Data-Fast_Disk/Users/Ian_Ext/Local-Project/superceeded/appaquatic-aquatrak/source/app-aquatic.com";

const plantsEl = { value: "none" as string };
let ENG: any = null;
try {
  let raw = readFileSync(`${AQ_SRC}/tank-size-calculator.js`, "utf8");

  const cut = raw.indexOf("if (document.readyState");
  if (cut > 0) raw = raw.slice(0, cut);
  const bridge =
    "window.__ts = { calculateTankSize, findNearestTanks, getCleanupCrewRecommendations, " +
    "hasAlgaeEater, hasDetritusEater, hasSnail, hasShrimp, " +
    "setStock: function(s){ stock = s.map(function(i){ return { species: i.species, qty: i.qty, fish: i }; }); }, " +
    "setTanks: function(t){ tanks = t; }, " +
    "getStock: function(){ return stock; } };\n";
  const injected = raw + bridge + "})();";

  const sandbox: any = {
    window: {},
    document: { getElementById: (id: string) => (id === "plants" ? plantsEl : null) },
    navigator: { language: "en-GB" },
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(injected, sandbox, { filename: "tank-size-calculator.js" });
  ENG = sandbox.window.__ts;
} catch {
  ENG = null; // source dir absent in clean-room → the describe below is skipped
  console.warn(`tankSize parity SKIPPED: vendor source not found at ${AQ_SRC} (set AQUATIC_SOURCE)`);
}

const FISH = (fishJson as any[]).filter(
  (f) => typeof f.bioPoints === "number" && f.bioPoints! > 0 && typeof f.tankMinL === "number",
);

const TANKS: Tank[] = (tankJson as any[]).map((t) => ({
  litres: t.litres,
  brand: t.brand,
  model: t.model,
}));

function rng(seed = 7): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function makePlans(n = 12) {
  const rand = rng();
  const plans: Array<{
    name: string;
    port: StockItem[];
    vendor: any[];
    plants: PlantsLevel;
  }> = [];
  const levels: PlantsLevel[] = ["none", "lightly", "mid", "heavily"];
  for (let p = 0; p < n; p++) {
    const count = 1 + Math.floor(rand() * 4); // 1..4 species
    const port: StockItem[] = [];
    const vendor: any[] = [];
    for (let i = 0; i < count; i++) {
      const sp = FISH[Math.floor(rand() * FISH.length)] as any;
      const qty = 1 + Math.floor(rand() * 3); // 1..3
      port.push({
        species: sp.species ?? sp.name,
        bioPoints: sp.bioPoints,
        tankMinL: sp.tankMinL,
        maxSizeCm: sp.maxSizeCm,
        qty,
      });
      vendor.push({ bioPoints: sp.bioPoints, tankMinL: sp.tankMinL, maxTankSize: sp.maxSizeCm, qty });
    }
    const plants = levels[Math.floor(rand() * levels.length)]!;
    plans.push({ name: `plan-${p}`, port, vendor, plants });
  }
  return plans;
}

function litresOfLabel(label: string): number {
  const m = label.match(/(\d+(?:\.\d+)?)\s+(?:L|gal)\)?\s*$/i);
  return m ? Number(m[1]) : NaN;
}

describe.skipIf(!ENG)("tank-size parity vs vendor tank-size-calculator.js", () => {
  describe("calculateTankSize — bioload → required litres", () => {
    it("empty tank → null on both engines", () => {
      ENG.setStock([]);
      expect(ENG.calculateTankSize()).toBeNull();
      expect(calculateTankSize([])).toBeNull();
    });

    it("20-L floor applies when bioload + maxTankMin are both tiny", () => {
      ENG.setStock([{ bioPoints: 1, tankMinL: 5, maxTankSize: 2, qty: 1 }]);
      expect(ENG.calculateTankSize()).toEqual({ litres: 20, totalBioload: 1, maxTankMin: 5 });
      expect(calculateTankSize([{ species: "x", bioPoints: 1, tankMinL: 5, maxSizeCm: 2, qty: 1 }])).toEqual({
        litres: 20,
        totalBioload: 1,
        maxTankMin: 5,
      });
    });

    it("rounds up to the nearest 5 L", () => {
      ENG.setStock([{ bioPoints: 12, tankMinL: 0, maxTankSize: 0, qty: 1 }]);
      expect(ENG.calculateTankSize()).toEqual({ litres: 75, totalBioload: 12, maxTankMin: 0 });
      expect(calculateTankSize([{ species: "x", bioPoints: 12, tankMinL: 0, maxSizeCm: 0, qty: 1 }])).toEqual({
        litres: 75,
        totalBioload: 12,
        maxTankMin: 0,
      });
    });

    it("maxTankMin dominates when a large species is present", () => {
      ENG.setStock([{ bioPoints: 100, tankMinL: 120, maxTankSize: 40, qty: 1 }]);
      expect(ENG.calculateTankSize()).toEqual({ litres: 590, totalBioload: 100, maxTankMin: 120 });
      expect(
        calculateTankSize([{ species: "Big", bioPoints: 100, tankMinL: 120, maxSizeCm: 40, qty: 1 }]),
      ).toEqual({ litres: 590, totalBioload: 100, maxTankMin: 120 });
    });

    it("each generated plan matches the vendor across all plants levels", () => {
      const plans = makePlans(12);
      const levels: PlantsLevel[] = ["none", "lightly", "mid", "heavily"];
      for (const plan of plans) {
        for (const plants of levels) {
          ENG.setStock(plan.vendor);
          plantsEl.value = plants; // vendor reads document.getElementById('plants').value
          const v = ENG.calculateTankSize();
          const p = calculateTankSize(plan.port, plants);
          expect(p).toEqual(v);
          if (v) {
            const po = p as RequiredLitres | null;
            expect(po).not.toBeNull();
            expect(po?.litres).toBe(v.litres);
            expect(po?.totalBioload).toBe(v.totalBioload);
            expect(po?.maxTankMin).toBe(v.maxTankMin);
          } else {
            expect(p).toBeNull();
          }
        }
      }
    });
  });

  describe("findNearestTanks — smallest tanks at/above the required litres", () => {
    for (const req of [0, 18, 30, 64, 80, 121, 200, 473]) {
      it(`required ${req} L → same nearest-tank litres sequence`, () => {
        ENG.setTanks(tankJson);
        const vLabels = ENG.findNearestTanks(req);
        const p = findNearestTanks(req, TANKS);
        expect(p.length).toBe(vLabels.length);
        expect(p.map((t) => t.litres)).toEqual(vLabels.map(litresOfLabel));
      });
    }
  });
});

describe("tank-size port — cleanup-crew detector regexes are stable", () => {
  it("getCleanupCrewRecommendations surfaces missing crew for a 50 L tank with plain fish", () => {
    const recs = getCleanupCrewRecommendations(50, [
      { species: "Neon tetra" },
      { species: "Harlequin rasbora" },
    ]);
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.some((r) => /neocaridina/i.test(r))).toBe(true);
  });

  it("hasAlgaeEater / hasDetritusEater match on the known taxa", () => {
    const recs = getCleanupCrewRecommendations(100, [
      { species: "Bristlenose pleco" },
      { species: "Corydoras aeneus" },
    ]);
    expect(recs.some((r) => /bristlenose/i.test(r))).toBe(false);
    expect(recs.some((r) => /corydoras/i.test(r))).toBe(false);
  });
});

describe.skipIf(!ENG)("tank-size parity: cleanup crew + tank labels", () => {
  it("getCleanupCrewRecommendations matches for every 5 L step 10-400 L, over generated stocks and empty", () => {
    const stocks = [[], ...makePlans(40).map((p: any) => p.port)];
    for (const st of stocks)
      for (let L = 10; L <= 400; L += 5)
        expect(getCleanupCrewRecommendations(L, st), `${L}L ${st.map((x: any) => x.species).join(",")}`)
          .toEqual(ENG.getCleanupCrewRecommendations(L, st));
  });

  it("every catalogue fish alone in 40 L and 120 L: same cleanup-crew advice", () => {
    for (const f of fishJson as any[])
      for (const L of [40, 120])
        expect(getCleanupCrewRecommendations(L, [{ species: f.species } as any]), `${L}L ${f.species}`)
          .toEqual(ENG.getCleanupCrewRecommendations(L, [{ species: f.species }]));
  });

  it("findNearestTanks gives the same 5 tanks (brand, model, litres) in the same order", () => {
    ENG.setTanks(tankJson);
    for (let req = 10; req <= 1000; req += 10) {
      const ours = findNearestTanks(req, tankJson as any).map((t: any) =>
        ((t.brand || "") + " " + (t.model || "")).trim() + " (" + Math.round(t.litres) + " L)");
      expect(ours, `${req} L`).toEqual(ENG.findNearestTanks(req));
    }
  });
});
