import { describe, it, expect } from "vitest";
import { filterByRange, averages } from "./readingRange";
import { WaterReading } from "./types";

const makeReading = (over: Partial<WaterReading> = {}): WaterReading => ({
  id: 1,
  tank_id: "tank-1",
  date_iso: "2026-01-10",
  created_at: "2026-01-10T00:00:00.000Z",
  ammonia: 0,
  nitrite: 0,
  nitrate: 0,
  ph: 7,
  temperature: 24,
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

const now = new Date("2026-01-16T00:00:00Z");

describe("filterByRange", () => {
  it("'all' returns the same array unchanged", () => {
    const readings = [
      makeReading({ id: 1, date_iso: "2025-01-01" }),
      makeReading({ id: 2, date_iso: "2024-06-01" }),
      makeReading({ id: 3, date_iso: "2026-01-16" }),
    ];
    expect(filterByRange(readings, "all", now)).toBe(readings);
  });

  it("'week' keeps readings within 7 days, boundary inclusive", () => {
    const readings = [
      makeReading({ id: 1, date_iso: "2026-01-15" }), // 1 day old  -> kept
      makeReading({ id: 2, date_iso: "2026-01-09" }), // exactly 7  -> kept
      makeReading({ id: 3, date_iso: "2026-01-08" }), // 8 days      -> dropped
      makeReading({ id: 4, date_iso: "2025-12-31" }), // older       -> dropped
    ];
    expect(filterByRange(readings, "week", now).map(r => r.id)).toEqual([1, 2]);
  });

  it("'month' keeps readings within 30 days, boundary inclusive", () => {
    const readings = [
      makeReading({ id: 1, date_iso: "2026-01-10" }),   // 6 days  -> kept
      makeReading({ id: 2, date_iso: "2025-12-17" }),   // exactly 30 -> kept
      makeReading({ id: 3, date_iso: "2025-12-16" }),   // 31 days  -> dropped
      makeReading({ id: 4, date_iso: "2025-11-01" }),   // older    -> dropped
    ];
    expect(filterByRange(readings, "month", now).map(r => r.id)).toEqual([1, 2]);
  });

  it("drops nothing outside the window for an empty set", () => {
    expect(filterByRange([], "week", now)).toEqual([]);
    expect(filterByRange([], "month", now)).toEqual([]);
  });
});

describe("averages", () => {
  it("averages the mean of each param over non-null values, rounded to 2 decimals", () => {
    const out = averages(
      [makeReading({ id: 1, ph: 7 }), makeReading({ id: 2, ph: 7.5 })],
      ["ph"],
    );
    expect(out.ph).toBe(7.25);
  });

  it("is null for a parameter with no numeric value", () => {
    const out = averages([makeReading({ id: 1, ph: 7 })], ["phosphate"]);
    expect(out.phosphate).toBeNull();
  });
});
