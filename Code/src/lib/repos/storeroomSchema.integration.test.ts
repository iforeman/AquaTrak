import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, getDb, __resetDb } from "../db";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("Storeroom and Pantry schema (migration 0014)", () => {
  it("accepts an equipment row with tank_id NULL (the Storeroom)", async () => {
    const db = await getDb();
    await db.execute(
      `INSERT INTO tank_equipment
         (tank_id, category, name, condition, notes, created_at)
       VALUES (NULL, 'tools', 'Nets and siphons', 'new', '', $1)`,
      [new Date().toISOString()],
    );
    const rows = await db.select<{ id: number; tank_id: string | null }[]>(
      `SELECT id, tank_id FROM tank_equipment WHERE tank_id IS NULL`,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]!.tank_id).toBeNull();
  });

  it("accepts a supply row with tank_id NULL (the Pantry)", async () => {
    const db = await getDb();
    await db.execute(
      `INSERT INTO tank_supplies
         (tank_id, category, product_name, notes, created_at)
       VALUES (NULL, 'food', 'Micro pellets', '', $1)`,
      [new Date().toISOString()],
    );
    const rows = await db.select<{ id: number; tank_id: string | null }[]>(
      `SELECT id, tank_id FROM tank_supplies WHERE tank_id IS NULL`,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]!.tank_id).toBeNull();
  });

  it("defaults a new supply's in_stock to 1", async () => {
    const db = await getDb();
    await db.execute(
      `INSERT INTO tank_supplies
         (tank_id, category, product_name, notes, created_at)
       VALUES (NULL, 'treatment', 'Water conditioner', '', $1)`,
      [new Date().toISOString()],
    );
    const [{ in_stock }] = (await db.select<{ in_stock: number }[]>(
      `SELECT in_stock FROM tank_supplies`,
    )) as [{ in_stock: number }];

    expect(in_stock).toBe(1);
  });
});
