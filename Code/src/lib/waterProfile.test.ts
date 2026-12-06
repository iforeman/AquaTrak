import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, __resetDb } from "./db";
import {
  DEFAULT_PROFILE,
  PROFILE_PARAMS,
  linearTrend,
  loadProfile,
  movingAverage,
  paramsOfTier,
  parseProfile,
  rangeText,
  saveProfile,
  summarize,
  targetStatus,
  targetText,
  toDisplay,
  fromDisplay,
  unitOf,
  yDomain,
} from "./waterProfile";
import { WATER_TEST_FIELDS } from "../components/water/WaterTestTable";

const C = { temp: "C", hardness: "dH" } as const;

describe("high-tech planted defaults", () => {
  it("Regular: CO2, pH, nitrate, phosphate, KH, ammonia, nitrite, temperature, TDS with the owner's ranges", () => {
    expect(paramsOfTier(DEFAULT_PROFILE, "regular")).toEqual(["co2", "ph", "nitrate", "phosphate", "kh", "ammonia", "nitrite", "temperature", "tds"]);
    const r = (p: keyof typeof DEFAULT_PROFILE) => [DEFAULT_PROFILE[p].min, DEFAULT_PROFILE[p].max];
    expect(r("co2")).toEqual([25, 35]);
    expect(r("ph")).toEqual([6.2, 6.8]);
    expect(r("nitrate")).toEqual([10, 25]);
    expect(r("phosphate")).toEqual([0.5, 2]);
    expect(r("kh")).toEqual([1, 6]);
    expect(r("ammonia")).toEqual([0, 0]);
    expect(r("nitrite")).toEqual([0, 0]);
    expect(r("temperature")).toEqual([22, 25]);
    expect(r("tds")).toEqual([120, 250]);
  });

  it("Ad-Hoc: GH, iron, conductivity with ranges; calcium, magnesium, copper, chlorine, oxygen, salinity, iodine kept", () => {
    expect(paramsOfTier(DEFAULT_PROFILE, "adhoc")).toEqual(["gh", "iron", "conductivity", "calcium", "magnesium", "copper", "chlorine", "oxygen", "salinity", "iodine"]);
    expect([DEFAULT_PROFILE.gh.min, DEFAULT_PROFILE.gh.max]).toEqual([4, 8]);
    expect([DEFAULT_PROFILE.iron.min, DEFAULT_PROFILE.iron.max]).toEqual([0.05, 0.2]);
    expect([DEFAULT_PROFILE.conductivity.min, DEFAULT_PROFILE.conductivity.max]).toEqual([200, 400]);
    expect([DEFAULT_PROFILE.oxygen.min, DEFAULT_PROFILE.oxygen.max]).toEqual([6, 20]);
    expect(DEFAULT_PROFILE.calcium.min).toBeNull();
    expect(paramsOfTier(DEFAULT_PROFILE, "hidden")).toEqual([]);
  });

  it("covers every Water Test field exactly once", () => {
    expect([...PROFILE_PARAMS].sort()).toEqual([...WATER_TEST_FIELDS].sort());
  });
});

describe("parseProfile", () => {
  it("merges a saved profile over the defaults and drops junk per parameter", () => {
    const p = parseProfile(JSON.stringify({ gh: { tier: "regular", min: 5, max: 7 }, ph: { tier: "nonsense" }, iron: { tier: "hidden", min: null } }));
    expect(p.gh).toEqual({ tier: "regular", min: 5, max: 7 });
    expect(p.ph).toEqual(DEFAULT_PROFILE.ph);
    expect(p.iron).toEqual({ tier: "hidden", min: null, max: 0.2 });
    expect(parseProfile("not json")).toEqual(DEFAULT_PROFILE);
  });
});

