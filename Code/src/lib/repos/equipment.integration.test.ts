import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { equipmentRepo } from "./equipment";
import { ledgerRepo } from "./ledger";
import { removalsRepo, removalReasonsRepo } from "./lookups";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("equipmentRepo (integration, migration 0005)", () => {
  it("add() writes every cost/provenance column and listByTank() returns it", async () => {
    const tankId = "tank-eq-1";
    const eq = await equipmentRepo.add(tankId, {
      category: "Filtration",
      name: "Canister Filter",
      purchase_date_iso: "2026-01-10",
      age_months: 5,
      price_paid: 89.5,
      brand: "AquaTech",
      model: "CF-300",
      serial_no: "SN-12345",
      watts: 45,
      hours_per_day: 24,
      warranty_until_iso: "2028-01-10",
      supplier_id: 7,
      source_url: "https://shop.example/cf-300",
      expense_category_id: 1,
      condition: "new",
      notes: "spare in the box",
    });

    expect(eq.id).toBeTypeOf("number");
    expect(eq.tank_id).toBe(tankId);
    expect(eq.is_archived).toBe(0);
    expect(eq.brand).toBe("AquaTech");
    expect(eq.model).toBe("CF-300");
    expect(eq.serial_no).toBe("SN-12345");
    expect(eq.watts).toBe(45);
    expect(eq.hours_per_day).toBe(24);
    expect(eq.warranty_until_iso).toBe("2028-01-10");
    expect(eq.supplier_id).toBe(7);
    expect(eq.source_url).toBe("https://shop.example/cf-300");
    expect(eq.expense_category_id).toBe(1);

    const rows = await equipmentRepo.listByTank(tankId);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toBe(eq.id);

    expect((await equipmentRepo.get(eq.id))?.name).toBe("Canister Filter");
    expect(await equipmentRepo.get(9999)).toBeUndefined();
  });

  it("update() overwrites a row's cost columns", async () => {
    const eq = await equipmentRepo.add("tank-eq-2", {
      category: "Filtration",
      name: "Filter",
      watts: 45,
      price_paid: 10,
      supplier_id: 1,
    });
    await equipmentRepo.update(eq.id, {
      category: "Heating",
      name: "Heater",
      watts: 100,
      price_paid: 25,
      supplier_id: 2,
    });
    const updated = await equipmentRepo.get(eq.id);
    expect(updated?.name).toBe("Heater");
    expect(updated?.watts).toBe(100);
    expect(updated?.price_paid).toBe(25);
    expect(updated?.supplier_id).toBe(2);
  });

  it("markServiced() stamps last_serviced_iso and appends an equipment_serviced ledger event", async () => {
    const eq = await equipmentRepo.add("tank-eq-3", {
      category: "Filtration",
      name: "Filter Media",
    });
    await equipmentRepo.markServiced(eq.id);

    const after = await equipmentRepo.get(eq.id);
    expect(after?.last_serviced_iso).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const events = await ledgerRepo.listByTank("tank-eq-3");
    expect(events).toHaveLength(1);
    expect(events[0]!.event_type).toBe("equipment_serviced");
    expect(events[0]!.source_type).toBe("equipment");
    expect(events[0]!.source_id).toBe(String(eq.id));
    expect(events[0]!.title).toContain("Filter Media");
  });

  it("remove() archives + records an equipment removal row + an equipment_removed ledger event with the reason name", async () => {
    const tankId = "tank-eq-4";
    const eq = await equipmentRepo.add(tankId, {
      category: "Filtration",
      name: "Sump Pump",
    });

    const reason = (await removalReasonsRepo.list("equipment")).find(
      (r) => r.name === "Broken / failed",
    )!;
    expect(reason).toBeDefined();

    await equipmentRepo.remove(eq.id, { reason_id: reason.id });

    expect((await equipmentRepo.listByTank(tankId))).toHaveLength(0);
    expect((await equipmentRepo.get(eq.id))?.is_archived).toBe(1);

    const removals = await removalsRepo.list({ tank_id: tankId });
    expect(removals).toHaveLength(1);
    expect(removals[0]!.item_type).toBe("equipment");
    expect(removals[0]!.item_ref).toBe(String(eq.id));
    expect(removals[0]!.name).toBe("Sump Pump");
    expect(removals[0]!.reason_id).toBe(reason.id);

    const events = await ledgerRepo.listByTank(tankId);
    expect(events).toHaveLength(1);
    expect(events[0]!.event_type).toBe("equipment_removed");
    expect(events[0]!.source_type).toBe("equipment");
    expect(events[0]!.source_id).toBe(String(eq.id));
    expect(events[0]!.subtitle).toBe("Broken / failed");
  });

  it("remove() keeps the reason as subtitle and the free-text note as the ledger note", async () => {
    const tankId = "tank-eq-5";
    const eq = await equipmentRepo.add(tankId, {
      category: "Filtration",
      name: "Filter",
    });
    const reason = (await removalReasonsRepo.list("equipment")).find(
      (r) => r.name === "Replaced / upgraded",
    )!;

    await equipmentRepo.remove(eq.id, { reason_id: reason.id, note: "Cracked glass" });

    const events = await ledgerRepo.listByTank(tankId);
    expect(events[0]!.subtitle).toBe("Replaced / upgraded");
    expect(events[0]!.note).toBe("Cracked glass");
  });

  it("assign(id, null) shoves a tank's equipment in the Storeroom; assign back returns it", async () => {
    const tankId = "tank-eq-6";
    const eq = await equipmentRepo.add(tankId, {
      category: "Filtration",
      name: "Sump Pump",
    });

    expect(await equipmentRepo.listByTank(tankId)).toHaveLength(1);
    expect(await equipmentRepo.listStoreroom()).toHaveLength(0);

    await equipmentRepo.assign(eq.id, null);
    expect((await equipmentRepo.get(eq.id))?.tank_id).toBeNull();
    expect(await equipmentRepo.listByTank(tankId)).toHaveLength(0);
    const storeroom = await equipmentRepo.listStoreroom();
    expect(storeroom).toHaveLength(1);
    expect(storeroom[0]!.id).toBe(eq.id);

    await equipmentRepo.assign(eq.id, tankId);
    expect((await equipmentRepo.get(eq.id))?.tank_id).toBe(tankId);
    expect(await equipmentRepo.listStoreroom()).toHaveLength(0);
    expect(await equipmentRepo.listByTank(tankId)).toHaveLength(1);
  });
});
