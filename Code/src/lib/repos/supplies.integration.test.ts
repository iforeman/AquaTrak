import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { suppliesRepo } from "./supplies";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("suppliesRepo (integration, migration 0009)", () => {
  it("add() stores blank price/dates/supplier/url/category as null", async () => {
    const tankId = "tank-s-1";
    const s = await suppliesRepo.add(tankId, {
      category: "food",
      product_name: "TetraMin",
    });

    expect(s.id).toBeTypeOf("number");
    expect(s.tank_id).toBe(tankId);
    expect(s.is_archived).toBe(0);
    expect(s.category).toBe("food");
    expect(s.product_name).toBe("TetraMin");
    expect(s.opened_date_iso).toBeNull();
    expect(s.expiry_date_iso).toBeNull();
    expect(s.price_paid).toBeNull();
    expect(s.supplier_id).toBeNull();
    expect(s.source_url).toBeNull();
    expect(s.expense_category_id).toBeNull();

    const rows = await suppliesRepo.listByTank(tankId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toBe(s.id);
    expect(await suppliesRepo.get(s.id)).toEqual(s);
    expect(await suppliesRepo.get(9999)).toBeUndefined();
  });

  it("archive() hides a row from listByTank while get() still sees it", async () => {
    const tankId = "tank-s-2";
    const s = await suppliesRepo.add(tankId, {
      category: "treatment",
      product_name: "Water Conditioner",
      price_paid: 3.5,
      supplier_id: 4,
      expense_category_id: 5,
    });

    expect(await suppliesRepo.listByTank(tankId)).toHaveLength(1);

    await suppliesRepo.archive(s.id);

    expect(await suppliesRepo.listByTank(tankId)).toHaveLength(0);
    expect((await suppliesRepo.get(s.id))?.is_archived).toBe(1);
  });

  it("update() keeps the supplier, source and expense category the form sends back", async () => {
    const tankId = "tank-s-3";
    const input = {
      category: "treatment",
      product_name: "Water Conditioner",
      expiry_date_iso: "2027-01-01",
      price_paid: 3.5,
      supplier_id: 4,
      source_url: "https://aquarisk.example/supp/cond",
      expense_category_id: 5,
    };
    const s = await suppliesRepo.add(tankId, input);

    await suppliesRepo.update(s.id, { ...input, product_name: "Water Conditioner (refill)" });

    const updated = await suppliesRepo.get(s.id);
    expect(updated?.product_name).toBe("Water Conditioner (refill)");
    expect(updated?.supplier_id).toBe(4);
    expect(updated?.source_url).toBe("https://aquarisk.example/supp/cond");
    expect(updated?.expense_category_id).toBe(5);
    expect(updated?.category).toBe("treatment");
    expect(updated?.price_paid).toBe(3.5);
  });

  it("update() clears a blanked price, date, supplier, source and category to null", async () => {
    const s = await suppliesRepo.add("tank-s-4", {
      category: "food",
      product_name: "Flakes",
      expiry_date_iso: "2027-01-01",
      price_paid: 3.5,
      supplier_id: 4,
      source_url: "https://aquarisk.example/supp/flakes",
      expense_category_id: 4,
    });

    await suppliesRepo.update(s.id, {
      category: "food",
      product_name: "Flakes",
      expiry_date_iso: null,
      price_paid: null,
      supplier_id: null,
      source_url: null,
      expense_category_id: null,
    });

    const updated = await suppliesRepo.get(s.id);
    expect(updated?.expiry_date_iso).toBeNull();
    expect(updated?.price_paid).toBeNull();
    expect(updated?.supplier_id).toBeNull();
    expect(updated?.source_url).toBeNull();
    expect(updated?.expense_category_id).toBeNull();
  });

  it("listPantry() lists every active supply across two tanks plus a null-tank row", async () => {
    await suppliesRepo.add("tank-a", { category: "food", product_name: "Flakes A" });
    await suppliesRepo.add("tank-b", { category: "food", product_name: "Flakes B" });
    await suppliesRepo.add(null, { category: "treatment", product_name: "Conditioner Shared" });

    const archived = await suppliesRepo.add("tank-a", { category: "food", product_name: "Old" });
    await suppliesRepo.archive(archived.id);

    const pantry = await suppliesRepo.listPantry();
    expect(pantry).toHaveLength(3);
    expect(pantry.map((s) => s.product_name).sort()).toEqual(
      ["Conditioner Shared", "Flakes A", "Flakes B"].sort(),
    );
    expect(pantry.find((s) => s.product_name === "Conditioner Shared")?.tank_id).toBeNull();
    expect(pantry.find((s) => s.product_name === "Flakes A")?.tank_id).toBe("tank-a");
  });

  it("add/update write quantity_left, quantity_unit and in_stock (defaults null, null, 1)", async () => {
    const def = await suppliesRepo.add("tank-q", {
      category: "food",
      product_name: "Flakes",
    });
    expect(def.quantity_left).toBeNull();
    expect(def.quantity_unit).toBeNull();
    expect(def.in_stock).toBe(1);

    const q = await suppliesRepo.add("tank-q", {
      category: "food",
      product_name: "Fertiliser",
      quantity_left: 650,
      quantity_unit: "ml",
      in_stock: 1,
    });
    expect(q.quantity_left).toBe(650);
    expect(q.quantity_unit).toBe("ml");
    expect(q.in_stock).toBe(1);

    await suppliesRepo.update(q.id, { category: "food", product_name: "Fertiliser" });
    let updated = await suppliesRepo.get(q.id);
    expect(updated?.quantity_left).toBeNull();
    expect(updated?.quantity_unit).toBeNull();
    expect(updated?.in_stock).toBe(1);

    await suppliesRepo.update(q.id, {
      category: "food",
      product_name: "Fertiliser",
      quantity_left: 500,
      quantity_unit: "ml",
      in_stock: 0,
    });
    updated = await suppliesRepo.get(q.id);
    expect(updated?.quantity_left).toBe(500);
    expect(updated?.quantity_unit).toBe("ml");
    expect(updated?.in_stock).toBe(0);
  });
});
