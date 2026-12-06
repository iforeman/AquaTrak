import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { suppliersRepo } from "./suppliers";
import { stockRepo } from "./stock";
import { suppliesRepo } from "./supplies";
import type { Supplier } from "../types";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("suppliersRepo (integration, migration 0005 suppliers)", () => {
  it("adds a shop and returns the persisted row with timestamps + hidden=0", async () => {
    const row = await suppliersRepo.add({
      name: "Aquarisk Online",
      address: "12 Market St",
      url: "https://aquarisk.example",
      contact: "orders@aquarisk.example",
      notes: "Main online supplier",
    });
    expect(row.id).toBeGreaterThan(0);
    expect(row.name).toBe("Aquarisk Online");
    expect(row.address).toBe("12 Market St");
    expect(row.hidden).toBe(0);
    expect(typeof row.created_at).toBe("string");
    expect(typeof row.updated_at).toBe("string");
  });

  it("stores a blank optional field as null", async () => {
    const row = await suppliersRepo.add({ name: "Bare Shop" });
    expect(row.name).toBe("Bare Shop");
    expect(row.address).toBeNull();
    expect(row.url).toBeNull();
    expect(row.contact).toBeNull();
    expect(row.notes).toBeNull();
  });

  it("list() excludes hidden shops but includeHidden shows them", async () => {
    await suppliersRepo.add({ name: "Visible Shop" });
    const b = await suppliersRepo.add({ name: "Hidden Shop" });
    await suppliersRepo.update(b.id, { name: "Hidden Shop", hidden: true });

    const visible = await suppliersRepo.list();
    expect(visible.map((s) => s.name)).toEqual(["Visible Shop"]);

    const all = await suppliersRepo.list({ includeHidden: true });
    expect(all.map((s) => s.name).sort()).toEqual(["Hidden Shop", "Visible Shop"]);
  });

  it("update() replaces the editable fields and bumps updated_at", async () => {
    const created = await suppliersRepo.add({ name: "Old Name", url: null });
    const updated = await suppliersRepo.update(created.id, {
      name: "New Name",
      address: "9 New Road",
      url: "https://new.example",
      contact: null,
      notes: "renamed",
    });
    expect(updated.name).toBe("New Name");
    expect(updated.address).toBe("9 New Road");
    expect(updated.url).toBe("https://new.example");
    expect(updated.notes).toBe("renamed");
    expect(updated.hidden).toBe(0);
    expect(updated.created_at).toBe(created.created_at); // created_at preserved
    expect(updated.updated_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z$/);
    expect(updated.updated_at >= created.created_at).toBe(true);
  });

  it("get() returns a shop by id (including hidden ones)", async () => {
    const created = await suppliersRepo.add({ name: "Get Me" });
    const found = await suppliersRepo.get(created.id);
    expect(found).toMatchObject({ id: created.id, name: "Get Me" });
    expect(await suppliersRepo.get(9999)).toBeUndefined();
  });

  it("remove() deletes an unused supplier", async () => {
    const created = await suppliersRepo.add({ name: "Unused" });
    expect(await suppliersRepo.remove(created.id)).toBe("deleted");
    expect(await suppliersRepo.get(created.id)).toBeUndefined();
  });

  it("remove() only hides a supplier a supply still uses", async () => {
    const created = await suppliersRepo.add({ name: "Food Shop" });
    await suppliesRepo.add("tank-sup", { product_name: "Flakes", supplier_id: created.id });
    expect(await suppliersRepo.remove(created.id)).toBe("hidden");
  });

  it("remove() only hides a supplier a cost row still uses", async () => {
    const created = await suppliersRepo.add({ name: "Gone Soon" });
    await stockRepo.add("tank-sup", "Betta", 1, { supplierId: created.id });
    expect(await suppliersRepo.remove(created.id)).toBe("hidden");

    expect((await suppliersRepo.list()).map((s) => s.name)).not.toContain("Gone Soon");
    expect((await suppliersRepo.list({ includeHidden: true })).map((s) => s.name)).toContain("Gone Soon");
    const still = await suppliersRepo.get(created.id);
    expect(still).toEqual<Supplier>(expect.objectContaining({ id: created.id, hidden: 1 }));
  });
});
