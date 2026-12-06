import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { makeTestDb } from "../testdb";
import { getDb, setDbForTests, __resetDb } from "../db";
import { scapesRepo } from "./scapes";
import { equipmentRepo } from "./equipment";
import { suppliesRepo } from "./supplies";
import { tanksRepo } from "./tanks";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  setDbForTests(makeTestDb());
});
afterEach(() => {
  __resetDb();
  vi.useRealTimers();
});

const seedTank = (id: string, name = "Test Tank") =>
  tanksRepo.create({
    id,
    name,
    tank_kit_id: "kit-1",
    plants: "lightly",
    is_quarantine: 0,
    is_breeding: 0,
    filtration_config: null,
    ledger_enabled: 1,
  });

const seedChildRows = async (id: string) => {
  const db = await getDb();
  await db.execute("INSERT INTO stock (tank_id, fish_id, qty) VALUES ($1, 'neonerl', 3)", [id]);
  await db.execute("INSERT INTO plant_stock (tank_id, plant_id, qty) VALUES ($1, 'anubias', 2)", [id]);
  await db.execute(
    "INSERT INTO water_readings (tank_id, date_iso, created_at, ammonia, nitrite, nitrate, ph, temperature, fish_count, fish_deaths, algae_level) VALUES ($1, '2026-01-01', '2026-01-01T00:00:00Z', 0, 0, 10, 7.0, 25, 5, 0, 1)",
    [id]
  );
  await db.execute(
    "INSERT INTO care_tasks (tank_id, task, frequency, interval_days, priority, notes, size_band, created_at, next_due, notification_base_id, notification_count) VALUES ($1, 'Water change', 'weekly', 7, 'high', '', '', '2026-01-01T00:00:00Z', '2026-01-08', 0, 0)",
    [id]
  );
  await db.execute(
    "INSERT INTO tank_equipment (tank_id, category, name, condition, notes, created_at) VALUES ($1, 'filter', 'Canister', 'new', '', '2026-01-01T00:00:00Z')",
    [id]
  );
  await db.execute(
    "INSERT INTO tank_supplies (tank_id, category, product_name, notes, created_at) VALUES ($1, 'media', 'Carbon', '', '2026-01-01T00:00:00Z')",
    [id]
  );
  await db.execute(
    "INSERT INTO tank_ledger_events (id, tank_id, event_type, occurred_at, title, created_at) VALUES ($1, $2, 'note', '2026-01-01T00:00:00Z', 'seeded', '2026-01-01T00:00:00Z')",
    ['evt-' + id, id]
  );
};

const countOf = async (table: string) => {
  const db = await getDb();
  const rows = await db.select<{ c: number }[]>(`SELECT COUNT(*) as c FROM ${table}`);
  return rows[0]!.c;
};

