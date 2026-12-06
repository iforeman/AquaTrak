import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { plantStockRepo } from "./plantStock";
import { removalReasonsRepo, removalsRepo, expenseCategoriesRepo } from "./lookups";
import { ledgerRepo } from "./ledger";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("plantStockRepo (integration — flora cost + two-step removal)", () => {
  it("flora 'Died / melted' reason exists", async () => {
    const flora = await removalReasonsRepo.list("flora");
    expect(flora.some((r) => r.name.includes("Died / melted"))).toBe(true);
  });

  it("adds a plant stock row with a quantity that is read back verbatim", async () => {
    await plantStockRepo.add("tank-1", "Java Fern", 3);
    const rows = await plantStockRepo.listByTank("tank-1");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.plant_id).toBe("Java Fern");
    expect(rows[0]!.qty).toBe(3);
  });

  it("upserts an existing stock row by tank + plant name, overwriting the count", async () => {
    await plantStockRepo.add("tank-1", "Java Fern", 3);
    await plantStockRepo.add("tank-1", "Java Fern", 5);

    const rows = await plantStockRepo.listByTank("tank-1");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.qty).toBe(5);
  });

  it("a costless re-add keeps the row's unit cost and purchase date", async () => {
    await plantStockRepo.add("tank-1", "Java Fern", 3, { unitCost: 4.5, purchasedIso: "2026-01-02" });
    await plantStockRepo.add("tank-1", "Java Fern", 6);

    const [row] = await plantStockRepo.listByTank("tank-1");
    expect(row!.qty).toBe(6);
    expect(row!.unit_cost).toBe(4.5);
    expect(row!.purchased_iso).toBe("2026-01-02");
  });

  it("keeps distinct plants and distinct tanks in separate rows", async () => {
    await plantStockRepo.add("tank-1", "Java Fern", 1);
    await plantStockRepo.add("tank-1", "Anubias Nana", 2);
    await plantStockRepo.add("tank-2", "Java Fern", 4);

    expect(await plantStockRepo.listByTank("tank-1")).toHaveLength(2);
    expect(await plantStockRepo.listByTank("tank-2")).toHaveLength(1);
    expect((await plantStockRepo.listByTank("tank-2"))[0]!.qty).toBe(4);
  });

  it("a 3-arg add is a plain add: no cost, no supplier, but logs one plant_purchase", async () => {
    await plantStockRepo.add("tank-1", "Java Fern", 3);

    const rows = await plantStockRepo.listByTank("tank-1");
    expect(rows[0]!.unit_cost).toBeNull();
    expect(rows[0]!.supplier_id).toBeNull();
    expect(rows[0]!.source_url).toBeNull();
    expect(rows[0]!.expense_category_id).toBeNull();
    const events = await ledgerRepo.listByTank("tank-1");
    expect(events).toHaveLength(1);
    expect(events[0]!.event_type).toBe("plant_purchase");
    expect(events[0]!.title).toContain("Java Fern");
    expect(events[0]!.source_type).toBe("plant_stock");
    expect(events[0]!.source_id).toBe("Java Fern");
  });

  it("a 4-arg add upserts cost, source and provenance", async () => {
    const cats = await expenseCategoriesRepo.list();
    const plantsCat = cats.find((c) => c.name === "Plants");
    expect(plantsCat).toBeDefined();

    await plantStockRepo.add("tank-1", "Anubias Nana", 2, {
      unitCost: 12.5,
      supplierId: 7,
      sourceUrl: "https://plants.example/ana",
      expenseCategoryId: plantsCat!.id,
      purchasedIso: "2026-05-01T00:00:00Z",
    });

    const rows = await plantStockRepo.listByTank("tank-1");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.qty).toBe(2);
    expect(rows[0]!.unit_cost).toBe(12.5);
    expect(rows[0]!.supplier_id).toBe(7);
    expect(rows[0]!.source_url).toBe("https://plants.example/ana");
    expect(rows[0]!.expense_category_id).toBe(plantsCat!.id);
    expect(rows[0]!.purchased_iso).toBe("2026-05-01T00:00:00Z");
    const events = await ledgerRepo.listByTank("tank-1");
    expect(events).toHaveLength(1);
    expect(events[0]!.event_type).toBe("plant_purchase");
  });

  it("a 4-arg add upserts over an existing row without creating a duplicate", async () => {
    await plantStockRepo.add("tank-1", "Anubias Nana", 1);
    await plantStockRepo.add("tank-1", "Anubias Nana", 2, {
      unitCost: 8,
      supplierId: 11,
    });

    const rows = await plantStockRepo.listByTank("tank-1");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.qty).toBe(2);
    expect(rows[0]!.unit_cost).toBe(8);
    expect(rows[0]!.supplier_id).toBe(11);
  });

  it("removing a plant with a reason writes a flora `removals` row and a plant_removal event", async () => {
    await plantStockRepo.add("tank-1", "Java Fern", 4);
    const flora = await removalReasonsRepo.list("flora");
    const dmm = flora.find((r) => r.name.includes("Died / melted"));
    expect(dmm).toBeDefined();

    await plantStockRepo.remove("tank-1", "Java Fern", {
      reasonId: dmm!.id,
      qty: 3,
    });

    const rows = await plantStockRepo.listByTank("tank-1");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.qty).toBe(1);

    const removals = await removalsRepo.list({ tank_id: "tank-1" });
    const r = removals[0]!;
    expect(r).toBeDefined();
    expect(r.item_type).toBe("flora");
    expect(r.item_ref).toBe("Java Fern");
    expect(r.name).toBe("Java Fern");
    expect(r.reason_id).toBe(dmm!.id);
    expect(r.quantity).toBe(3);
    const events = await ledgerRepo.listByTank("tank-1");
    const removalEvents = events.filter((e) => e.event_type === "plant_removal");
    expect(removalEvents).toHaveLength(1);
    expect(removalEvents[0]!.subtitle).toContain("Died / melted");
    expect(removalEvents[0]!.title).toContain("Java Fern");
  });

  it("a 2-arg remove is a pure DELETE with no removals row, but logs a plant_removal", async () => {
    await plantStockRepo.add("tank-1", "Java Fern", 1);

    await plantStockRepo.remove("tank-1", "Java Fern");

    const rows = await plantStockRepo.listByTank("tank-1");
    expect(rows).toHaveLength(0);
    expect(await removalsRepo.list({ tank_id: "tank-1" })).toEqual([]);
    const events = await ledgerRepo.listByTank("tank-1");
    const removalEvents = events.filter((e) => e.event_type === "plant_removal");
    expect(removalEvents).toHaveLength(1);
    expect(removalEvents[0]!.subtitle).toBeNull();
    expect(removalEvents[0]!.title).toContain("Java Fern");
  });

  it("removing with a 'Given away / sold' reason logs a plant_sale event", async () => {
    await plantStockRepo.add("tank-1", "Anubias Nana", 4);
    const flora = await removalReasonsRepo.list("flora");
    const sold = flora.find((r) => r.name.includes("Given away / sold"));
    expect(sold).toBeDefined();

    await plantStockRepo.remove("tank-1", "Anubias Nana", {
      reasonId: sold!.id,
      qty: 4,
    });

    const rows = await plantStockRepo.listByTank("tank-1");
    expect(rows).toHaveLength(0);
    const events = await ledgerRepo.listByTank("tank-1");
    const saleEvents = events.filter((e) => e.event_type === "plant_sale");
    expect(saleEvents).toHaveLength(1);
    expect(saleEvents[0]!.subtitle).toBe("Given away / sold");
    expect(saleEvents[0]!.title).toContain("Anubias Nana");
    const removals = await removalsRepo.list({ tank_id: "tank-1" });
    expect(removals).toHaveLength(1);
    expect(removals[0]!.item_type).toBe("flora");
    expect(removals[0]!.reason_id).toBe(sold!.id);
  });

  it("a multiplication adds to the count, keeps the cost and logs no purchase", async () => {
    const { logbookRepo } = await import("./ledger");
    await plantStockRepo.add("tank-grow", "Java Fern", 3, { unitCost: 4.5 });
    await logbookRepo.addEntry("tank-grow", {
      kind: "plant_multiplied",
      title: "Multiplication: 2 × Java Fern",
      qty: 2,
      itemName: "java fern",
    });
    const [row] = await plantStockRepo.listByTank("tank-grow");
    expect(row!.qty).toBe(5);
    expect(row!.unit_cost).toBe(4.5);
    const kinds = (await ledgerRepo.listByTank("tank-grow")).map((e) => e.event_type).sort();
    expect(kinds).toEqual(["plant_multiplied", "plant_purchase"]);
  });
});
