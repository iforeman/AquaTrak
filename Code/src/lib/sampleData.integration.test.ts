import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, getDb, __resetDb } from "./db";
import { loadSampleData, clearSampleData, sampleTankCount, statements } from "./sampleData";
import sampleSql from "../../scripts/seed/sample.sql?raw";

const count = async (sql: string) => {
  const db = await getDb();
  const [r] = await db.select<{ n: number }[]>(sql, []);
  return r!.n;
};

beforeAll(async () => {
  setDbForTests(makeTestDb());
  const db = await getDb();
  await db.execute("INSERT INTO suppliers (name, hidden, created_at, updated_at) VALUES ('My shop', 0, 'x', 'x')", []);
  await db.execute("INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding, created_at, updated_at) VALUES ('mine-1', 'My tank', 'rio_125_led', 'mid', 0, 0, 'x', 'x')", []);
  await db.execute("INSERT INTO tank_equipment (tank_id, category, name, condition, notes, created_at) VALUES ('mine-1', 'heater', 'My heater', 'good', '', 'x')", []);
  await db.execute("INSERT INTO my_species (kind, name, notes, created_at, updated_at) VALUES ('fish', 'My own fish', '', 'x', 'x')", []);
});
afterAll(() => __resetDb());

describe("sample data", () => {
  it("skips comments, BEGIN and COMMIT", () => {
    const list = statements(sampleSql);
    expect(list.some((s) => s === "BEGIN;" || s === "COMMIT;" || s.startsWith("--"))).toBe(false);
    expect(list.length).toBeGreaterThan(1000);
  });

  it("loads 8 aquariums, twice without duplicates, and keeps the user's own data", async () => {
    await loadSampleData();
    const readings = await count("SELECT COUNT(*) AS n FROM water_readings");
    await loadSampleData();
    expect(await sampleTankCount()).toBe(8);
    expect(await count("SELECT COUNT(*) AS n FROM water_readings")).toBe(readings);
    expect(await count("SELECT COUNT(*) AS n FROM tanks WHERE id = 'mine-1'")).toBe(1);
  });

  it("has 8 suppliers, every field filled, one hidden, each one used", async () => {
    expect(await count("SELECT COUNT(*) AS n FROM suppliers WHERE id < 0")).toBe(8);
    expect(await count("SELECT COUNT(*) AS n FROM suppliers WHERE id < 0 AND hidden = 1")).toBe(1);
    expect(await count("SELECT COUNT(*) AS n FROM suppliers WHERE id < 0 AND (address IS NULL OR city IS NULL OR phone IS NULL OR email IS NULL OR contact IS NULL OR notes IS NULL)")).toBe(0);
    const used = "SELECT supplier_id FROM stock UNION SELECT supplier_id FROM plant_stock UNION SELECT supplier_id FROM tank_equipment UNION SELECT supplier_id FROM tank_supplies UNION SELECT supplier_id FROM budget_entries UNION SELECT supplier_id FROM tanks";
    expect(await count(`SELECT COUNT(*) AS n FROM suppliers WHERE id < 0 AND id NOT IN (SELECT supplier_id FROM (${used}) WHERE supplier_id IS NOT NULL)`)).toBe(0);
  });

  it("a row the user adds after loading gets a normal (positive) id", async () => {
    const db = await getDb();
    await db.execute("INSERT INTO tank_equipment (tank_id, category, name, condition, notes, created_at) VALUES ('mine-1', 'light', 'My light', 'good', '', 'x')", []);
    expect(await count("SELECT MIN(id) AS n FROM tank_equipment WHERE name = 'My light'")).toBeGreaterThan(0);
  });

  it("clears only the sample", async () => {
    await clearSampleData();
    expect(await sampleTankCount()).toBe(0);
    expect(await count("SELECT COUNT(*) AS n FROM water_readings")).toBe(0);
    expect(await count("SELECT COUNT(*) AS n FROM tank_ledger_events")).toBe(0);
    expect(await count("SELECT COUNT(*) AS n FROM tank_equipment")).toBe(2); // My heater, My light
    expect(await count("SELECT COUNT(*) AS n FROM suppliers")).toBe(1);
    expect(await count("SELECT COUNT(*) AS n FROM my_species")).toBe(1);
    expect(await count("SELECT COUNT(*) AS n FROM tanks")).toBe(1);
  });
});