describe("tanksRepo (integration)", () => {
  it("update merges a partial patch and bumps updated_at, leaving other columns intact", async () => {
    const created = await seedTank("tank-upd", "Original");
    const createdAt = created.updated_at;

    vi.setSystemTime(Date.now() + 5000);
    const updated = await tanksRepo.update("tank-upd", { name: "New Name", plants: "heavily" });

    expect(updated.name).toBe("New Name");
    expect(updated.plants).toBe("heavily");
    expect(updated.updated_at).not.toBe(createdAt);
    expect(updated.updated_at > createdAt).toBe(true);

    const got = await tanksRepo.get("tank-upd");
    expect(got).not.toBeNull();
    expect(got!.name).toBe("New Name");
    expect(got!.plants).toBe("heavily");
    expect(got!.updated_at > createdAt).toBe(true);

    expect(got!.tank_kit_id).toBe("kit-1");
    expect(got!.is_quarantine).toBe(0);
    expect(got!.is_breeding).toBe(0);
    expect(got!.filtration_config).toBeNull();
    expect(got!.ledger_enabled).toBe(1);
    expect(got!.created_at).toBe(created.created_at);
  });

  it("update throws when the tank id does not exist", async () => {
    await expect(tanksRepo.update("ghost", { name: "X" })).rejects.toThrow(/not found/);
  });

  it("persists the detail columns (migration 0012) and leaves untouched ones intact", async () => {
    const created = await seedTank("tank-detail", "My Tank");
    const createdAt = created.updated_at;

    vi.setSystemTime(Date.now() + 5000);
    const updated = await tanksRepo.update("tank-detail", {
      shape: "Cube",
      price: 120,
      target_ph: 7,
    });

    expect(updated.shape).toBe("Cube");
    expect(updated.price).toBe(120);
    expect(updated.target_ph).toBe(7);
    expect(updated.updated_at).not.toBe(createdAt);
    expect(updated.updated_at > createdAt).toBe(true);

    const got = await tanksRepo.get("tank-detail");
    expect(got).not.toBeNull();
    expect(got!.shape).toBe("Cube");
    expect(got!.price).toBe(120);
    expect(got!.target_ph).toBe(7);
    expect(got!.name).toBe("My Tank");

    expect(got!.tank_type).toBeNull();
    expect(got!.target_gh).toBeNull();
  });

  it("remove cascades across every child table, then deletes the tank", async () => {
    const id = "tank-rem";
    await seedTank(id);
    await seedChildRows(id);

    for (const t of ["stock", "plant_stock", "water_readings", "care_tasks", "tank_equipment", "tank_supplies", "tank_ledger_events"]) {
      expect(await countOf(t)).toBeGreaterThan(0);
    }
    expect(await tanksRepo.get(id)).not.toBeNull();

    await tanksRepo.remove(id);

    for (const t of ["stock", "plant_stock", "water_readings", "care_tasks", "tank_ledger_events"]) {
      expect(await countOf(t)).toBe(0);
    }
    expect(await countOf("tank_equipment")).toBe(1);
    expect(await countOf("tank_supplies")).toBe(1);
    expect(await tanksRepo.get(id)).toBeNull();
  });

  it("remove also deletes the tank's aquascape (T52)", async () => {
    await seedTank("tank-scape");
    await scapesRepo.save("tank-scape", []);
    await tanksRepo.remove("tank-scape");
    expect(await scapesRepo.load("tank-scape")).toBeNull();
  });

  it("remove deletes the tank's water-test profile and keeps other tanks' profiles", async () => {
    await seedTank("tank-wp");
    await seedTank("tank-keep");
    const db = await getDb();
    for (const t of ["tank-wp", "tank-keep"]) {
      await db.execute("INSERT INTO settings (key, value) VALUES ($1, '{}')", [`water_profile_${t}`]);
    }
    await tanksRepo.remove("tank-wp");
    const keys = (await db.select<{ key: string }[]>("SELECT key FROM settings WHERE key LIKE 'water_profile_%'")).map((r) => r.key);
    expect(keys).toEqual(["water_profile_tank-keep"]);
  });

  it("remove detaches equipment to the Storeroom and supplies to the Pantry (not deleted)", async () => {
    const id = "tank-detach";
    await seedTank(id);
    await equipmentRepo.add(id, { category: "Filtration", name: "Canister" });
    await suppliesRepo.add(id, { category: "food", product_name: "Flakes" });

    expect(await equipmentRepo.listByTank(id)).toHaveLength(1);
    expect(await suppliesRepo.listByTank(id)).toHaveLength(1);
    expect(await equipmentRepo.listStoreroom()).toHaveLength(0);

    await tanksRepo.remove(id);

    expect(await tanksRepo.get(id)).toBeNull();
    const storeroom = await equipmentRepo.listStoreroom();
    expect(storeroom).toHaveLength(1);
    expect(storeroom[0]!.name).toBe("Canister");
    expect(storeroom[0]!.tank_id).toBeNull();
    const pantry = await suppliesRepo.listPantry();
    expect(pantry).toHaveLength(1);
    expect(pantry[0]!.product_name).toBe("Flakes");
    expect(pantry[0]!.tank_id).toBeNull();
  });
});
