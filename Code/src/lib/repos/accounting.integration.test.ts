import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb, getDb } from "../db";
import { customersRepo } from "./customers";
import { invoicesRepo } from "./invoices";
import { suppliersRepo } from "./suppliers";
import { budgetRepo } from "./budget";
import { deleteTank } from "./tanks";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

type Row = Record<string, unknown>;
const entries = async () => (await getDb()).select<Row[]>("SELECT * FROM budget_entries ORDER BY id");

const addTank = async (id: string) =>
  (await getDb()).execute(
    `INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding, created_at, updated_at)
     VALUES ($1, $2, 'kit', '[]', 0, 0, '2026-01-01', '2026-01-01')`,
    [id, id],
  );

const addEquipment = async (tankId: string, supplierId: number | null): Promise<number> => {
  const res = await (await getDb()).execute(
    `INSERT INTO tank_equipment (tank_id, category, name, purchase_date_iso, price_paid, condition, notes, created_at, supplier_id)
     VALUES ($1, 'filter', 'Canister filter', '2026-01-05', 120, 'good', '', '2026-01-05', $2)`,
    [tankId, supplierId],
  );
  return Number(res.lastInsertId);
};

describe("customers (35-build-01 T236.1)", () => {
  it("a customer has every field a supplier has", async () => {
    const c = await customersRepo.add({
      name: "Bob's Fish Room", address: "1 High St", address_line2: "Unit 2", postal_code: "LS1 1AA",
      city: "Leeds", country: "UK", phone: "0113", email: "bob@example.com", url: "https://bob.example",
      contact: "Bob", notes: "Buys guppies",
    });
    expect(c).toMatchObject({
      name: "Bob's Fish Room", address: "1 High St", address_line2: "Unit 2", postal_code: "LS1 1AA",
      city: "Leeds", country: "UK", phone: "0113", email: "bob@example.com", url: "https://bob.example",
      contact: "Bob", notes: "Buys guppies", hidden: 0,
    });
    const bare = await customersRepo.add({ name: "Walk-in" });
    expect(bare.city).toBeNull();
    const updated = await customersRepo.update(bare.id, { name: "Walk-in buyer", city: "York" });
    expect(updated).toMatchObject({ name: "Walk-in buyer", city: "York" });
    expect((await customersRepo.get(c.id))?.name).toBe("Bob's Fish Room");
    expect((await customersRepo.list()).map((x) => x.name)).toEqual(["Bob's Fish Room", "Walk-in buyer"]);
  });

  it("removing an unused customer deletes it; one used by an invoice or an income is hidden", async () => {
    const unused = await customersRepo.add({ name: "Gone" });
    expect(await customersRepo.remove(unused.id)).toBe("deleted");

    const byInvoice = await customersRepo.add({ name: "Invoiced" });
    await invoicesRepo.add({ direction: "sale", customer_id: byInvoice.id, issue_date_iso: "2026-02-01", total: 10 });
    expect(await customersRepo.remove(byInvoice.id)).toBe("hidden");

    const byIncome = await customersRepo.add({ name: "Paid cash" });
    await budgetRepo.addEntry({ kind: "income", line: "fish", label: "Guppies", customer_id: byIncome.id, unit_price: 2, quantity: 5, date_iso: "2026-02-02" });
    expect(await customersRepo.remove(byIncome.id)).toBe("hidden");

    expect((await customersRepo.list()).map((x) => x.name)).toEqual([]);
    expect((await customersRepo.list({ includeHidden: true })).map((x) => x.name).sort()).toEqual(["Invoiced", "Paid cash"]);
  });
});

