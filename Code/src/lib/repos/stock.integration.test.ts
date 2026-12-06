import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { stockRepo } from "./stock";
import { ledgerRepo } from "./ledger";
import { removalsRepo, removalReasonsRepo, expenseCategoriesRepo } from "./lookups";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("stockRepo (integration, migration 0005)", () => {
  it("add() with a purchase block round-trips every cost/provenance column incl. purchased_iso", async () => {
    const tankId = "tank-st-1";
    const livestock = (await expenseCategoriesRepo.list()).find((c) => c.name === "Livestock")!;
    expect(livestock).toBeDefined();

    await stockRepo.add(tankId, "Neon Tetra", 4, {
      unitCost: 2.5,
      supplierId: 7,
      sourceUrl: "https://shop.example/neon-tetra",
      expenseCategoryId: livestock.id,
      purchasedIso: "2026-01-10",
    });

    const rows = await stockRepo.listByTank(tankId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.fish_id).toBe("Neon Tetra");
    expect(rows[0]!.qty).toBe(4);
    expect(rows[0]!.unit_cost).toBe(2.5);
    expect(rows[0]!.supplier_id).toBe(7);
    expect(rows[0]!.source_url).toBe("https://shop.example/neon-tetra");
    expect(rows[0]!.expense_category_id).toBe(livestock.id);
    expect(rows[0]!.purchased_iso).toBe("2026-01-10");
  });

  it("add() with a purchase block stamps purchased_iso to today when the caller omits it", async () => {
    const tankId = "tank-st-2";
    await stockRepo.add(tankId, "Guppy", 1, { unitCost: 1 });

    const rows = await stockRepo.listByTank(tankId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.unit_cost).toBe(1);
    expect(rows[0]!.purchased_iso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("legacy 3-arg add() leaves the cost/provenance columns at their defaults", async () => {
    const tankId = "tank-st-3";
    await stockRepo.add(tankId, "Betta", 1);

    const rows = await stockRepo.listByTank(tankId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.qty).toBe(1);
    expect(rows[0]!.unit_cost).toBeNull();
    expect(rows[0]!.supplier_id).toBeNull();
    expect(rows[0]!.source_url).toBeNull();
    expect(rows[0]!.expense_category_id).toBeNull();
    expect(rows[0]!.purchased_iso).toBeNull();
  });

  it("remove() with a reason deletes the row, writes a fauna removals row, and a stock_removed ledger event", async () => {
    const tankId = "tank-st-4";
    await stockRepo.add(tankId, "Angelfish", 3);

    const reason = (await removalReasonsRepo.list("fauna")).find((r) => r.name === "Deceased")!;
    expect(reason).toBeDefined();

    await stockRepo.remove(tankId, "Angelfish", { reasonId: reason.id, qty: 3, note: "Sudden" });

    expect(await stockRepo.listByTank(tankId)).toHaveLength(0);

    const removals = await removalsRepo.list({ tank_id: tankId });
    expect(removals).toHaveLength(1);
    expect(removals[0]!.item_type).toBe("fauna");
    expect(removals[0]!.item_ref).toBe("Angelfish");
    expect(removals[0]!.name).toBe("Angelfish");
    expect(removals[0]!.reason_id).toBe(reason.id);
    expect(removals[0]!.quantity).toBe(3);

    const removed = (await ledgerRepo.listByTank(tankId)).find((e) => e.event_type === "stock_removed")!;
    expect(removed.event_type).toBe("stock_removed");
    expect(removed.source_type).toBe("stock");
    expect(removed.source_id).toBe("Angelfish");
    expect(removed.subtitle).toBe("Deceased");
    expect(removed.note).toBe("Sudden");
  });

  it("remove() with no reason deletes the row, writes NO removals row, and a subtitle-null stock_removed event", async () => {
    const tankId = "tank-st-5";
    await stockRepo.add(tankId, "Danio", 2);

    await stockRepo.remove(tankId, "Danio");

    expect(await stockRepo.listByTank(tankId)).toHaveLength(0);

    expect(await removalsRepo.list({ tank_id: tankId })).toHaveLength(0);

    const removed = (await ledgerRepo.listByTank(tankId)).find((e) => e.event_type === "stock_removed")!;
    expect(removed.event_type).toBe("stock_removed");
    expect(removed.source_type).toBe("stock");
    expect(removed.source_id).toBe("Danio");
    expect(removed.subtitle).toBeNull();
    expect(removed.note).toBeNull();
  });

  it("remove() with a qty below the owned count takes only those fish", async () => {
    const tankId = "tank-st-partial";
    await stockRepo.add(tankId, "Neon Tetra", 10);
    const deceased = (await removalReasonsRepo.list("fauna")).find((r) => r.name === "Deceased")!;

    await stockRepo.remove(tankId, "Neon Tetra", { reasonId: deceased.id, qty: 2, note: "Found at the back" });

    const rows = await stockRepo.listByTank(tankId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.qty).toBe(8);
    const [removal] = await removalsRepo.list({ tank_id: tankId });
    expect(removal!.quantity).toBe(2);
    expect(removal!.note).toBe("Found at the back");
    const events = await ledgerRepo.listByTank(tankId);
    expect(events.find((e) => e.event_type === "stock_removed")?.title).toBe("Removed 2 × Neon Tetra");
  });

  it("topping up logs the amount added, not the new total", async () => {
    await stockRepo.add("t1", "Neon Tetra", 6);
    await stockRepo.add("t1", "Neon Tetra", 2);
    const titles = (await ledgerRepo.listByTank("t1")).map((e) => e.title);
    expect(titles).toContain("Added 2 × Neon Tetra");
    expect(titles).not.toContain("Added 8 × Neon Tetra");
  });

  it("add() writes the ledger payload from the upserted row, in the same batch", async () => {
    await stockRepo.add("t1", "Neon Tetra", 6);
    await stockRepo.add("t1", "Neon Tetra", 2);
    const ev = (await ledgerRepo.listByTank("t1")).find((e) => e.title === "Added 2 × Neon Tetra")!;
    expect(JSON.parse(ev.payload_json!)).toMatchObject({ tank_id: "t1", fish_id: "Neon Tetra", qty: 8 });
    expect(ev.source_id).toBe("Neon Tetra");
  });

  it("addMany() adds every species, or none when one is invalid", async () => {
    await stockRepo.addMany("t1", [{ fishId: "Betta", qty: 1 }, { fishId: "Guppy", qty: 2 }]);
    expect((await stockRepo.listByTank("t1")).map((s) => s.fish_id).sort()).toEqual(["Betta", "Guppy"]);
    expect(await ledgerRepo.listByTank("t1")).toHaveLength(2);

    await expect(
      stockRepo.addMany("t2", [{ fishId: "Betta", qty: 1 }, { fishId: "Guppy", qty: 0 }]),
    ).rejects.toThrow("Invalid quantity");
    expect(await stockRepo.listByTank("t2")).toHaveLength(0);
  });

  it("add() rejects a zero, negative or fractional quantity", async () => {
    for (const q of [0, -1, 1.5]) await expect(stockRepo.add("t1", "Betta", q)).rejects.toThrow("Invalid quantity");
    expect(await stockRepo.listByTank("t1")).toHaveLength(0);
  });

  it("remove() of a fish that isn't stocked writes nothing; a qty of 0 removes them all", async () => {
    await stockRepo.remove("t1", "Ghost");
    expect(await ledgerRepo.listByTank("t1")).toHaveLength(0);
    await stockRepo.add("t1", "Betta", 3);
    await stockRepo.remove("t1", "Betta", { qty: 0 });
    expect(await stockRepo.listByTank("t1")).toHaveLength(0);
  });
});

describe("stockRepo.setSexes (migration 0020)", () => {
  it("round-trips a male / female split that fits the qty", async () => {
    await stockRepo.add("tank-sexes", "Neon Tetra", 6);

    await stockRepo.setSexes("tank-sexes", "Neon Tetra", 2, 3);

    const rows = await stockRepo.listByTank("tank-sexes");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.qty).toBe(6);
    expect(rows[0]!.male_qty).toBe(2);
    expect(rows[0]!.female_qty).toBe(3);
  });

  it("a side can be left unset (null) without a split", async () => {
    await stockRepo.add("tank-sexes-half", "Betta", 4);

    await stockRepo.setSexes("tank-sexes-half", "Betta", 2, null);

    const rows = await stockRepo.listByTank("tank-sexes-half");
    expect(rows[0]!.male_qty).toBe(2);
    expect(rows[0]!.female_qty).toBeNull();
  });

  it("refuses a split bigger than the qty", async () => {
    await stockRepo.add("tank-sexes-over", "Betta", 3);

    await expect(
      stockRepo.setSexes("tank-sexes-over", "Betta", 2, 2),
    ).rejects.toThrow("More males and females than fish");

    const rows = await stockRepo.listByTank("tank-sexes-over");
    expect(rows[0]!.male_qty).toBeNull();
    expect(rows[0]!.female_qty).toBeNull();
  });
});

describe("stockRepo.remove keeps the sexes honest (migration 0020)", () => {
  it("clears a split that no longer fits after a partial removal, keeps one that does", async () => {
    await stockRepo.add("tank-sx", "Guppy", 6);
    await stockRepo.setSexes("tank-sx", "Guppy", 1, 1);
    await stockRepo.remove("tank-sx", "Guppy", { qty: 2 });
    let [row] = await stockRepo.listByTank("tank-sx");
    expect([row!.qty, row!.male_qty, row!.female_qty]).toEqual([4, 1, 1]);

    await stockRepo.setSexes("tank-sx", "Guppy", 2, 2);
    await stockRepo.remove("tank-sx", "Guppy", { qty: 1 });
    [row] = await stockRepo.listByTank("tank-sx");
    expect([row!.qty, row!.male_qty, row!.female_qty]).toEqual([3, null, null]);
  });
});
