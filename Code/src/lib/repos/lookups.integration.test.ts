import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import {
  expenseCategoriesRepo,
  removalReasonsRepo,
  removalsRepo,
} from "./lookups";
import type { RemovableDomain } from "../types";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("expenseCategoriesRepo (integration, migration 0005)", () => {
  it("returns the 8 seeded buckets in sort order", async () => {
    const cats = await expenseCategoriesRepo.list();
    expect(cats).toHaveLength(8);
    expect(cats[0]!.name).toBe("Equipment");
    expect(cats[cats.length - 1]!.name).toBe("Other");
    expect(cats[0]!.sort).toBeLessThan(cats[cats.length - 1]!.sort);
  });

  it("add() appends a user bucket after the last one and get() finds it", async () => {
    const before = await expenseCategoriesRepo.list();
    const added = await expenseCategoriesRepo.add("Substrate");
    expect(added.id).toBeGreaterThan(0);
    expect(added.name).toBe("Substrate");
    expect(added.sort).toBe(before[before.length - 1]!.sort + 1);

    const after = await expenseCategoriesRepo.list();
    expect(after).toHaveLength(9);
    expect(after[after.length - 1]!.name).toBe("Substrate");

    const found = await expenseCategoriesRepo.get(added.id);
    expect(found?.name).toBe("Substrate");
  });

  it("remove() deletes a bucket row", async () => {
    const created = await expenseCategoriesRepo.add("Temp");
    expect(await expenseCategoriesRepo.get(created.id)).toBeDefined();
    await expenseCategoriesRepo.remove(created.id);
    expect(await expenseCategoriesRepo.get(created.id)).toBeUndefined();
  });
});

describe("removalReasonsRepo (integration, migration 0005)", () => {
  it("returns the 16 seeded reasons (6 fauna, 5 flora, 5 equipment)", async () => {
    const all = await removalReasonsRepo.list();
    expect(all).toHaveLength(16);

    const fauna = await removalReasonsRepo.list("fauna");
    expect(fauna).toHaveLength(6);

    const flora = await removalReasonsRepo.list("flora");
    expect(flora).toHaveLength(5);

    const equipment = await removalReasonsRepo.list("equipment");
    expect(equipment).toHaveLength(5);

    expect(fauna.every((r) => r.applies_to === "fauna")).toBe(true);
  });

  it("the fauna list exposes 'Deceased' at sort 1", async () => {
    const fauna = await removalReasonsRepo.list("fauna");
    expect(fauna[0]!.name).toBe("Deceased");
    expect(fauna[0]!.sort).toBe(1);
  });

  it("get() resolves a reason by id", async () => {
    const fauna = await removalReasonsRepo.list("fauna");
    const deceased = fauna.find((r) => r.name === "Deceased")!;
    expect(deceased).toBeDefined();
    expect((await removalReasonsRepo.get(deceased.id))?.name).toBe("Deceased");
    expect(await removalReasonsRepo.get(9999)).toBeUndefined();
  });

  it("add() records a user reason for a domain and sorts it last", async () => {
    const before = await removalReasonsRepo.list("fauna");
    const added = await removalReasonsRepo.add("fauna", "Rehomed to a friend");
    expect(added.applies_to).toBe("fauna");
    expect(added.name).toBe("Rehomed to a friend");
    expect(added.sort).toBe(before[before.length - 1]!.sort + 1);

    const after = await removalReasonsRepo.list("fauna");
    expect(after).toHaveLength(before.length + 1);
    expect(after[after.length - 1]?.name).toBe("Rehomed to a friend");
  });

  it("remove() deletes a reason row", async () => {
    const floraBefore = (await removalReasonsRepo.list("flora")).length;
    const added = await removalReasonsRepo.add("flora", "Rehomed to a friend");
    expect(await removalReasonsRepo.get(added.id)).toBeDefined();
    expect(await removalReasonsRepo.list("flora")).toHaveLength(floraBefore + 1);
    await removalReasonsRepo.remove(added.id);
    expect(await removalReasonsRepo.get(added.id)).toBeUndefined();
    expect(await removalReasonsRepo.list("flora")).toHaveLength(floraBefore);
  });
});

describe("removalsRepo (integration, migration 0005)", () => {
  const domains: RemovableDomain[] = ["fauna", "flora", "equipment"];

  it("add() records a fauna 'Deceased' removal and returns it", async () => {
    const deceased = (await removalReasonsRepo.list("fauna")).find(
      (r) => r.name === "Deceased",
    )!;

    const removal = await removalsRepo.add({
      tank_id: "seed-nano-60",
      item_type: "fauna",
      item_ref: "Celestial Pearl Danio",
      name: "Celestial Pearl Danio",
      quantity: 1,
      reason_id: deceased.id,
    });

    expect(removal.id).toBeGreaterThan(0);
    expect(removal.item_type).toBe("fauna");
    expect(removal.reason_id).toBe(deceased.id);
    expect(removal.tank_id).toBe("seed-nano-60");
    expect(removal.quantity).toBe(1);
    expect(typeof removal.removed_iso).toBe("string");
    expect(typeof removal.created_at).toBe("string");
  });

  it("defaults quantity to 1 and timestamps to now when omitted", async () => {
    const removal = await removalsRepo.add({ item_type: "flora" });
    expect(removal.quantity).toBe(1);
    expect(removal.tank_id).toBeNull();
    expect(removal.item_ref).toBeNull();
    expect(removal.name).toBeNull();
    expect(removal.reason_id).toBeNull();
  });

  it("list() shows the removal and filters by tank + item_type", async () => {
    const deceased = (await removalReasonsRepo.list("fauna")).find(
      (r) => r.name === "Deceased",
    )!;
    await removalsRepo.add({
      tank_id: "seed-nano-60",
      item_type: "fauna",
      item_ref: "fish-A",
      name: "fish A",
      reason_id: deceased.id,
    });
    await removalsRepo.add({
      tank_id: "seed-nano-60",
      item_type: "flora",
      item_ref: "plant-B",
      name: "plant B",
    });

    const all = await removalsRepo.list();
    expect(all).toHaveLength(2);

    const byTank = await removalsRepo.list({ tank_id: "seed-nano-60" });
    expect(byTank).toHaveLength(2);
    const emptyTank = await removalsRepo.list({ tank_id: "seed-community-125" });
    expect(emptyTank).toHaveLength(0);

    const byType = await removalsRepo.list({ item_type: "fauna" });
    expect(byType).toHaveLength(1);
    expect(byType[0]!.item_ref).toBe("fish-A");

    const scoped = await removalsRepo.list({
      tank_id: "seed-nano-60",
      item_type: "flora",
    });
    expect(scoped).toHaveLength(1);
    expect(scoped[0]!.item_ref).toBe("plant-B");
  });

  it("get() resolves a removal by id and remove() deletes it", async () => {
    const removal = await removalsRepo.add({
      tank_id: "seed-amazon-240",
      item_type: "equipment",
      item_ref: "Filter",
      name: "Canister filter",
    });
    expect((await removalsRepo.get(removal.id))?.item_ref).toBe("Filter");
    await removalsRepo.remove(removal.id);
    expect(await removalsRepo.get(removal.id)).toBeUndefined();
    expect(await removalsRepo.list({ tank_id: "seed-amazon-240" })).toHaveLength(0);
  });

  it("list() honours a row limit", async () => {
    for (let i = 0; i < 5; i++) {
      await removalsRepo.add({ item_type: domains[i % 3]!, item_ref: `x${i}` });
    }
    const limited = await removalsRepo.list({ limit: 2 });
    expect(limited).toHaveLength(2);
  });
});
