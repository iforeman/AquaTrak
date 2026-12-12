import { describe, it, expect, afterAll } from "vitest";

import { loadVendor, type VendorWindow } from "./vendor/vendorEngine";
import {
  setPlannerData,
  careTier,
  regionOf,
  isInvert,
  STYLES,
  WATERS,
  WATER_PH,
  EXTRAS,
  VARIETY,
  POOLS,
  evaluate,
  buildPlans,
  planTitle,
  timeline,
  stageOf,
} from "./planner";
import { FILTERS_COUNT, FILTER_TYPE, MEDIA_LEVEL, MATURITY } from "./filtration";
import { isLivebearer, setPairVerdictForTests, vendorPairVerdict } from "./stockEngine";

setPairVerdictForTests(vendorPairVerdict); // at load: some plans are built while tests are collected
afterAll(() => setPairVerdictForTests(null));

function norm(v: unknown): unknown {
  if (typeof v === "function") return "fn";
  if (v && typeof v === "object") {
    if (Array.isArray(v)) return v.map((x) => norm(x));
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) out[k] = norm(val);
    return out;
  }
  return v;
}

let win: VendorWindow | null = null;
try {
  win = loadVendor([
    "stocking-data",
    "species-metadata",
    "filtration-engine",
    "stocking-engine.generated",
    "stocking-planner-core",
  ]);
} catch {
  win = null;
}

const V = (win?.AQPlanner as any) ?? null;
const ENGINE = (win?.AQStockEngine as any) ?? null;
const fish = ((win?.STOCKING_DATA as any)?.fish ?? []) as any[];

if (V && win) setPlannerData(win.STOCKING_DATA as any);

describe.skipIf(!V || !ENGINE || !fish.length)("planner core (T33 part 2) — parity with app-aquatic.com", () => {
  it("STYLES match the vendor (14 styles, filter callbacks normalised)", () => {
    expect(STYLES).toHaveLength((V.STYLES as unknown[]).length);
    expect((V.STYLES as unknown[]).length).toBe(14);
    expect(norm(STYLES)).toEqual(norm(V.STYLES));
  });

  it("WATERS match the vendor", () => expect(WATERS).toEqual(V.WATERS));
  it("WATER_PH match the vendor", () => expect(WATER_PH).toEqual(V.WATER_PH));
  it("EXTRAS match the vendor", () => expect(EXTRAS).toEqual(V.EXTRAS));
  it("VARIETY match the vendor", () => expect(VARIETY).toEqual(V.VARIETY));
  it("POOLS match the vendor", () => expect(POOLS).toEqual(V.POOLS));

  it("every style's role filters select the same fish as the vendor", () => {
    let checked = 0;
    STYLES.forEach((style: any, si: number) => {
      (style.roles || []).forEach((role: any[], ri: number) => {
        const ours = role[3], theirs = (V.STYLES[si].roles || [])[ri]?.[3];
        expect(typeof ours, `${style.id} role ${ri} filter`).toBe(typeof theirs);
        if (typeof ours !== "function") return;
        for (const f of fish) expect(ours(f), `${style.id}/${role[0]}: ${f.species}`).toBe(theirs(f));
        checked++;
      });
    });
    expect(checked).toBeGreaterThan(0);
  });

  it("careTier, regionOf, isInvert and isLivebearer match for every fish", () => {
    for (const f of fish) {
      expect(careTier(f), `careTier ${f.species}`).toBe(V.careTier(f));
      expect(regionOf(f), `regionOf ${f.species}`).toBe(V.regionOf(f));
      expect(isInvert(f), `isInvert ${f.species}`).toBe(V.isInvert(f));
      expect(isLivebearer(f.species), `isLivebearer ${f.species}`).toBe(ENGINE.isLivebearer(f.species));
    }
  });
});

