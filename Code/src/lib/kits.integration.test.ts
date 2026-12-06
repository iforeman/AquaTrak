import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, __resetDb } from "./db";
import { kitsRepo } from "./repos/kits";
import { findTank, volumeLitres } from "./tankKits";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("kits (integration)", () => {
  it("createCustom inserts a custom_kits row with derived volume + defaults", async () => {
    const kit = await kitsRepo.createCustom({
      brand: "Blue Reef",
      model: "Custom Tank 200",
      width_cm: 60,
      depth_cm: 30,
      height_cm: 36,
    });

    expect(kit.kit_id).toBeTypeOf("string");
    expect(kit.brand).toBe("Blue Reef");
    expect(kit.model).toBe("Custom Tank 200");

    expect(kit.litres).toBe(volumeLitres(60, 30, 36));
    expect(kit.litres).toBe(64.8);
    expect(kit.footprint_cm2).toBe(60 * 30);

    expect(kit.us_gallons).toBeCloseTo(64.8 / 3.785411784, 2);
    expect(kit.imperial_gallons).toBeCloseTo(64.8 / 4.54609, 2);

    expect(kit.brand_key).toBe("blue_reef");
    expect(kit.model_key).toBe("custom_tank_200");
    expect(kit.bioload_tier).toBe("medium");
    expect(kit.max_small_fish_conservative).toBe(0);
    expect(kit.allow_shrimp).toBe(0);
    expect(kit.stocking_guidance).toBe("");
  });

  it("findTank resolves a custom kit from the custom_kits table", async () => {
    const kit = await kitsRepo.createCustom({
      brand: "Homebuilt",
      model: "Pleco",
      width_cm: 50,
      depth_cm: 30,
      height_cm: 40,
    });

    const found = await findTank(kit.kit_id);
    expect(found).not.toBeNull();
    expect(found!.id).toBe(kit.kit_id);
    expect(found!.brand).toBe("Homebuilt");
    expect(found!.litres).toBe(volumeLitres(50, 30, 40));
  });

  it("findTank resolves a kit inserted into custom_kits (catalogue retired)", async () => {
    const kit = await kitsRepo.createCustom({
      brand: "JUWEL",
      model: "Vision 180 L",
      width_cm: 100,
      depth_cm: 50,
      height_cm: 36,
    });

    const found = await findTank(kit.kit_id);
    expect(found).not.toBeNull();
    expect(found!.id).toBe(kit.kit_id);
    expect(found!.brand).toBe("JUWEL");
    expect(found!.litres).toBeGreaterThan(0);
  });

  it("findTank returns null for an unknown id", async () => {
    expect(await findTank("does-not-exist")).toBeNull();
  });

  it("updateSize overwrites the geometry, volume and gallons of a kit", async () => {
    const kit = await kitsRepo.createCustom({
      brand: "Blue Reef",
      model: "Custom Tank 200",
      width_cm: 60,
      depth_cm: 30,
      height_cm: 36,
    });
    expect(kit.litres).toBe(64.8);
    expect(kit.footprint_cm2).toBe(60 * 30);

    const updated = await kitsRepo.updateSize(kit.kit_id, {
      width_cm: 99.6,
      depth_cm: 29.4,
      height_cm: 50.2,
      litres: 500.4,
    });

    expect(updated.kit_id).toBe(kit.kit_id);
    expect(updated.width_cm).toBe(100);
    expect(updated.depth_cm).toBe(29);
    expect(updated.height_cm).toBe(50);
    expect(updated.footprint_cm2).toBe(100 * 29);
    expect(updated.litres).toBe(500.4);
    expect(updated.us_gallons).toBeCloseTo(500.4 / 3.785411784, 2);
    expect(updated.imperial_gallons).toBeCloseTo(500.4 / 4.54609, 2);

    const reloaded = await findTank(kit.kit_id);
    expect(reloaded!.litres).toBe(500.4);
    expect(reloaded!.width_cm).toBe(100);
  });
});
