import { describe, it, expect } from "vitest";
import { buildReport, type ReportInput } from "./report";
import type { WaterReading } from "./types";

const reading = (over: Partial<WaterReading>): WaterReading => ({
  id: 1,
  tank_id: "t",
  date_iso: "2026-11-04",
  created_at: "2026-11-04T00:00:00Z",
  ammonia: null,
  nitrite: null,
  nitrate: null,
  ph: null,
  temperature: null,
  fish_count: 0,
  fish_deaths: 0,
  algae_level: 0,
  gh: null,
  kh: null,
  tds: null,
  phosphate: null,
  chlorine: null,
  conductivity: null,
  co2: null,
  iron: null,
  calcium: null,
  magnesium: null,
  copper: null,
  oxygen: null,
  salinity: null,
  iodine: null,
  ...over,
});

function baseInput(over: Partial<ReportInput> = {}): ReportInput {
  return {
    tank: { name: "Living Room", type: "Planted", litres: 200 },
    fish: [
      { name: "Discus", qty: 5, male: 2, female: 3 },
      { name: "Guppy", qty: 6, phMin: 7, phMax: 8, tempMinC: 22, tempMaxC: 26 },
    ],
    plants: [],
    latest: null,
    equipment: [{ name: "Heater", watts: 10, hours: 10 }],
    kwhPrice: 0.3,
    ...over,
  };
}

describe("buildReport", () => {
  it("builds the named sections in order and omits the empty ones", () => {
    const report = buildReport(
      baseInput({ latest: reading({ nitrite: 1 }) }),
      { includeCosts: false, includeFertiliser: false },
    );
    expect(report.map((s) => s.title)).toEqual([
      "Aquarium",
      "Fish and invertebrates",
      "Latest water test",
      "Equipment and power",
    ]);
  });

  it("shows the sexes on a fish row and notes the nitrite warning", () => {
    const report = buildReport(
      baseInput({ latest: reading({ nitrite: 1 }) }),
      { includeCosts: false, includeFertiliser: false },
    );
    const fish = report.find((s) => s.title === "Fish and invertebrates")!;
    expect(fish.rows.find((r) => r[0] === "Discus")![1]).toContain("♂ 2 · ♀ 3");

    expect(fish.rows.find((r) => r[0] === "Guppy")![1]).toContain("· pH 7-8 · 22-26 °C");

    const water = report.find((s) => s.title === "Latest water test")!;
    expect(water.notes ?? []).toContain(
      "Nitrite over 0.25 ppm may be dangerous for your fish.",
    );
  });

  it("sums yearly power and cost for the devices", () => {
    const report = buildReport(
      baseInput({ latest: reading({ nitrite: 1 }) }),
      { includeCosts: false, includeFertiliser: false },
    );
    const power = report.find((s) => s.title === "Equipment and power")!;
    expect(power.rows[power.rows.length - 1]).toEqual(["Power a year", "36.5 kWh · 10.95"]);
  });

  it("leaves out Costs when includeCosts is false, even with spend", () => {
    const report = buildReport(
      baseInput({
        spend: [
          { label: "Food", total: 12 },
          { label: "Fertiliser", total: 3.4 },
        ],
      }),
      { includeCosts: false, includeFertiliser: false },
    );
    expect(report.find((s) => s.title === "Costs")).toBeUndefined();
  });

  it("includes Costs and Fertiliser plans only when opted in", () => {
    const report = buildReport(
      baseInput({
        spend: [{ label: "Food", total: 12 }],
        plans: [{ recipe: "Basic", every: 7 }],
      }),
      { includeCosts: true, includeFertiliser: true },
    );
    const costs = report.find((s) => s.title === "Costs");
    expect(costs?.rows).toEqual([["Food", "12"]]);
    const plans = report.find((s) => s.title === "Fertiliser plans");
    expect(plans?.rows).toEqual([["Basic", "every 7 days"]]);
  });

  it("omits every empty section", () => {
    const report = buildReport(
      baseInput({ tank: { name: "" }, fish: [], plants: [], latest: null, equipment: [] }),
      { includeCosts: false, includeFertiliser: false },
    );
    expect(report).toEqual([]);
  });
});
