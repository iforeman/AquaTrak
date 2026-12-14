import { describe, it, expect, afterAll } from "vitest";
import { loadVendor, type VendorWindow } from "./vendor/vendorEngine";
import * as ours from "./stockEngine";

ours.setPairVerdictForTests(ours.vendorPairVerdict); // at load: some plans are built while tests are collected
afterAll(() => ours.setPairVerdictForTests(null));
import { tankLoad } from "./tankLoad";
import { RAG_GREEN, RAG_AMBER } from "./bioload";
import fishJson from "../data/vendor/fish.json";
import tanksJson from "../data/vendor/tanks.json";

let V: any = null;
try {
  V = (loadVendor(["species-metadata", "stocking-engine.generated"]) as VendorWindow).AQStockEngine ?? null;
} catch {
  V = null;
}

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FISH = fishJson as any[];
const TANKS = tanksJson as any[];

function plans(n: number, seed = 31) {
  const r = rng(seed);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]!;
  return Array.from({ length: n }, () => {
    const tank = pick(TANKS);
    const k = 1 + Math.floor(r() * 6);
    const chosen = new Map<string, any>();
    while (chosen.size < k) { const f = pick(FISH); chosen.set(f.species, f); }
    const stock = [...chosen.values()].map((f) => ({ species: f.species, qty: 1 + Math.floor(r() * 8), fish: f }));
    return {
      tank: { ...tank, litres: tank.litres },
      stock,
      ratio: Math.round(r() * 140) / 100, // 0–1.4 covers green/amber/red
      filt: pick([0.8, 1, 1.2]),
      vol: pick(["L", "gal"] as const),
      plants: pick(["none", "lightly", "mid", "heavily"] as const),
    };
  });
}

