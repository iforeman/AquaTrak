import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, getDb, __resetDb } from "./db";
import { tankInsights, type TankInsightsInput, type OpIssue, type TankInsights } from "./insights";
import { loadTankLoad, type LoadedTank } from "./tankLoad";
import { readingsRepo } from "./repos/readings";
import { careRepo } from "./repos/care";
import type { WaterReading, CareTask, TankSupply } from "./types";
import sampleSql from "../../scripts/seed/sample.sql?raw";

const TANK = "seed-community-125";

const NOW = new Date("2026-06-15T12:00:00Z"); // today = "2026-06-15"

let loaded: LoadedTank;
let seedReadings: WaterReading[];
let seedCare: CareTask[];

beforeAll(async () => {
  setDbForTests(makeTestDb());
  const db = await getDb();
  for (const line of sampleSql.split("\n")) {
    const s = line.trim();
    if (s && !s.startsWith("--")) await db.execute(s, []);
  }
  loaded = await loadTankLoad(TANK);
  seedReadings = await readingsRepo.listByTank(TANK);
  seedCare = await careRepo.listByTank(TANK);
});
afterAll(() => __resetDb());

function mkReading(over: Partial<WaterReading> = {}): WaterReading {
  return {
    id: 1,
    tank_id: TANK,
    date_iso: "2026-06-15",
    created_at: "2026-06-15T12:00:00Z",
    ammonia: 0,
    nitrite: 0,
    nitrate: 0,
    ph: 7,
    temperature: 25,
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
  };
}

function mkTask(over: Partial<CareTask> = {}): CareTask {
  return {
    id: 1,
    tank_id: TANK,
    task: "Water change",
    frequency: "Weekly",
    interval_days: 7,
    priority: "normal",
    notes: "",
    size_band: "",
    created_at: "2026-06-01T00:00:00Z",
    next_due: "2026-06-18",
    notification_base_id: 0,
    notification_count: 0,
    ...over,
  };
}

function run(over: Partial<TankInsightsInput> = {}): TankInsights {
  return tankInsights({
    loaded,
    readings: [],
    careTasks: [],
    now: NOW,
    ...over,
  });
}

function findOp(ops: OpIssue[], level?: "warn" | "bad", needle?: string): OpIssue | undefined {
  return ops.find((o) =>
    (level ? o.level === level : true) && (needle ? o.text.includes(needle) : true));
}

describe("tankInsights — ops: (1) stale reading", () => {
  it("warns when the newest reading is older than 7 days", () => {
    const { ops } = run({ readings: [mkReading({ date_iso: "2026-06-01" })], now: NOW });
    expect(findOp(ops, "warn", "No water test")).toBeDefined();
  });

  it("does not warn when a reading was logged within the window", () => {
    const { ops } = run({ readings: [mkReading({ date_iso: "2026-06-13" })], now: NOW });
    expect(findOp(ops, "warn", "No water test")).toBeUndefined();
  });

  it("does not warn when there are multiple recent readings", () => {
    const { ops } = run({
      readings: [mkReading({ date_iso: "2026-06-01" }), mkReading({ date_iso: "2026-06-14" })],
      now: NOW,
    });
    expect(findOp(ops, "warn", "No water test")).toBeUndefined();
  });
});

describe("tankInsights — ops: (2) latest reading toxic", () => {
  it("marks bad when the latest reading shows ammonia", () => {
    const { ops } = run({ readings: [mkReading({ date_iso: "2026-06-15", ammonia: 0.5, nitrite: 0, ph: null })] });
    const bad = findOp(ops, "bad");
    expect(bad).toBeDefined();
    expect(bad?.text).toContain("ammonia 0.5 ppm");
  });

  it("uses free NH3: 0.5 ppm at pH 7 / 25 C is only a warn, at pH 8.2 / 28 C it is bad", () => {
    const low = run({ readings: [mkReading({ ammonia: 0.5, ph: 7, temperature: 25 })] }).ops;
    expect(findOp(low, "bad")).toBeUndefined();
    expect(findOp(low, "warn", "free NH3")).toBeDefined();
    const high = run({ readings: [mkReading({ ammonia: 0.5, ph: 8.2, temperature: 28 })] }).ops;
    expect(findOp(high, "bad")?.text).toContain("free NH3");
  });

  it("marks bad when the latest reading shows nitrite", () => {
    const { ops } = run({ readings: [mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0.25 })] });
    const bad = findOp(ops, "bad");
    expect(bad).toBeDefined();
    expect(bad?.text).toContain("nitrite 0.25 ppm");
  });

  it("does not mark bad when the latest reading is clean", () => {
    const { ops } = run({ readings: [mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0 })] });
    expect(findOp(ops, "bad")).toBeUndefined();
  });

  it("is LATEST-based: an old toxic reading is ignored once a newer one is clean", () => {
    const { ops } = run({
      readings: [
        mkReading({ id: 1, date_iso: "2026-06-10", ammonia: 1.0 }),
        mkReading({ id: 2, date_iso: "2026-06-14", ammonia: 0, nitrite: 0 }),
      ],
    });
    expect(findOp(ops, "bad")).toBeUndefined();
  });

  it("reports a lone old toxic reading as bad", () => {
    const { ops } = run({ readings: [mkReading({ date_iso: "2026-06-10", ammonia: 1.0, ph: null })] });
    expect(findOp(ops, "bad")).toBeDefined();
  });
});

