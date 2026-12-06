import { describe, it, expect } from "vitest";
import { stockChecks, kitChecks } from "./insights";
import type { FishSpecies } from "./catalog";
import type { WaterReading } from "./types";
import fishJson from "../data/vendor/fish.json";

const ALL = fishJson as unknown as FishSpecies[];
const sp = (n: string) => {
  const f = ALL.find((x) => x.name === n);
  if (!f) throw new Error(`no species ${n}`);
  return f;
};
const NOW = Date.UTC(2026, 11, 2);
const reading = (over: Partial<WaterReading>) => ({ date_iso: "2026-11-01", temperature: null, ph: null, gh: null, kh: null, copper: null, ...over }) as WaterReading;
const texts = (...a: Parameters<typeof stockChecks>) => stockChecks(...a).map((o) => o.text);

describe("stockChecks", () => {
  it("warns about sensitive species in a tank under 90 days old", () => {
    const t = texts([sp("Crystal Red Shrimp"), sp("Neon Tetra"), sp("Amano Shrimp")], null, { setupDate: "2026-11-02" }, NOW);
    expect(t).toEqual(["The tank was set up 30 days ago. Crystal Red Shrimp do best in a tank that has run for at least 3 months."]);
  });

  it("says nothing about a mature tank or hardy species", () => {
    expect(texts([sp("Crystal Red Shrimp")], null, { setupDate: "2026-08-01" }, NOW)).toEqual([]);
    expect(texts([sp("Neon Tetra")], null, { setupDate: "2026-11-30" }, NOW)).toEqual([]);
  });

  it("flags species too long for the tank, with a stricter rule for open-water shoalers", () => {
    const t = texts([sp("Oscar"), sp("Tinfoil Barb"), sp("Neon Tetra")], null, { lengthCm: 150 }, NOW);
    expect(t).toHaveLength(1);
    expect(t[0]).toContain("Tinfoil Barb (35 cm adult)"); // 6 × 35 = 210 cm
    expect(t[0]).not.toContain("Oscar"); // 4 × 35 = 140 cm
    expect(t[0]).not.toContain("Neon");
  });

  it("flags readings outside a species' range, using keeping-guide hardness", () => {
    const t = texts([sp("Neon Tetra"), sp("Crystal Red Shrimp")], reading({ temperature: 27, ph: 7.2, gh: 12 }), undefined, NOW);
    expect(t.some((x) => x.startsWith("Temperature"))).toBe(true); // shrimp max 26 °C
    expect(t.find((x) => x.startsWith("pH"))).toContain("Crystal Red Shrimp");
    expect(t.find((x) => x.startsWith("pH"))).not.toContain("Neon");
    expect(t.find((x) => x.startsWith("GH"))).toContain("Crystal Red Shrimp");
  });

  it("returns nothing for an empty tank", () => {
    expect(stockChecks([], reading({ temperature: 40 }), { setupDate: "2026-12-01", lengthCm: 10 }, NOW)).toEqual([]);
  });
});

describe("kitChecks", () => {
  const eq = (category: string, specs: object, name = category) =>
    ({ category, name, specs_json: JSON.stringify(specs), last_serviced_iso: null, purchase_date_iso: null, created_at: "" });
  const run = (over: Partial<Parameters<typeof kitChecks>[0]>) =>
    kitChecks({ fish: [sp("Neon Tetra")], litres: 100, ratio: 0.5, equipment: [], latest: null, readings: [], purchases: [], nowMs: NOW, ...over }).map((o) => o.text);

  it("suggests an air stone when warm or heavily stocked with no air pump or sponge filter", () => {
    expect(run({ latest: reading({ temperature: 28 }) })[0]).toContain("At 28 °C");
    expect(run({ ratio: 0.9 })[0]).toContain("heavily stocked");
    expect(run({ ratio: 0.9, equipment: [eq("air", {})] })).toEqual([]);
    expect(run({ ratio: 0.9, equipment: [eq("filter", { filter_type: "Sponge" })] })).toEqual([]);
    expect(run({ latest: reading({ temperature: 27 }) })).toEqual([]);
    expect(run({ ratio: 0.9, equipment: undefined })).toEqual([]); // equipment not loaded: no guess
  });

  it("warns when the filters' rated flow is under 4× the volume", () => {
    expect(run({ equipment: [eq("filter", { flow_lph: 250 }), eq("filter", { flow_lph: 100 })] })).toEqual([
      "The filters are rated at 350 L/h, 3.5× the tank volume an hour. Aim for 4–6× (400–600 L/h).",
    ]);
    expect(run({ equipment: [eq("filter", { flow_lph: 400 })] })).toEqual([]);
    expect(run({ equipment: [eq("filter", {})] })).toEqual([]); // no flow given
  });

  it("names the invertebrates at risk from copper", () => {
    const t = run({ fish: [sp("Neon Tetra"), sp("Cherry Shrimp")], latest: reading({ copper: 0.1 }) });
    expect(t).toEqual(["Copper 0.1 ppm in the latest reading will harm Cherry Shrimp. Change water and check medications and old pipes."]);
    expect(run({ latest: reading({ copper: 0.1 }) })).toEqual([]); // no invertebrates
  });

  it("asks for 2–3 weeks between additions and a test after one", () => {
    const t = run({ purchases: ["2026-11-20", null, "2026-11-28T10:00:00"] });
    expect(t).toEqual(["Fish were added 4 days ago. Wait 2–3 weeks before adding more so the filter can catch up, and test ammonia and nitrite — there's no reading since."]);
    const tested = run({ purchases: ["2026-11-28"], readings: [reading({ date_iso: "2026-11-29" })] });
    expect(tested[0]).toMatch(/catch up\.$/);
    expect(run({ purchases: ["2026-11-01"] })).toEqual([]);
  });

  it("warns about lights on more than 10 hours", () => {
    expect(run({ equipment: [eq("light", { photoperiod_h: 12 }, "LED bar")] })).toEqual(["LED bar runs 12 hours a day. 6–10 hours suits most tanks; longer feeds algae."]);
    expect(run({ equipment: [eq("light", { photoperiod_h: 8 })] })).toEqual([]);
  });
});
