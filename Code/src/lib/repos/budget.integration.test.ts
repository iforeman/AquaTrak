import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb, getDb } from "../db";
import { budgetRepo } from "./budget";
import { ledgerRepo } from "./ledger";
import type { BudgetItem, BudgetEntry } from "./budget";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("budgetRepo (integration, migration 0013)", () => {
  it("adding a tank-bound expense entry lists it and logs one expense event", async () => {
    const tankId = "tank-A";
    const entry: BudgetEntry = await budgetRepo.addEntry({
      kind: "expense",
      line: "equipment",
      label: "Filter",
      tank_id: tankId,
      unit_price: 49.99,
      quantity: 1,
      date_iso: "2026-01-10",
    });

    expect(entry.id).toBeTypeOf("number");
    expect(entry.tank_id).toBe(tankId);
    const entries = await budgetRepo.listEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ kind: "expense", line: "equipment", label: "Filter" });

    const ledger = await ledgerRepo.listByTank(tankId);
    expect(ledger).toHaveLength(1);
    expect(ledger[0]!.event_type).toBe("expense");
    expect(ledger[0]!.source_type).toBe("budget_entries");
    expect(ledger[0]!.source_id).toBe(String(entry.id));
    expect(ledger[0]!.title).toBe("Filter: 1 × 49.99");
  });

  it("an entry with a null tank_id logs to no tank's ledger", async () => {
    await budgetRepo.addEntry({
      kind: "expense",
      line: "equipment",
      label: "Filter",
      tank_id: "tank-A",
      unit_price: 49.99,
      quantity: 1,
      date_iso: "2026-01-10",
    });
    const nullEntry = await budgetRepo.addEntry({
      kind: "income",
      line: "fish",
      label: "Sale",
      tank_id: null,
      unit_price: 10,
      quantity: 1,
      date_iso: "2026-01-11",
    });

    const entries = await budgetRepo.listEntries();
    expect(entries).toHaveLength(2);
    expect(entries.find((e) => e.id === nullEntry.id)).toMatchObject({ kind: "income", tank_id: null });

    const ledger = await ledgerRepo.listByTank("tank-A");
    expect(ledger).toHaveLength(1);
    expect(ledger[0]!.event_type).toBe("expense");
  });

  it("removing an entry deletes it", async () => {
    const entry = await budgetRepo.addEntry({
      kind: "expense",
      line: "electricity",
      label: "Water change",
      tank_id: "tank-A",
      unit_price: 2.5,
      quantity: 2,
      date_iso: "2026-02-01",
    });

    expect(await budgetRepo.listEntries()).toHaveLength(1);

    await budgetRepo.removeEntry(entry.id);
    expect(await budgetRepo.listEntries()).toHaveLength(0);
  });

  it("a hidden item is not listed", async () => {
    const visible: BudgetItem = await budgetRepo.addItem({
      designation: "Water change",
      category_id: 7,
      unit_price: 3,
    });
    await budgetRepo.addItem({ designation: "Retired product", hidden: 1 });

    const items = await budgetRepo.listItems();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ designation: "Water change", hidden: 0, id: visible.id });
  });

  it("allRows folds entries, stocked fish and tank prices into one BudgetRow each", async () => {
    const db = await getDb();

    await budgetRepo.addEntry({
      kind: "expense",
      line: "food",
      label: "Fish food",
      tank_id: "tank-A",
      unit_price: 5,
      quantity: 2,
      date_iso: "2026-01-10",
    });

    await db.execute(
      "INSERT INTO stock (tank_id, fish_id, qty, unit_cost, purchased_iso) VALUES ($1, $2, $3, $4, $5)",
      ["tank-A", "customfish", 6, 3.5, "2026-01-20"],
    );

    await db.execute(
      `INSERT INTO tanks
         (id, name, tank_kit_id, plants, is_quarantine, is_breeding,
          created_at, updated_at, price, setup_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      ["tank-A", "Nano", "kit", "[]", 0, 0, "2026-01-01", "2026-01-01", 12, "2026-02-01"],
    );

    const rows = await budgetRepo.allRows();

    expect(rows).toHaveLength(3);
    const byLine = (line: string) => rows.find((r) => r.line === line);

    expect(byLine("food")).toMatchObject({
      kind: "expense",
      label: "Fish food",
      category: "Other",
      unitPrice: 5,
      quantity: 2,
      tankId: "tank-A",
      dateIso: "2026-01-10",
    });
    expect(byLine("fish")).toMatchObject({
      kind: "expense",
      label: "customfish",
      category: "Livestock",
      unitPrice: 3.5,
      quantity: 6,
      tankId: "tank-A",
      dateIso: "2026-01-20",
    });
    expect(byLine("tank")).toMatchObject({
      kind: "expense",
      label: "Nano",
      category: "Equipment",
      unitPrice: 12,
      quantity: 1,
      tankId: "tank-A",
      dateIso: "2026-02-01",
    });
  });

  it("mirrors the entry's date and notes, and removing it clears the mirror", async () => {
    const entry = await budgetRepo.addEntry({
      kind: "expense",
      line: "other",
      label: "Filter wool",
      tank_id: "t1",
      unit_price: 3,
      date_iso: "2026-02-03",
      notes: "Spring clean",
    });
    const [event] = await ledgerRepo.listByTank("t1");
    expect(event!.occurred_at).toBe("2026-02-03");
    expect(event!.note).toBe("Spring clean");

    await budgetRepo.removeEntry(entry.id);
    expect(await ledgerRepo.listByTank("t1")).toEqual([]);
  });
});