describe("invoices (35-build-01 T236.1)", () => {
  it("a sales invoice marked paid books one income for its customer; unmarking or deleting removes it", async () => {
    const c = await customersRepo.add({ name: "Bob" });
    const inv = await invoicesRepo.add({
      direction: "sale", number: "S-001", customer_id: c.id, issue_date_iso: "2026-02-01",
      due_date_iso: "2026-02-15", total: 45.5, notes: "10 guppies",
    });
    expect(inv).toMatchObject({ direction: "sale", number: "S-001", customer_id: c.id, total: 45.5, paid_date_iso: null });
    expect(await entries()).toHaveLength(0);

    const paid = await invoicesRepo.markPaid(inv.id, "2026-02-10");
    expect(paid.paid_date_iso).toBe("2026-02-10");
    const booked = await entries();
    expect(booked).toHaveLength(1);
    expect(booked[0]).toMatchObject({
      kind: "income", customer_id: c.id, invoice_id: inv.id, unit_price: 45.5, quantity: 1, date_iso: "2026-02-10",
    });
    expect(String(booked[0]!.label)).toContain("S-001");

    await invoicesRepo.markPaid(inv.id, "2026-02-11");
    expect(await entries()).toHaveLength(1);

    expect((await invoicesRepo.markPaid(inv.id, null)).paid_date_iso).toBeNull();
    expect(await entries()).toHaveLength(0);

    await invoicesRepo.markPaid(inv.id, "2026-02-12");
    await invoicesRepo.remove(inv.id);
    expect(await entries()).toHaveLength(0);
    expect(await invoicesRepo.get(inv.id)).toBeUndefined();
  });

  it("a supplier's invoice books an expense when paid, unless it is the invoice for a piece of equipment", async () => {
    await addTank("tank-A");
    const s = await suppliersRepo.add({ name: "Aqua Shop" });
    const plain = await invoicesRepo.add({ direction: "purchase", supplier_id: s.id, issue_date_iso: "2026-03-01", total: 30 });
    await invoicesRepo.markPaid(plain.id, "2026-03-02");
    const booked = await entries();
    expect(booked).toHaveLength(1);
    expect(booked[0]).toMatchObject({ kind: "expense", supplier_id: s.id, invoice_id: plain.id, unit_price: 30 });

    const eq = await addEquipment("tank-A", s.id);
    const forKit = await invoicesRepo.add({
      direction: "purchase", supplier_id: s.id, equipment_id: eq, tank_id: "tank-A", issue_date_iso: "2026-01-05",
      total: 120, warranty_until_iso: "2028-01-05", document_path: "documents/ab/cd/abcd.pdf", document_name: "receipt.pdf",
    });
    await invoicesRepo.markPaid(forKit.id, "2026-01-05");
    expect(await entries()).toHaveLength(1);

    const list = await invoicesRepo.listForEquipment(eq);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ warranty_until_iso: "2028-01-05", document_path: "documents/ab/cd/abcd.pdf", document_name: "receipt.pdf" });
  });

  it("list filters by direction, newest issue date first; update changes fields", async () => {
    const s = await suppliersRepo.add({ name: "Shop" });
    const c = await customersRepo.add({ name: "Buyer" });
    await invoicesRepo.add({ direction: "purchase", supplier_id: s.id, issue_date_iso: "2026-01-01", total: 1 });
    const later = await invoicesRepo.add({ direction: "purchase", supplier_id: s.id, issue_date_iso: "2026-04-01", total: 2 });
    await invoicesRepo.add({ direction: "sale", customer_id: c.id, issue_date_iso: "2026-02-01", total: 3 });
    expect((await invoicesRepo.list()).length).toBe(3);
    expect((await invoicesRepo.list({ direction: "purchase" })).map((i) => i.total)).toEqual([2, 1]);
    expect((await invoicesRepo.list({ direction: "sale" })).map((i) => i.total)).toEqual([3]);
    const u = await invoicesRepo.update(later.id, { total: 2.5, number: "P-9", due_date_iso: "2026-04-30" });
    expect(u).toMatchObject({ total: 2.5, number: "P-9", due_date_iso: "2026-04-30", supplier_id: s.id });
  });

  it("a negative total or an unknown direction is refused by the table", async () => {
    await expect(invoicesRepo.add({ direction: "sale", issue_date_iso: "2026-01-01", total: -1 })).rejects.toThrow();
    await expect(
      invoicesRepo.add({ direction: "refund" as never, issue_date_iso: "2026-01-01", total: 1 }),
    ).rejects.toThrow();
  });

  it("a supplier used only by an invoice is hidden, not deleted", async () => {
    const s = await suppliersRepo.add({ name: "Invoice only" });
    await invoicesRepo.add({ direction: "purchase", supplier_id: s.id, issue_date_iso: "2026-01-01", total: 5 });
    expect(await suppliersRepo.remove(s.id)).toBe("hidden");
  });

  it("removing a tank keeps its invoices, detached from the tank", async () => {
    await addTank("tank-B");
    const inv = await invoicesRepo.add({ direction: "purchase", tank_id: "tank-B", issue_date_iso: "2026-01-01", total: 5 });
    await deleteTank("tank-B");
    expect((await invoicesRepo.get(inv.id))?.tank_id).toBeNull();
  });
});

describe("budget rows know their customer and supplier (35-build-01 T236.1)", () => {
  it("an income entry carries customerId; an equipment price carries its supplierId", async () => {
    await addTank("tank-A");
    const c = await customersRepo.add({ name: "Bob" });
    const s = await suppliersRepo.add({ name: "Shop" });
    const e = await budgetRepo.addEntry({ kind: "income", line: "fish", label: "Guppies", customer_id: c.id, unit_price: 2, quantity: 5, date_iso: "2026-02-02" });
    expect(e.customer_id).toBe(c.id);
    await addEquipment("tank-A", s.id);
    const rows = await budgetRepo.allRows();
    expect(rows.find((r) => r.label === "Guppies")).toMatchObject({ customerId: c.id });
    expect(rows.find((r) => r.label === "Canister filter")).toMatchObject({ supplierId: s.id });
  });
});
