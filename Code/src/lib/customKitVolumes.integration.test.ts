import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, getDb, __resetDb } from "./db";
import { kitsRepo } from "./repos/kits";
import migration0016 from "../../src-tauri/migrations/0016_custom_kit_volumes.sql?raw";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const stmts = migration0016
  .split("\n")
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("--"));

async function insertTank(id: string, kitId: string, litres: number | null): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding, created_at, updated_at, vol_total_litres)
     VALUES ($1, $1, $2, '[]', 0, 0, '2026-01-01', '2026-01-01', $3)`,
    [id, kitId, litres],
  );
}

async function volumeOf(id: string): Promise<number | null> {
  const db = await getDb();
  const [row] = await db.select<{ vol_total_litres: number | null }[]>(
    "SELECT vol_total_litres FROM tanks WHERE id = $1",
    [id],
  );
  return row!.vol_total_litres;
}

describe("custom kit volumes (migration 0016)", () => {
  it("fills a missing volume from the tank's custom kit and keeps a set one", async () => {
    const kit = await kitsRepo.createCustom({ brand: "Home", model: "Build", width_cm: 60, depth_cm: 30, height_cm: 40, litres: 72 });
    await insertTank("old", kit.kit_id, null);
    await insertTank("measured", kit.kit_id, 65);
    await insertTank("no-kit", "", null);

    const db = await getDb();
    for (const s of stmts) await db.execute(s);

    expect(await volumeOf("old")).toBe(72);
    expect(await volumeOf("measured")).toBe(65);
    expect(await volumeOf("no-kit")).toBeNull();
  });
});