describe("tankInsights — ops: (3) overdue care", () => {
  it("warns when a care task is overdue (next_due before today)", () => {
    const { ops } = run({
      readings: [mkReading({ date_iso: "2026-06-15" })],
      careTasks: [mkTask({ next_due: "2026-06-10" })],
      now: NOW,
    });
    const warn = findOp(ops, "warn", "Overdue care");
    expect(warn).toBeDefined();
    expect(warn?.text).toContain("1 task");
  });

  it("counts every overdue task", () => {
    const { ops } = run({
      readings: [mkReading({ date_iso: "2026-06-15" })],
      careTasks: [mkTask({ id: 1, task: "Water change", next_due: "2026-06-10" }),
        mkTask({ id: 2, task: "Trim plants", next_due: "2026-06-12" })],
      now: NOW,
    });
    const warn = findOp(ops, "warn", "Overdue care");
    expect(warn).toBeDefined();
    expect(warn?.text).toContain("2 tasks");
    expect(warn?.text).toContain("Water change");
    expect(warn?.text).toContain("Trim plants");
  });

  it("does not warn when the task is still upcoming (next_due after today)", () => {
    const { ops } = run({
      readings: [mkReading({ date_iso: "2026-06-15" })],
      careTasks: [mkTask({ next_due: "2026-06-18" })],
      now: NOW,
    });
    expect(findOp(ops, "warn", "Overdue care")).toBeUndefined();
  });
});

describe("tankInsights — ops: (5) expired supplies (T42)", () => {
  const mkSupply = (over: Partial<TankSupply> = {}): TankSupply => ({
    id: 1, tank_id: TANK, category: "food", product_name: "Flakes", opened_date_iso: null,
    expiry_date_iso: null, price_paid: null, notes: "", created_at: "2026-06-01T00:00:00Z",
    is_archived: 0, supplier_id: null, source_url: null, expense_category_id: null,
    quantity_left: null, quantity_unit: null, in_stock: 1, ...over,
  });

  it("warns once per expired supply and not for fresh ones", () => {
    const { ops } = run({
      supplies: [
        mkSupply({ id: 1, product_name: "Old flakes", expiry_date_iso: "2026-06-01" }),
        mkSupply({ id: 2, product_name: "Fresh pellets", expiry_date_iso: "2027-01-01" }),
      ],
    });
    expect(ops.filter((o) => o.text.includes("has expired"))).toHaveLength(1);
    expect(findOp(ops, "warn", "Old flakes has expired")).toBeDefined();
  });

  it("adds no supply warning when no supplies are passed", () => {
    expect(findOp(run().ops, "warn", "has expired")).toBeUndefined();
  });
});

describe("tankInsights — e2e (seed-backed)", () => {
  it("assembles a bottleneck and a non-empty engine for a real seated tank", () => {
    const result = tankInsights({
      loaded,
      readings: seedReadings,
      careTasks: seedCare,
      now: new Date(),
    });
    expect(result.bottleneck).toBeDefined();
    expect(result.bottleneck.factor).toBeTypeOf("string");
    expect(result.engine.length).toBeGreaterThan(0);
    expect(result.ops.some((o) => o.text.startsWith("No water test"))).toBe(false);
    expect(result.ops.filter((o) => o.text.startsWith("Overdue care"))).toHaveLength(1);
    expect(result.careEstimate?.explanation).not.toMatch(/</);
    expect(result.careEstimate?.explanation).toMatch(/nitrate tests/);
    expect(["bottleneck", "zoneBalance", "cleanupCrew", "engine", "ops"].every(
      (k) => (result as unknown as Record<string, unknown>)[k] !== undefined,
    )).toBe(true);
  });
});
