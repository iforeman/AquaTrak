import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { equipmentRepo } from "./equipment";
import { ledgerRepo } from "./ledger";
import { parseSpecs, parseTrackers, specsToJson, defaultTrackers, trackersToJson } from "../equipmentTypes";
import { localIsoDate } from "../money";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("equipmentRepo (integration, migration 0022)", () => {
  it("round-trips specs_json and trackers_json on add and update", async () => {
    const e = await equipmentRepo.add("tank-1", {
      category: "filter",
      name: "Canister",
      specs_json: specsToJson("filter", { flow_lph: 1100, media_types: ["Bio"] }),
      trackers_json: trackersToJson(defaultTrackers("filter")),
    });
    expect(parseSpecs(e.specs_json)).toEqual({ flow_lph: 1100, media_types: ["Bio"] });
    expect(parseTrackers("filter", e.trackers_json)[0]!.interval_days).toBe(30);
    expect(e.store).toBeNull();

    await equipmentRepo.update(e.id, {
      category: "filter",
      name: "Canister",
      specs_json: specsToJson("filter", { flow_lph: 900 }),
      trackers_json: trackersToJson([{ key: "media_rinse", interval_days: 7, weekday: 6, last_done_iso: null }]),
    });
    const u = await equipmentRepo.get(e.id);
    expect(parseSpecs(u!.specs_json)).toEqual({ flow_lph: 900 });
    expect(parseTrackers("filter", u!.trackers_json)[0]).toMatchObject({ interval_days: 7, weekday: 6 });
    expect(u!.tank_id).toBe("tank-1");
  });

  it("keeps the Storeroom and the Pantry apart", async () => {
    const shelf = await equipmentRepo.add(null, { category: "heater", name: "Spare heater" });
    const pantry = await equipmentRepo.add(null, { category: "doser", name: "Doser heads", store: "pantry" });
    const inTank = await equipmentRepo.add("tank-1", { category: "light", name: "Light", store: "pantry" });
    expect(shelf.store).toBe("storeroom");
    expect(pantry.store).toBe("pantry");
    expect(inTank.store).toBeNull();
    expect((await equipmentRepo.listStoreroom()).map((r) => r.name)).toEqual(["Spare heater"]);
    expect((await equipmentRepo.listPantry()).map((r) => r.name)).toEqual(["Doser heads"]);

    await equipmentRepo.assign(shelf.id, null, "pantry");
    expect((await equipmentRepo.listPantry()).map((r) => r.name)).toEqual(["Doser heads", "Spare heater"]);
    await equipmentRepo.assign(shelf.id, "tank-1");
    const moved = await equipmentRepo.get(shelf.id);
    expect(moved).toMatchObject({ tank_id: "tank-1", store: null });
    await equipmentRepo.assign(shelf.id, null);
    expect((await equipmentRepo.get(shelf.id))!.store).toBe("storeroom");
  });

  it("markTrackerDone stamps the tracker and writes the tank ledger", async () => {
    const e = await equipmentRepo.add("tank-9", { category: "uv", name: "UV 9W" });
    await equipmentRepo.markTrackerDone(e.id, "uv_bulb");
    const row = await equipmentRepo.get(e.id);
    const t = parseTrackers("uv", row!.trackers_json);
    expect(t.find((x) => x.key === "uv_bulb")!.last_done_iso).toBe(localIsoDate());
    expect(t.find((x) => x.key === "sleeve_clean")!.last_done_iso).toBeNull();
    expect(row!.last_serviced_iso).toBe(localIsoDate());
    const events = await ledgerRepo.listByTank("tank-9");
    expect(events.some((ev) => ev.event_type === "equipment_serviced" && ev.subtitle === "UV-C bulb replacement")).toBe(true);
  });

  it("a Storeroom item's tracker writes no ledger", async () => {
    const e = await equipmentRepo.add(null, { category: "heater", name: "Spare" });
    await equipmentRepo.markTrackerDone(e.id, "sensor_check");
    expect(parseTrackers("heater", (await equipmentRepo.get(e.id))!.trackers_json)[0]!.last_done_iso).toBe(localIsoDate());
  });

  it("addStarter makes one item per picked type with its trackers", async () => {
    const made = await equipmentRepo.addStarter("tank-new", ["filter", "uv", "bogus"]);
    expect(made.map((m) => [m.category, m.name])).toEqual([
      ["filter", "Filters"],
      ["uv", "UV Sterilizer"],
      ["other", "Other"],
    ]);
    expect(parseTrackers("uv", made[1]!.trackers_json).map((t) => t.key)).toEqual(["sleeve_clean", "uv_bulb"]);
    expect(await equipmentRepo.listByTank("tank-new")).toHaveLength(3);
  });
});
