import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, getDb, __resetDb } from "./db";
import migration0015 from "../../src-tauri/migrations/0015_catalogue_kits.sql?raw";
import tanksJson from "../../src/data/vendor/tanks.json?raw";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const stmts = migration0015
  .split("\n")
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("--"));

const tanks = JSON.parse(tanksJson) as { id: string; litres: number }[];
const rioLitres = tanks.find((t) => t.id === "rio_125_led")!.litres;

async function applyMigration(): Promise<void> {
  const db = await getDb();
  for (const stmt of stmts) await db.execute(stmt);
}

describe("catalogue kits to custom kits (migration 0015)", () => {
  it("materialises a used catalogue kit and backfills the tank shape", async () => {
    const db = await getDb();
    await db.execute(
      `INSERT INTO tanks
         (id, name, tank_kit_id, plants, is_quarantine, is_breeding, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      ["tank-rio", "Rio 125", "rio_125_led", "[]", 0, 0, "2026-01-01", "2026-01-01"],
    );

    await applyMigration();
    await applyMigration(); // a second pass must be a no-op (INSERT OR IGNORE + COALESCE)

    const kit = await db.select<{ litres: number }[]>(
      "SELECT litres FROM custom_kits WHERE kit_id = $1",
      ["rio_125_led"],
    );
    expect(kit).toHaveLength(1);
    expect(kit[0]!.litres).toBe(rioLitres);
    expect(kit[0]!.litres).toBe(125);

    const tank = await db.select<{ shape: string | null }[]>(
      "SELECT shape FROM tanks WHERE id = $1",
      ["tank-rio"],
    );
    expect(tank[0]!.shape).toBe("Rectangle");
  });

  it("leaves a tank on an existing custom kit untouched", async () => {
    const db = await getDb();
    await db.execute(
      `INSERT INTO tanks
         (id, name, tank_kit_id, plants, is_quarantine, is_breeding,
          created_at, updated_at, shape, dims_json, vol_total_litres)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        "tank-custom",
        "Homebuilt",
        "custom_tank_zzz",
        "[]",
        0,
        0,
        "2026-01-01",
        "2026-01-01",
        "Cube",
        '{"length":50,"width":30,"height":40}',
        500,
      ],
    );

    await applyMigration();

    const tank = await db.select<{ shape: string | null; dims_json: string | null; vol_total_litres: number | null }[]>(
      "SELECT shape, dims_json, vol_total_litres FROM tanks WHERE id = $1",
      ["tank-custom"],
    );
    expect(tank[0]!.shape).toBe("Cube");
    expect(tank[0]!.dims_json).toBe('{"length":50,"width":30,"height":40}');
    expect(tank[0]!.vol_total_litres).toBe(500);

    const kit = await db.select<unknown[]>("SELECT * FROM custom_kits WHERE kit_id = $1", ["custom_tank_zzz"]);
    expect(kit).toHaveLength(0);
  });
});
