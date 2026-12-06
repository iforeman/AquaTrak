import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, getDb, __resetDb } from "./db";
import { tanksRepo } from "./repos/tanks";
import { readingsRepo } from "./repos/readings";
import { careRepo } from "./repos/care";
import { ledgerRepo } from "./repos/ledger";
import { plantStockRepo } from "./repos/plantStock";
import { loadTankLoad } from "./tankLoad";
import { fishCatalog, plantCatalog } from "./catalog";
import { resolveFiltrationMultiplier } from "./filtration";
import sampleSql from "../../scripts/seed/sample.sql?raw";
import { PICKER_TYPES } from "./equipmentTypes";

const TABLES = ["tanks", "stock", "plant_stock", "custom_kits", "water_readings", "care_tasks",
  "tank_equipment", "tank_supplies", "tank_ledger_events", "suppliers", "removals"];

const EMPTY_BY_DESIGN = new Set(["tank_equipment.tank_id", "tank_equipment.store", "tank_supplies.tank_id"]);

let loadedAt = 0;
beforeAll(async () => {
  loadedAt = Date.now();
  setDbForTests(makeTestDb());
  const db = await getDb();
  for (const line of sampleSql.split("\n")) {
    const s = line.trim();
    if (s && !s.startsWith("--")) await db.execute(s, []);
  }
});
afterAll(() => __resetDb());

describe("sample seed", () => {
  it("fills every column of every tank table (no NULLs, no empty tables)", async () => {
    const db = await getDb();
    for (const t of TABLES) {
      const cols = await db.select<{ name: string }[]>(`PRAGMA table_info(${t})`, []);
      const [{ n }] = (await db.select<{ n: number }[]>(`SELECT COUNT(*) AS n FROM ${t}`, [])) as [{ n: number }];
      expect(n, `${t} rows`).toBeGreaterThan(0);
      for (const { name } of cols) {
        if (EMPTY_BY_DESIGN.has(`${t}.${name}`)) continue;
        const [{ nulls }] = (await db.select<{ nulls: number }[]>(`SELECT COUNT(*) AS nulls FROM ${t} WHERE "${name}" IS NULL`, [])) as [{ nulls: number }];
        expect(nulls, `${t}.${name}`).toBe(0);
      }
    }
  });

  it("creates 8 tanks (display, breeding, quarantine), each with bioload, 6 months of tests, care and a logbook", async () => {
    const tanks = await tanksRepo.list();
    expect(tanks).toHaveLength(8);
    expect(tanks.filter((t) => t.is_breeding).length).toBe(3);
    expect(tanks.filter((t) => t.is_quarantine).length).toBe(1);
    for (const t of tanks) {
      const load = await loadTankLoad(t.id);
      expect(load.max, `${t.name} max`).toBeGreaterThan(0); // kit (incl. the custom kits) resolves
      expect(load.ratio, `${t.name} ratio`).toBeGreaterThan(0);
      const readings = await readingsRepo.listByTank(t.id);
      expect(readings.length, `${t.name} readings`).toBeGreaterThanOrEqual(20);
      expect((await careRepo.listByTank(t.id)).length).toBeGreaterThanOrEqual(4);
      expect((await ledgerRepo.listByTank(t.id)).length).toBeGreaterThan(20);
      expect(Number.isFinite(resolveFiltrationMultiplier(100, await tanksRepo.getFiltration(t.id)))).toBe(true);
    }
  });

  it("spans six months and covers every equipment type, the Storeroom and the Pantry", async () => {
    const db = await getDb();
    const [{ oldest }] = (await db.select<{ oldest: string }[]>("SELECT MIN(date_iso) AS oldest FROM water_readings", [])) as [{ oldest: string }];
    expect((loadedAt - Date.parse(oldest)) / 86400000).toBeGreaterThan(170);
    const cats = (await db.select<{ category: string }[]>("SELECT DISTINCT category FROM tank_equipment", [])).map((r) => r.category);
    for (const k of PICKER_TYPES.map((x) => x.key)) expect(cats, k).toContain(k);
    const stores = await db.select<{ store: string }[]>("SELECT DISTINCT store FROM tank_equipment WHERE tank_id IS NULL", []);
    expect(stores.map((r) => r.store).sort()).toEqual(["pantry", "storeroom"]);
    for (const t of ["budget_entries", "fert_plans", "fert_recipes", "scapes", "tap_readings", "strip_kits", "my_species", "removals"]) {
      const [{ n }] = (await db.select<{ n: number }[]>(`SELECT COUNT(*) AS n FROM ${t}`, [])) as [{ n: number }];
      expect(n, t).toBeGreaterThan(0);
    }
  });

  it("only uses species and plants that exist in the catalogue", async () => {
    const fish = new Set((await fishCatalog()).map((f) => f.species));
    const plants = new Set((await plantCatalog()).map((p) => p.name));
    const db = await getDb();
    for (const { fish_id } of await db.select<{ fish_id: string }[]>("SELECT fish_id FROM stock", [])) {
      expect(fish.has(fish_id), fish_id).toBe(true);
    }
    for (const t of await tanksRepo.list()) {
      for (const p of await plantStockRepo.listByTank(t.id)) expect(plants.has(p.plant_id), p.plant_id).toBe(true);
    }
  });

  it("has overdue and upcoming care so reminders have something to show", async () => {
    const today = new Date(loadedAt).toISOString().slice(0, 10);
    expect((await careRepo.listDue(today)).length).toBeGreaterThanOrEqual(8); // an overdue water change per tank, and daily tasks
  });
});
