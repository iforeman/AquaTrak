import { describe, it, expect } from "vitest";
import { invoiceStatus, partyReport, monthlyOverview, balances } from "./accounts";
import type { BudgetRow } from "./budget";
import type { Invoice } from "./repos/invoices";

const row = (p: Partial<BudgetRow>): BudgetRow => ({
  kind: "expense", line: "other", label: "x", category: "Other", unitPrice: 1, quantity: 1, dateIso: "2026-01-01",
  tankId: null, ...p,
});
const inv = (p: Partial<Invoice>): Invoice =>
  ({
    id: 1, direction: "purchase", number: null, supplier_id: null, customer_id: null, tank_id: null, equipment_id: null,
    issue_date_iso: "2026-01-01", due_date_iso: null, total: 0, paid_date_iso: null, warranty_until_iso: null,
    document_path: null, document_name: null, notes: null, created_at: "2026-01-01", updated_at: "2026-01-01", ...p,
  }) as Invoice;

describe("invoiceStatus", () => {
  it("is paid once paid, overdue after its due date, otherwise unpaid", () => {
    expect(invoiceStatus(inv({ paid_date_iso: "2026-01-02", due_date_iso: "2026-01-01" }), "2026-05-01")).toBe("paid");
    expect(invoiceStatus(inv({ due_date_iso: "2026-04-30" }), "2026-05-01")).toBe("overdue");
    expect(invoiceStatus(inv({ due_date_iso: "2026-05-01" }), "2026-05-01")).toBe("unpaid");
    expect(invoiceStatus(inv({}), "2030-01-01")).toBe("unpaid");
  });
});

describe("partyReport", () => {
  const rows = [
    row({ supplierId: 1, unitPrice: 10, quantity: 2, dateIso: "2026-01-10", label: "a" }),
    row({ supplierId: 1, unitPrice: 5.56, dateIso: "2026-03-01", label: "b" }),
    row({ supplierId: 2, unitPrice: 99, dateIso: "2026-01-10", label: "other shop" }),
    row({ supplierId: 1, unitPrice: 7, dateIso: "2025-12-31", label: "before range" }),
    row({ kind: "income", customerId: 4, unitPrice: 12, quantity: 3, dateIso: "2026-02-01", label: "sale" }),
    row({ kind: "income", customerId: 5, unitPrice: 1, dateIso: "2026-02-01", label: "someone else" }),
  ];
  const invoices = [
    inv({ id: 1, supplier_id: 1, total: 20, paid_date_iso: "2026-01-11", issue_date_iso: "2026-01-10" }),
    inv({ id: 2, supplier_id: 1, total: 8.25, issue_date_iso: "2026-02-20" }),
    inv({ id: 3, supplier_id: 2, total: 50, issue_date_iso: "2026-02-20" }),
    inv({ id: 4, direction: "sale", customer_id: 4, total: 36, issue_date_iso: "2026-02-01" }),
  ];

  it("a supplier's spending and invoices in the range, newest first", () => {
    const r = partyReport("supplier", 1, rows, invoices, { from: "2026-01-01", to: "2026-12-31" });
    expect(r.rows.map((x) => x.label)).toEqual(["b", "a"]);
    expect(r.invoices.map((x) => x.id)).toEqual([2, 1]);
    expect(r.spent).toBe(25.56);
    expect(r.earned).toBe(0);
    expect(r.invoiced).toBe(28.25);
    expect(r.paid).toBe(20);
    expect(r.outstanding).toBe(8.25);
  });

  it("no range means everything; a customer's report counts income", () => {
    expect(partyReport("supplier", 1, rows, invoices, {}).spent).toBe(32.56);
    const c = partyReport("customer", 4, rows, invoices, {});
    expect(c.rows.map((x) => x.label)).toEqual(["sale"]);
    expect(c.earned).toBe(36);
    expect(c.spent).toBe(0);
    expect(c.invoiced).toBe(36);
    expect(c.outstanding).toBe(36);
  });
});

describe("monthlyOverview", () => {
  it("adds income and expenses per month, oldest first, with the net", () => {
    const rows = [
      row({ unitPrice: 10, dateIso: "2026-01-05" }),
      row({ unitPrice: 2.5, quantity: 2, dateIso: "2026-01-20" }),
      row({ kind: "income", unitPrice: 30, dateIso: "2026-03-02" }),
      row({ unitPrice: 4, dateIso: "2025-06-01" }),
    ];
    expect(monthlyOverview(rows, { from: "2026-01-01" })).toEqual([
      { month: "2026-01", income: 0, expense: 15, net: -15 },
      { month: "2026-03", income: 30, expense: 0, net: 30 },
    ]);
    expect(monthlyOverview(rows, {}).map((m) => m.month)).toEqual(["2025-06", "2026-01", "2026-03"]);
  });
});

describe("balances", () => {
  it("what customers still owe you and what you still owe suppliers, with the overdue part", () => {
    const b = balances(
      [
        inv({ direction: "sale", total: 40, due_date_iso: "2026-01-01" }),
        inv({ direction: "sale", total: 10 }),
        inv({ direction: "sale", total: 99, paid_date_iso: "2026-01-01" }),
        inv({ direction: "purchase", total: 12.5, due_date_iso: "2026-06-01" }),
        inv({ direction: "purchase", total: 7.5, due_date_iso: "2026-01-01" }),
      ],
      "2026-05-01",
    );
    expect(b).toEqual({ receivable: 50, overdueReceivable: 40, payable: 20, overduePayable: 7.5 });
  });
});
