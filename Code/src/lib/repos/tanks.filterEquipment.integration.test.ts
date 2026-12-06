import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { tanksRepo } from "./tanks";
import { equipmentRepo } from "./equipment";
import { defaultFiltrationConfig, resolveFiltrationMultiplier } from "../filtration";
import { specsToJson } from "../equipmentTypes";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const newTank = (id: string) =>
  tanksRepo.create({
    id, name: "Filter test", tank_kit_id: "", plants: "lightly", is_quarantine: 0, is_breeding: 0,
    filtration_config: null, ledger_enabled: 0,
  });

const addFilter = (tankId: string, specs: Record<string, unknown>, purchase = "2026-01-01") =>
  equipmentRepo.add(tankId, {
    category: "filter",
    name: "Canister",
    purchase_date_iso: purchase,
    specs_json: specsToJson("filter", specs as never),
  });

describe("tank filtration from its Filter items (integration)", () => {
  it("no filter and nothing saved: null (×1.00)", async () => {
    await newTank("t1");
    expect(await tanksRepo.getFiltration("t1")).toBeNull();
  });

  it("a canister added like any equipment sets the tank's filtration", async () => {
    await newTank("t1");
    await addFilter("t1", { filter_type: "Canister", flow_lph: 1000, media_types: ["Bio"] });
    const cfg = await tanksRepo.getFiltration("t1");
    expect(cfg).toMatchObject({ simpleMode: false, filterType: "canister", mediaLevel: "someExtra", maturity: "mature" });
    expect(resolveFiltrationMultiplier(100, cfg)).toBeCloseTo(1.15 * 1.04);
  });

  it("the Filter items win over a config saved by the old Filtration panel", async () => {
    await newTank("t1");
    await tanksRepo.setFiltration("t1", { ...defaultFiltrationConfig(), override: { enabled: true, multiplier: 2.5 } });
    expect(resolveFiltrationMultiplier(100, await tanksRepo.getFiltration("t1"))).toBe(2.5);
    await addFilter("t1", { filter_type: "Sponge" });
    expect((await tanksRepo.getFiltration("t1"))?.override.enabled).toBe(false);
  });

  it("other equipment and other tanks' filters do not count", async () => {
    await newTank("t1");
    await newTank("t2");
    await equipmentRepo.add("t1", { category: "heater", name: "Heater" });
    await addFilter("t2", { filter_type: "Sump", flow_lph: 3000 });
    expect(await tanksRepo.getFiltration("t1")).toBeNull();
  });
});