describe.skipIf(!V)("stockEngine parity vs vendor AQStockEngine", () => {
  const P = plans(30);

  it("covers every computeBottleneck branch across the 30 plans", () => {
    const factors = new Set<string>();
    for (const p of P) {
      ours.setContext({ stock: p.stock, units: { vol: p.vol } });
      factors.add(ours.computeBottleneck(p.tank, p.ratio, p.filt).factor);
    }
    expect([...factors].sort()).toEqual(["Biological waste", "Filtration", "Swimming space"]);
  });

  it.each(P.map((p, i) => [i, p] as const))("plan %i: computeBottleneck, getSwimZoneBalance, getCleanupCrewScore match", (_i, p) => {
    V.setContext({ stock: p.stock, units: { vol: p.vol } });
    ours.setContext({ stock: p.stock, units: { vol: p.vol } });
    expect(ours.computeBottleneck(p.tank, p.ratio, p.filt)).toEqual(V.computeBottleneck(p.tank, p.ratio, p.filt));
    expect(ours.getSwimZoneBalance(p.stock)).toEqual(V.getSwimZoneBalance(p.stock));
    expect(ours.getCleanupCrewScore(p.stock)).toEqual(V.getCleanupCrewScore(p.stock));
  });

  it.each(P.map((p, i) => [i, p] as const))(
    "plan %i: getOriginScore, getCareEstimate match",
    (_i, p) => {
      const items = p.stock.map((s) => ({
        bioPoints: s.fish.bioPoints ?? 0,
        qty: s.qty,
        juvenile: !!s.fish.juvenile,
      }));
      const load = tankLoad({ litres: p.tank.litres, plants: p.plants, filtrationMultiplier: p.filt, items });
      V.setContext({ stock: p.stock });
      ours.setContext({ stock: p.stock });
      expect(ours.getOriginScore(p.stock)).toEqual(V.getOriginScore(p.stock));
      expect(
        ours.getCareEstimate(p.stock, load.current, load.max, p.filt, p.tank.litres, p.plants),
      ).toEqual(
        V.getCareEstimate(p.stock, load.current, load.max, p.filt, p.tank.litres, p.plants),
      );
    },
  );

  it("dense sweep (400 plans): getCareEstimate and getOriginScore match", () => {
    for (const p of plans(400, 7)) {
      const items = p.stock.map((s) => ({ bioPoints: s.fish.bioPoints ?? 0, qty: s.qty, juvenile: false }));
      const load = tankLoad({ litres: p.tank.litres, plants: p.plants, filtrationMultiplier: p.filt, items });
      V.setContext({ stock: p.stock });
      ours.setContext({ stock: p.stock });
      expect(ours.getCareEstimate(p.stock, load.current, load.max, p.filt, p.tank.litres, p.plants))
        .toEqual(V.getCareEstimate(p.stock, load.current, load.max, p.filt, p.tank.litres, p.plants));
      expect(ours.getOriginScore(p.stock)).toEqual(V.getOriginScore(p.stock));
    }
  });

  it("dense sweep (400 plans): getTankInsights matches and reaches every branch", () => {
    const kinds = new Set<string>();
    for (const p of plans(400, 7)) {
      const items = p.stock.map((s) => ({ bioPoints: s.fish.bioPoints ?? 0, qty: s.qty, juvenile: false }));
      const load = tankLoad({ litres: p.tank.litres, plants: p.plants, filtrationMultiplier: p.filt, items });
      const bioRag: "red" | "amber" | "green" = load.ratio > RAG_AMBER ? "red" : load.ratio > RAG_GREEN ? "amber" : "green";
      const ctx = { ratio: load.ratio, bioRag, plants: p.plants };
      V.setContext({ stock: p.stock });
      ours.setContext({ stock: p.stock });
      const got = ours.getTankInsights(p.stock, ctx);
      expect(got).toEqual(V.getTankInsights(p.stock, ctx));
      for (const i of got as any[]) kinds.add(`${i.kind}:${i.priority}`);
    }
    expect(kinds.size).toBe(13);
  });

  it("empty stock: no zone balance, Weak cleanup crew", () => {
    expect(ours.getSwimZoneBalance([])).toBe(V.getSwimZoneBalance([]));
    expect(ours.getCleanupCrewScore([])).toEqual(V.getCleanupCrewScore([]));
  });

  it("pair helpers match the vendor across the whole catalogue", () => {
    const EDGE = [
      { species: "Vampire Crab", group: "other", maxSizeCm: 3 },
      { species: "Comet Goldfish", group: "coldwater", maxSizeCm: 20 },
      { species: "Banded Fish", group: "other", scientificName: "Heros efasciatus", maxSizeCm: 20 },
      { species: "Great White Shark", group: "shark", maxSizeCm: 600, isPredator: true },
    ];
    for (const f of [...FISH, ...EDGE]) {
      for (const fn of ["aggressiveBucket", "speciesAisle", "finNipRisk", "isCrustaceanHunter",
        "isAssassinSnail", "isPeacefulSnail", "eatsSnails", "isJoke"] as const) {
        expect((ours as any)[fn](f), `${fn}(${f.species})`).toEqual(V[fn](f));
      }
    }
    const planFish = [...new Map(P.flatMap((p) => p.stock.map((s) => [s.fish.species, s.fish] as const))).values()];
    for (const a of planFish)
      for (const b of FISH) {
        expect(ours.compatScore(a, b)).toEqual(V.compatScore(a, b));
        expect(ours.tempPhOverlapOk(a, b)).toEqual(V.tempPhOverlapOk(a, b));
        expect(ours.snailPhNearMiss(a, b)).toEqual(V.snailPhNearMiss(a, b));
        expect(ours.numOverlap(a, b, "phMin", "phMax")).toEqual(V.numOverlap(a, b, "phMin", "phMax"));
      }
  });

  it("verdict chain matches the vendor across the whole catalogue", () => {
    const planFish = [...new Map(P.flatMap((p) => p.stock.map((s) => [s.fish.species, s.fish] as const))).values()];
    for (const a of planFish)
      for (const b of FISH) {
        expect(ours.tankMateAllowed(a, b), `tankMateAllowed(${a.species},${b.species})`).toEqual(V.tankMateAllowed(a, b));
        expect(ours.pairFix(a, b), `pairFix(${a.species},${b.species})`).toEqual(V.pairFix(a, b));
        expect(ours.vendorPairVerdict(a, b), `pairVerdict(${a.species},${b.species})`).toEqual(V.pairVerdict(a, b));
        expect(ours.tankMateAllowed(b, a), `tankMateAllowed(${b.species},${a.species})`).toEqual(V.tankMateAllowed(b, a));
        expect(ours.pairFix(b, a), `pairFix(${b.species},${a.species})`).toEqual(V.pairFix(b, a));
      }
  }, 30000);

  it.each(P.map((p, i) => [i, p] as const))(
    "plan %i: getTankInsights matches",
    (_i, p) => {
      const items = p.stock.map((s) => ({
        bioPoints: s.fish.bioPoints ?? 0,
        qty: s.qty,
        juvenile: !!s.fish.juvenile,
      }));
      const load = tankLoad({ litres: p.tank.litres, plants: p.plants, filtrationMultiplier: p.filt, items });
      const bioRag: "red" | "amber" | "green" = load.ratio > RAG_AMBER ? "red" : load.ratio > RAG_GREEN ? "amber" : "green";
      const ctx = { ratio: load.ratio, bioRag, plants: p.plants };
      V.setContext({ stock: p.stock });
      ours.setContext({ stock: p.stock });
      expect(ours.getTankInsights(p.stock, ctx)).toEqual(V.getTankInsights(p.stock, ctx));
    },
  );
});