const FE = (win as any)?.FILTRATION_ENGINE ?? {};
const F_COUNT: string[] = FE.filters?.count ? (Object.keys(FE.filters.count) as string[]) : (Object.keys(FILTERS_COUNT) as string[]);
const F_TYPE: string[] = FE.filters?.type ? (Object.keys(FE.filters.type) as string[]) : (Object.keys(FILTER_TYPE) as string[]);
const F_MEDIA: string[] = FE.filters?.media ? (Object.keys(FE.filters.media) as string[]) : (Object.keys(MEDIA_LEVEL) as string[]);
const F_MAT: string[] = FE.filters?.maturity ? (Object.keys(FE.filters.maturity) as string[]) : (Object.keys(MATURITY) as string[]);
const PLANTS = ["none", "lightly", "mid", "heavily"];
const vendorTanks = ((win?.STOCKING_DATA as any)?.tanks ?? []) as any[];
const tankList = vendorTanks.filter((t: any) => t && t.litres != null);

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function mkPlans(rnd: () => number, n: number, fl: any[]) {
  const out: { plants: string; filt: any; fish: any[] }[] = [];
  for (let i = 0; i < n; i++) {
    const plants = PLANTS[Math.floor(rnd() * PLANTS.length)] as string;
    const filt = {
      count: F_COUNT[Math.floor(rnd() * F_COUNT.length)],
      type: F_TYPE[Math.floor(rnd() * F_TYPE.length)],
      media: F_MEDIA[Math.floor(rnd() * F_MEDIA.length)],
      maturity: F_MAT[Math.floor(rnd() * F_MAT.length)],
    };
    const count = 1 + Math.floor(rnd() * 6); // 1–6 distinct species
    const chosen = new Set<number>();
    while (chosen.size < Math.min(count, fl.length)) chosen.add(Math.floor(rnd() * fl.length));
    const fish = Array.from(chosen).map((idx) => {
      const f = fl[idx];
      return { species: f.species ?? f.sci, qty: 1 + Math.floor(rnd() * 8), fish: f, isJuvenile: false as const };
    });
    out.push({ plants, filt, fish });
  }
  return out;
}

describe.skipIf(!V || !ENGINE || !fish.length || !tankList.length)("30-plan evaluate parity (metric + first 5 us)", () => {
  const rnd = mulberry32(33);
  const plans = mkPlans(rnd, 30, fish);
  it("runs", () => expect(plans.length).toBe(30));
  const FIXED_MS = Date.UTC(2026, 0, 1);
  plans.forEach((p, i) => {
    const t = tankList[i % tankList.length];
    it(`plan ${i}: ${t.litres}L metric`, () =>
      expect(evaluate(t, p.plants, p.filt, p.fish, "metric"), `${i}:metric`).toEqual(norm(V.evaluate(t, p.plants, p.filt, p.fish, "metric"))));
    if (i < 5)
      it(`plan ${i}: ${t.litres}L us`, () =>
        expect(evaluate(t, p.plants, p.filt, p.fish, "us"), `${i}:us`).toEqual(norm(V.evaluate(t, p.plants, p.filt, p.fish, "us"))));
    it(`plan ${i}: ${t.litres}L timeline`, () =>
      expect(timeline(p.fish, t, p.plants, p.filt, "metric", FIXED_MS), `${i}:timeline`)
        .toEqual(norm(V.timeline(p.fish, t, p.plants, p.filt, "metric", FIXED_MS))));
  });
});

