import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { tapRepo } from "./tap";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const fill = {
  ammonia: 0,
  nitrite: 0,
  nitrate: 5,
  ph: 7.2,
  kh: 4,
  gh: 8,
};

describe("tapRepo (integration, migration 0004 tap_readings)", () => {
  it("adds a fresh 'tap' draw and returns it", async () => {
    const row = await tapRepo.add("tap", fill);
    expect(row).toMatchObject({
      kind: "tap",
      ammonia: 0,
      nitrite: 0,
      nitrate: 5,
      ph: 7.2,
      kh: 4,
      gh: 8,
    });
    expect(row.id).toBeGreaterThan(0);
    expect(row.date_iso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(typeof row.created_at).toBe("string");
  });

  it("stores a blank field as null (not as 0)", async () => {
    const row = await tapRepo.add("tap", { ...fill, ammonia: null, kh: null });
    expect(row.ammonia).toBeNull();
    expect(row.kh).toBeNull();
    expect(row.ph).toBe(7.2);
  });

  it("latest(kind) returns the most recent draw of that kind only", async () => {
    await tapRepo.add("tap", { ...fill, ph: 7.0 });
    await tapRepo.add("tap", { ...fill, ph: 7.4 }); // newest 'tap'
    await tapRepo.add("tap_24h", { ...fill, ph: 7.6, ammonia: 0.02 });

    const fresh = await tapRepo.latest("tap");
    const aged = await tapRepo.latest("tap_24h");

    expect(fresh?.ph).toBe(7.4); // not 7.0, not the 24h row
    expect(aged?.ph).toBe(7.6);
    expect(aged?.ammonia).toBe(0.02);
  });

  it("latest(kind) is undefined until a draw of that kind exists", async () => {
    await tapRepo.add("tap", fill);
    expect(await tapRepo.latest("tap_24h")).toBeUndefined();
    expect(await tapRepo.latest("tap")).toBeDefined();
  });
});
