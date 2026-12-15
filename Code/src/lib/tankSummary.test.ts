import { describe, it, expect } from "vitest";
import { summariseTank, totals, weekCounts, type TankSummary } from "./tankSummary";
import type { LoadedTank } from "./tankLoad";
import type { CareTask, Tank, WaterReading } from "./types";

const now = new Date(2026, 11, 15, 10, 0, 0);

function summary(over: Partial<TankSummary>): TankSummary {
  return {
    id: "a", name: "A", litres: 100, type: null, ratio: 0, temperature: null, ph: null,
    act: 0, check: 0, info: 0, alerts: [], next: null, fish: 0, species: 0, dueNow: 0, dueDates: [],
    ...over,
  };
}

describe("weekCounts", () => {
  it("puts overdue on today and spreads the rest", () => {
    const week = weekCounts(["2026-12-10", "2026-12-15", "2026-12-17", "2026-12-17", "2027-01-30"], now);
    expect(week).toHaveLength(7);
    expect(week[0]).toEqual({ day: "Tue", date: "2026-12-15", n: 2 });
    expect(week[2]).toEqual({ day: "Thu", date: "2026-12-17", n: 2 });
    expect(week.reduce((s, d) => s + d.n, 0)).toBe(4);
  });
});

describe("totals", () => {
  it("adds up", () => {
    const t = totals([
      summary({ litres: 100, fish: 5, species: 2, dueNow: 1, act: 1, check: 2, info: 3 }),
      summary({ litres: null, fish: 3, species: 1, dueNow: 2, act: 0, check: 1, info: 1 }),
    ]);
    expect(t).toEqual({ tanks: 2, litres: 100, fish: 8, species: 3, dueNow: 3, act: 1, check: 3, info: 4 });
  });
});

describe("summariseTank", () => {
  it("picks latest reading, earliest task and dueNow", () => {
    const tank = { id: "t1", name: "Main", vol_total_litres: 200, tank_type: "Freshwater" } as Tank;
    const loaded = {
      ratio: 0.5, litres: 200, plants: "none", filtrationMultiplier: 1, items: [], base: 0, max: 0, current: 0,
      stock: [{ species: "x", qty: 4, juvenile: false, fish: {} }, { species: "y", qty: 2, juvenile: false, fish: {} }],
    } as unknown as LoadedTank;
    const readings = [
      { id: 1, tank_id: "t1", date_iso: "2026-12-01", temperature: 20, ph: 7.5 },
      { id: 2, tank_id: "t1", date_iso: "2026-12-10", temperature: 25, ph: 6.8 },
    ] as unknown as WaterReading[];
    const careTasks = [
      { id: 1, tank_id: "t1", task: "Later", next_due: "2026-12-20" },
      { id: 2, tank_id: "t1", task: "Water change", next_due: "2026-12-14" },
      { id: 3, tank_id: "t1", task: "Filter", next_due: "2026-12-15" },
    ] as unknown as CareTask[];
    const s = summariseTank({ tank, loaded, readings, careTasks, equipment: [], now });
    expect(s.temperature).toBe(25);
    expect(s.ph).toBe(6.8);
    expect(s.next).toEqual({ task: "Water change", due: "2026-12-14" });
    expect(s.dueNow).toBe(2);
    expect(s.dueDates).toHaveLength(3);
    expect(s.fish).toBe(6);
    expect(s.species).toBe(2);
    expect(s.litres).toBe(200);
  });
});