describe("saved per tank", () => {
  beforeAll(() => setDbForTests(makeTestDb()));
  afterAll(() => __resetDb());
  it("loads the defaults for a new tank and keeps each tank's own changes", async () => {
    expect(await loadProfile("t1")).toEqual(DEFAULT_PROFILE);
    await saveProfile("t1", { ...DEFAULT_PROFILE, nitrate: { tier: "regular", min: 5, max: 15 } });
    expect((await loadProfile("t1")).nitrate).toEqual({ tier: "regular", min: 5, max: 15 });
    expect((await loadProfile("t2")).nitrate).toEqual(DEFAULT_PROFILE.nitrate);
  });
});

describe("targets", () => {
  it("targetStatus: low / ok / high, null with no target", () => {
    expect(targetStatus({ min: 10, max: 25 }, 9.9)).toBe("low");
    expect(targetStatus({ min: 10, max: 25 }, 10)).toBe("ok");
    expect(targetStatus({ min: 10, max: 25 }, 25.1)).toBe("high");
    expect(targetStatus({ min: 0, max: 0 }, 0.25)).toBe("high");
    expect(targetStatus({ min: null, max: null }, 3)).toBeNull();
    expect(targetStatus({ min: 6, max: null }, 7)).toBe("ok");
  });

  it("rangeText and targetText in the user's units", () => {
    expect(rangeText(10, 25)).toBe("10–25");
    expect(rangeText(0, 0)).toBe("0");
    expect(rangeText(null, null)).toBe("");
    expect(rangeText(6, null)).toBe("≥ 6");
    expect(targetText("nitrate", DEFAULT_PROFILE.nitrate, C)).toBe("Target: 10–25 ppm");
    expect(targetText("ph", DEFAULT_PROFILE.ph, C)).toBe("Target: 6.2–6.8");
    expect(targetText("temperature", DEFAULT_PROFILE.temperature, { temp: "F", hardness: "dH" })).toBe("Target: 71.6–77 °F");
    expect(targetText("calcium", DEFAULT_PROFILE.calcium, C)).toBe("");
  });

  it("converts temperature and hardness both ways", () => {
    expect(toDisplay("temperature", 25, { temp: "F", hardness: "dH" })).toBe(77);
    expect(fromDisplay("temperature", 77, { temp: "F", hardness: "dH" })).toBe(25);
    expect(toDisplay("kh", 1, { temp: "C", hardness: "ppm" })).toBe(17.85);
    expect(unitOf("kh", C)).toBe("°KH");
    expect(unitOf("kh", { temp: "C", hardness: "ppm" })).toBe("ppm");
    expect(unitOf("ph", C)).toBe("");
  });
});

describe("trend maths", () => {
  it("movingAverage is a trailing 3-point mean", () => {
    expect(movingAverage([3, 6, 9, 12])).toEqual([3, 4.5, 6, 9]);
  });

  it("linearTrend fits a straight line", () => {
    expect(linearTrend([0, 1, 2], [1, 3, 5])).toEqual([1, 3, 5]);
    expect(linearTrend([0, 1, 2, 3], [2, 2, 2, 2])).toEqual([2, 2, 2, 2]);
    expect(linearTrend([0], [4])).toEqual([4]);
  });

  it("yDomain keeps a flat 0 ppm ammonia still, inside a padded domain that covers the target", () => {
    const [lo, hi] = yDomain([0, 0, 0, 0], 0, 0);
    expect(lo).toBe(0);
    expect(hi).toBeGreaterThanOrEqual(0.5);
    const [a, b] = yDomain([18, 20, 22], 10, 25);
    expect(a).toBeLessThan(10);
    expect(b).toBeGreaterThan(25);
    expect(yDomain([], null, null)).toEqual([0, 1]);
  });

  it("summarize: min, max, average, net change and % in target", () => {
    expect(summarize([20, 30, 10, 22], { min: 10, max: 25 })).toEqual({ min: 10, max: 30, avg: 20.5, change: 2, inRangePct: 75 });
    expect(summarize([1], { min: null, max: null })?.inRangePct).toBeNull();
    expect(summarize([], { min: 1, max: 2 })).toBeNull();
  });
});
