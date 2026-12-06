import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { tanksRepo } from "./tanks";
import { kitsRepo } from "./kits";
import { findTank } from "../tankKits";
import {
  resolveFiltrationMultiplier,
  defaultFiltrationConfig,
} from "../filtration";
import type { FiltrationConfig } from "../filtration";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const seedTankWithKit = async (id: string) => {
  const kit = await kitsRepo.createCustom({
    brand: "Aqua",
    model: "Cube",
    width_cm: 100,
    depth_cm: 50,
    height_cm: 20,
  });
  const tank = await tanksRepo.create({
    id,
    name: "Filtration Test",
    tank_kit_id: kit.kit_id,
    plants: "lightly",
    is_quarantine: 0,
    is_breeding: 0,
    filtration_config: null,
    ledger_enabled: 1,
  });
  return { kit, tank };
};

describe("tanksRepo.filtration (integration)", () => {
  it("getFiltration returns null when nothing has been saved", async () => {
    const { tank } = await seedTankWithKit("tank-noconfig");
    expect(await tanksRepo.getFiltration(tank.id)).toBeNull();
    expect(resolveFiltrationMultiplier(100, null)).toBe(1.0);
  });

  it("advanced config round-trips and resolves to the same multiplier", async () => {
    const { tank } = await seedTankWithKit("tank-adv");

    const found = await findTank(tank.tank_kit_id);
    expect(found).not.toBeNull();
    expect(found!.litres).toBe(100);

    const cfg: FiltrationConfig = {
      simpleMode: false,
      filterType: "canister",
      mediaLevel: "highBio",
      maturity: "mature",
      ratedFlowLph: 500,
      override: { enabled: false, multiplier: 1.0 },
    };

    await tanksRepo.setFiltration(tank.id, cfg);

    const saved = await tanksRepo.getFiltration(tank.id);
    expect(saved).toEqual(cfg);

    expect(resolveFiltrationMultiplier(found!.litres, saved)).toBeCloseTo(1.08, 3);
    expect((await tanksRepo.get(tank.id))!.filtration_config).not.toBeNull();
  });

  it("an enabled override round-trips and resolves to the clamped multiplier", async () => {
    const { tank } = await seedTankWithKit("tank-override");

    const cfg: FiltrationConfig = {
      ...defaultFiltrationConfig(),
      override: { enabled: true, multiplier: 2.5 },
    };

    await tanksRepo.setFiltration(tank.id, cfg);
    const saved = await tanksRepo.getFiltration(tank.id);

    expect(saved).toEqual(cfg);
    expect(resolveFiltrationMultiplier(100, saved)).toBeCloseTo(2.5, 3);
  });
});
