import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, __resetDb } from "./db";
import { tanksRepo } from "./repos/tanks";
import { stockRepo } from "./repos/stock";
import { loadTankLoad } from "./tankLoad";
import { fishCatalog } from "./catalog";
import { aquadexInverts } from "./aquadex/catalog";
import { simulateAdd } from "./simulate";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("loadTankLoad (integration)", () => {
  it("computes current bioload > 0 for a tank with stock", async () => {
    const tank = await tanksRepo.create({
      id: "tank-a",
      name: "Load Test",
      tank_kit_id: "", // no kit -> 0 litres
      plants: "none",
      is_quarantine: 0,
      is_breeding: 0,
      filtration_config: null,
      ledger_enabled: 1,
    });

    const catalog = await fishCatalog();
    const species = catalog.find((f) => (f.bioPoints ?? 0) > 0 && Boolean(f.slug));
    expect(species).toBeDefined();
    await stockRepo.add(tank.id, species!.slug!, 5);

    const result = await loadTankLoad(tank.id);

    expect(result.items).toHaveLength(1);
    expect(result.items[0]!.fish.name).toBe(species!.name);
    expect(result.current).toBeGreaterThan(0);
    expect(result.max).toBe(0);
    expect(result.ratio).toBe(0);
    expect(result.status).toBe("lightly");
  });

  it("uses the linked kit's litres and plant level for a real ratio", async () => {
    const tank = await tanksRepo.create({
      id: "tank-b",
      name: "Kit Tank",
      tank_kit_id: "",
      vol_total_litres: 180, // no kit linked; the tank holds its own 180 L volume
      plants: "mid",
      is_quarantine: 0,
      is_breeding: 0,
      filtration_config: null,
      ledger_enabled: 1,
    });
    await stockRepo.add(tank.id, "Neon Tetra", 10); // fish_id by species name, as Stock.tsx stores it

    const r = await loadTankLoad(tank.id);
    expect(r.base).toBeCloseTo(180 / 4.5); // DIVISORS.mid
    expect(r.max).toBeCloseTo(r.base); // no filtration config -> multiplier 1
    expect(r.current).toBeGreaterThan(0);
    expect(r.ratio).toBeCloseTo(r.current / r.max);
    expect(r.items[0]!.fish.name).toBe("Neon Tetra");
  });

  it("counts a fish stored by display name and feeds simulateAdd directly (as Stock.tsx does)", async () => {
    await tanksRepo.create({
      id: "tank-c", name: "Sim Tank", tank_kit_id: "", vol_total_litres: 180, plants: "mid",
      is_quarantine: 0, is_breeding: 0, filtration_config: null, ledger_enabled: 1,
    });
    await stockRepo.add("tank-c", "X-ray Tetra", 6); // display name; the species key is "X-Ray Tetra"

    const loaded = await loadTankLoad("tank-c");
    expect(loaded.items).toHaveLength(1);
    expect(loaded.current).toBeGreaterThan(0);
    expect(loaded.litres).toBe(180);

    const neon = (await fishCatalog()).find((f) => f.species === "Neon Tetra")!;
    const sim = simulateAdd(loaded, neon, 5);
    expect(sim.before.ratio).toBeCloseTo(loaded.ratio);
    expect(sim.after.ratio).toBeGreaterThan(sim.before.ratio);
  });

  it("ignores a stocked AquaDex invertebrate: it has no catalogue row, so the load is unchanged", async () => {
    const tank = await tanksRepo.create({
      id: "tank-d",
      name: "Invert Tank",
      tank_kit_id: "",
      vol_total_litres: 180,
      plants: "mid",
      is_quarantine: 0,
      is_breeding: 0,
      filtration_config: null,
      ledger_enabled: 1,
    });

    const fishNames = new Set((await fishCatalog()).map((f) => f.name));
    const invert = aquadexInverts().find((r) => !fishNames.has(r.commonName));
    expect(invert).toBeDefined();

    const before = await loadTankLoad(tank.id);
    await stockRepo.add(tank.id, invert!.commonName, 3);
    const after = await loadTankLoad(tank.id);

    expect(after).toEqual(before);
  });

  it("returns the zero shape for a missing tank", async () => {
    const result = await loadTankLoad("no-such-tank");
    expect(result).toEqual({ base: 0, max: 0, current: 0, ratio: 0, status: "lightly", items: [],
      litres: 0, plants: "none", filtrationMultiplier: 1, stock: [] });
  });
});
