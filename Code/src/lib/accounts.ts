import type { Invoice } from "./repos/invoices";
import { rowTotal, type BudgetRow } from "./budget";

export type InvoiceStatus = "paid" | "overdue" | "unpaid";

export interface DateRange {
  from?: string;
  to?: string;
}

const cents = (x: number) => Math.round(x * 100) / 100;
const d10 = (s: string) => s.slice(0, 10);

function inRange(iso: string, r: DateRange): boolean {
  const d = d10(iso);
  return (!r.from || d >= d10(r.from)) && (!r.to || d <= d10(r.to));
}

export function invoiceStatus(inv: Invoice, todayIso: string): InvoiceStatus {
  if (inv.paid_date_iso) return "paid";
  if (inv.due_date_iso && d10(inv.due_date_iso) < d10(todayIso)) return "overdue";
  return "unpaid";
}

const sum = (xs: number[]) => cents(xs.reduce((a, b) => a + b, 0));

export function partyReport(
  party: "supplier" | "customer",
  partyId: number,
  rows: BudgetRow[],
  invoices: Invoice[],
  range: DateRange,
) {
  const myRows = rows
    .filter((r) => (party === "supplier" ? r.supplierId : r.customerId) === partyId && inRange(r.dateIso, range))
    .sort((a, b) => d10(b.dateIso).localeCompare(d10(a.dateIso)));
  const myInvoices = invoices
    .filter((i) => (party === "supplier" ? i.supplier_id : i.customer_id) === partyId && inRange(i.issue_date_iso, range))
    .filter((i) => i.draft !== 1) // 39-help-01: a draft is not owed yet
    .sort((a, b) => d10(b.issue_date_iso).localeCompare(d10(a.issue_date_iso)));
  const invoiced = sum(myInvoices.map((i) => i.total));
  const paid = sum(myInvoices.filter((i) => i.paid_date_iso).map((i) => i.total));
  return {
    rows: myRows,
    invoices: myInvoices,
    spent: sum(myRows.filter((r) => r.kind === "expense").map(rowTotal)),
    earned: sum(myRows.filter((r) => r.kind === "income").map(rowTotal)),
    invoiced,
    paid,
    outstanding: cents(invoiced - paid),
  };
}

export function monthlyOverview(rows: BudgetRow[], range: DateRange) {
  const by = new Map<string, { income: number; expense: number }>();
  for (const r of rows) {
    if (!inRange(r.dateIso, range)) continue;
    const m = r.dateIso.slice(0, 7);
    const e = by.get(m) ?? { income: 0, expense: 0 };
    e[r.kind] += rowTotal(r);
    by.set(m, e);
  }
  return [...by.keys()].sort().map((month) => {
    const e = by.get(month)!;
    const income = cents(e.income);
    const expense = cents(e.expense);
    return { month, income, expense, net: cents(income - expense) };
  });
}

export function balances(invoices: Invoice[], todayIso: string) {
  const open = invoices.filter((i) => !i.paid_date_iso && i.draft !== 1); // 39-help-01: drafts are not owed
  const tot = (dir: Invoice["direction"], overdueOnly: boolean) =>
    sum(
      open
        .filter((i) => i.direction === dir && (!overdueOnly || invoiceStatus(i, todayIso) === "overdue"))
        .map((i) => i.total),
    );
  return {
    receivable: tot("sale", false),
    overdueReceivable: tot("sale", true),
    payable: tot("purchase", false),
    overduePayable: tot("purchase", true),
  };
}
