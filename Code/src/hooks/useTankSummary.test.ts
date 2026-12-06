import { describe, it, expect } from "vitest";
import { summarise } from "./useTankSummary";
import type { WaterReading } from "../lib/types";

describe("summarise", () => {
  const today = "2026-10-30";

  const reading = (o: Partial<WaterReading> = {}): WaterReading => ({
    id: 1,
    tank_id: "tank-1",
    date_iso: "2026-10-30T00:00:00Z",
    created_at: "2026-10-30T00:00:00Z",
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
    ...o,
  });

  it("digests a populated tank", () => {
    const stock = {
      items: [
        { stock: { qty: 3 }, isJuvenile: false },
        { stock: { qty: 2 }, isJuvenile: true },
      ],
      ratio: 0.64,
    };
    const plants = [{ qty: 4 }, { qty: 1 }];
    const r0 = reading({ id: 1, date_iso: "2026-10-30T00:00:00Z" });
    const r1 = reading({ id: 2, date_iso: "2026-01-01T00:00:00Z" });
    const care = [{ next_due: "2026-10-01" }, { next_due: "2026-12-01" }];

    const s = summarise(stock, plants, [r0, r1], care, today);

    expect(s.fishSpecies).toBe(2);
    expect(s.fishTotal).toBe(5);
    expect(s.juveniles).toBe(1);
    expect(s.bioloadPct).toBe(64);
    expect(s.plantSpecies).toBe(2);
    expect(s.plantTotal).toBe(5);
    expect(s.readingsCount).toBe(2);
    expect(s.last).toEqual(r0);
    expect(s.dueCount).toBe(1);
  });

  it("counts care due today or earlier, ignores time parts and blank dates", () => {
    const care = [
      { next_due: today },
      { next_due: `${today}T23:59:00Z` },
      { next_due: "2026-10-31" },
      { next_due: "" },
    ];

    expect(summarise(undefined, [], [], care, today).dueCount).toBe(2);
  });

  it("returns zeroed summary with nulls when nothing is stocked", () => {
    const s = summarise(undefined, [], [], [], today);

    expect(s.fishSpecies).toBe(0);
    expect(s.fishTotal).toBe(0);
    expect(s.juveniles).toBe(0);
    expect(s.bioloadPct).toBeNull();
    expect(s.plantSpecies).toBe(0);
    expect(s.plantTotal).toBe(0);
    expect(s.readingsCount).toBe(0);
    expect(s.last).toBeNull();
    expect(s.dueCount).toBe(0);
  });
});
