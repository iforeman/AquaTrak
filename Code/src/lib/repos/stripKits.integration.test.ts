import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { settingsRepo } from "./settings";
import {
  stripKitsRepo,
  parsePads,
  ACTIVE_KIT_KEY,
  type Pad,
} from "./stripKits";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const customPads = (): Pad[] => [
  { param: "ammonia", order: 0, scale: [{ value: 0, hex: "#ffffff" }, { value: 1, hex: "#ff0000" }] },
  { param: "ph", order: 1, scale: [{ value: 7.0, hex: "#00ff00" }] },
];

describe("stripKitsRepo (integration, migration 0006)", () => {
  it("hands back the two built-in profiles when the table is empty", async () => {
    const kits = await stripKitsRepo.list();

    expect(kits).toHaveLength(2);
    expect(kits.map((k) => k.id)).toEqual(["fw-6in1", "fw-5in1"]);
    expect(kits[0]!.name).not.toContain("API"); // no brand names in the built-ins

    expect(parsePads(kits[0]!.pads_json)).toHaveLength(6);
    expect(parsePads(kits[1]!.pads_json)).toHaveLength(5);
    const step = parsePads(kits[0]!.pads_json)[0]!.scale[0];
    expect(typeof step!.value).toBe("number");
    expect(step!.hex).toMatch(/^#[0-9a-fA-F]{3,6}$/);
  });

  it("save() then list() round-trips a kit and an upsert preserves created_at", async () => {
    const pads = customPads();
    const saved = await stripKitsRepo.save({ id: "custom-1", name: "My Kit", pads });

    expect(saved.id).toBe("custom-1");
    expect(saved.name).toBe("My Kit");
    expect(parsePads(saved.pads_json)).toEqual(pads);

    const rows = await stripKitsRepo.list();
    expect(rows.map((k) => k.id)).toEqual(["fw-6in1", "fw-5in1", "custom-1"]);
    expect(parsePads(rows[2]!.pads_json)).toEqual(pads);
    expect((await stripKitsRepo.get("custom-1"))?.name).toBe("My Kit");
    expect(await stripKitsRepo.get("nope")).toBeUndefined();

    const createdAt = saved.created_at;
    await stripKitsRepo.save({ id: "custom-1", name: "My Kit (edited)", pads: customPads() });
    const after = await stripKitsRepo.get("custom-1");
    expect(after?.name).toBe("My Kit (edited)");
    expect(after?.created_at).toBe(createdAt);
    expect((await stripKitsRepo.list())).toHaveLength(3);
  });

  it("remove() deletes a kit and leaves the built-ins", async () => {
    await stripKitsRepo.save({ id: "custom-1", name: "Temp", pads: customPads() });
    expect((await stripKitsRepo.list())).toHaveLength(3);

    await stripKitsRepo.remove("custom-1");
    expect((await stripKitsRepo.get("custom-1"))).toBeUndefined();
    expect((await stripKitsRepo.list()).map((k) => k.id)).toEqual(["fw-6in1", "fw-5in1"]);
  });

  it("editing a built-in replaces it in place and keeps the other one; remove() resets it", async () => {
    const pads = parsePads((await stripKitsRepo.list())[0]!.pads_json);
    pads[0]!.scale[0]!.hex ="#123456";
    await stripKitsRepo.save({ id: "fw-6in1", name: "Freshwater 6-in-1", pads });

    const kits = await stripKitsRepo.list();
    expect(kits.map((k) => k.id)).toEqual(["fw-6in1", "fw-5in1"]);
    expect(parsePads(kits[0]!.pads_json)[0]!.scale[0]!.hex).toBe("#123456");
    expect(parsePads((await stripKitsRepo.getActive())!.pads_json)[0]!.scale[0]!.hex).toBe("#123456");

    await stripKitsRepo.remove("fw-6in1");
    expect(parsePads((await stripKitsRepo.list())[0]!.pads_json)[0]!.scale[0]!.hex).toBe("#f2f2cc");
  });

  it("getActive() returns the first built-in when unset, and setActive() changes it", async () => {
    expect((await stripKitsRepo.getActive())?.id).toBe("fw-6in1");

    await stripKitsRepo.setActive("fw-5in1");
    expect(await settingsRepo.get(ACTIVE_KIT_KEY, "")).toBe("fw-5in1");
    expect((await stripKitsRepo.getActive())?.id).toBe("fw-5in1");
  });

  it("getActive() resolves a saved kit by id and reverts to a real one when the key is unknown", async () => {
    await stripKitsRepo.save({ id: "custom-1", name: "My Kit", pads: customPads() });
    await stripKitsRepo.setActive("custom-1");
    expect((await stripKitsRepo.getActive())?.id).toBe("custom-1");

    await stripKitsRepo.setActive("does-not-exist");
    expect((await stripKitsRepo.getActive())?.id).toBe("fw-6in1");
  });
});