describe.skipIf(!V || typeof (V as any).buildPlans !== "function" || typeof (V as any).timeline !== "function")("buildPlans + timeline parity (community, betta, shrimp)", () => {
  const bigTank = tankList.find((t: any) => (t.litres ?? 0) >= 400) ?? tankList[tankList.length - 1];
  const COM_FILT = { count: "one", type: "internal", media: "stock", maturity: "mature" };
  const mkOpts = (style: string) => ({
    style, tank: bigTank, extras: new Set<string>(), care: "any",
    water: undefined, plants: "lightly", variety: "balanced", units: "metric",
    filt: COM_FILT,
  });
  const communityPlans = buildPlans(mkOpts("community"));
  const bettaPlans = buildPlans(mkOpts("betta"));
  const shrimpPlans = buildPlans(mkOpts("shrimp"));

  it("community buildPlans matches", () =>
    expect(communityPlans, "community:buildPlans").toEqual(norm((V as any).buildPlans(mkOpts("community")))));
  it("betta buildPlans matches", () =>
    expect(bettaPlans, "betta:buildPlans").toEqual(norm((V as any).buildPlans(mkOpts("betta")))));
  it("shrimp buildPlans matches", () =>
    expect(shrimpPlans, "shrimp:buildPlans").toEqual(norm((V as any).buildPlans(mkOpts("shrimp")))));

  const comTank = tankList.find((t: any) => (t.litres ?? 0) >= 240) ?? bigTank;
  const startMs = Date.UTC(2026, 0, 1);
  communityPlans.slice(0, 3).forEach((p: any, j: number) => {
    it(`community${j} timeline matches`, () =>
      expect(timeline(p.stock, comTank, "lightly", COM_FILT, "metric", startMs), `community${j}:timeline`)
        .toEqual(norm((V as any).timeline(p.stock, comTank, "lightly", COM_FILT, "metric", startMs))));
    it(`community${j} planTitle matches`, () =>
      expect(planTitle(p, "community"), `community${j}:planTitle`).toBe((V as any).planTitle(p, "community")));
  });
});

describe.skipIf(!V || typeof (V as any).buildPlans !== "function")("buildPlans full option sweep", () => {
  const rnd = mulberry32(333);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const bySize = [...tankList].sort((a: any, b: any) => a.litres - b.litres);
  const TANKS3 = [bySize.find((t: any) => t.litres >= 40), bySize.find((t: any) => t.litres >= 120), bySize.find((t: any) => t.litres >= 300)];
  const EXTRA_IDS = (V as any).EXTRAS.map((e: any) => e[0]) as string[];
  const start = Date.UTC(2026, 0, 1);

  it("matches the vendor for all 168 style/tank/water combinations", () => {
    let plansSeen = 0;
    const styles = new Set<string>();
    for (const style of (V as any).STYLES.map((s: any) => s.id) as string[])
      for (const tank of TANKS3)
        for (const water of (V as any).WATERS.map((w: any) => w[0]) as string[]) {
          const extras = new Set(EXTRA_IDS.filter(() => rnd() < 0.3));
          const stock = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => {
            const f = pick(fish);
            return { species: f.species, qty: 1 + Math.floor(rnd() * 6), fish: f };
          });
          const o = () => ({
            style, tank, water, extras: new Set(extras), variety: pick(["simple", "balanced", "lots"]),
            care: pick(["any", "easy", "moderate"]), plants: pick(PLANTS),
            filt: { count: pick(F_COUNT), type: pick(F_TYPE), media: pick(F_MEDIA), maturity: pick(F_MAT) },
            units: "metric", stock, must: rnd() < 0.2 ? pick(fish).species : undefined,
          });
          const opts = o();
          const label = `${style}/${tank.litres}L/${water}`;
          const ours = buildPlans({ ...opts, extras: new Set(opts.extras) });
          const theirs = (V as any).buildPlans({ ...opts, extras: new Set(opts.extras) });
          expect(ours, label).toEqual(norm(theirs));
          for (const p of ours as any[]) {
            plansSeen++; styles.add(style);
            expect(planTitle(p, style), `${label} title`).toBe((V as any).planTitle(p, style));
            expect(timeline(p.stock, tank, opts.plants, opts.filt, "metric", start), `${label} timeline`)
              .toEqual(norm((V as any).timeline(p.stock, tank, opts.plants, opts.filt, "metric", start)));
          }
        }
    expect(plansSeen).toBeGreaterThan(100);
    expect(styles.size).toBe(14);
  }, 120_000); // 168 buildPlans runs per engine + timelines

  it("stageOf matches the vendor for every fish", () => {
    for (const f of fish) expect(stageOf(f), f.species).toBe((V as any).stageOf(f));
  });
});
