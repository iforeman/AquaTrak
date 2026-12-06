import { lineHash, type StatementLine } from "./statements";

export type MoneyKind = "expense" | "income";

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface CategoryRule {
  id: number;
  pattern: string;
  match: "contains" | "starts" | "regex";
  category_id: number | null;
  kind: MoneyKind | null;
  priority: number;
}

export type RuledLine<T extends StatementLine = StatementLine> = T & {
  category_id: number | null;
  rule_id: number | null;
};

function matches(rule: CategoryRule, description: string): boolean {
  if (rule.match === "regex") {
    try {
      return new RegExp(rule.pattern, "i").test(description);
    } catch {
      return false; // a broken pattern never matches
    }
  }
  const text = description.toLowerCase();
  const pattern = rule.pattern.toLowerCase();
  return rule.match === "starts" ? text.startsWith(pattern) : text.includes(pattern);
}

export function applyRules<T extends StatementLine>(lines: T[], rules: CategoryRule[]): RuledLine<T>[] {
  const ordered = [...rules].sort((a, b) => b.priority - a.priority || a.id - b.id);
  return lines.map((line) => {
    const rule = ordered.find(
      (r) => (r.kind === null || (r.kind === "expense" ? line.amount < 0 : line.amount > 0)) && matches(r, line.description),
    );
    return { ...line, category_id: rule?.category_id ?? null, rule_id: rule?.id ?? null };
  });
}

export function findDuplicates(lines: StatementLine[], existingHashes: ReadonlySet<string>): boolean[] {
  const seen = new Set(existingHashes);
  return lines.map((line) => {
    const hash = lineHash(line);
    const repeat = seen.has(hash);
    seen.add(hash);
    return repeat;
  });
}

export interface MoneyEntry {
  date_iso: string;
  label: string;
  amount: number;
  kind: MoneyKind;
}

export interface RecurringCost {
  label: string;
  every: "week" | "month" | "year";
  amount: number;
  count: number;
  next_iso: string;
}

const PERIODS = [
  { every: "week", min: 6, max: 8 },
  { every: "month", min: 27, max: 33 },
  { every: "year", min: 358, max: 372 },
] as const;

const days = (from: string, to: string) => (Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86_400_000;

function after(dateIso: string, every: RecurringCost["every"]): string {
  const [y, m, d] = dateIso.slice(0, 10).split("-").map(Number) as [number, number, number];
  if (every === "week") return new Date(Date.UTC(y, m - 1, d + 7)).toISOString().slice(0, 10);
  const year = every === "year" ? y + 1 : y;
  const month = every === "month" ? m : m - 1; // from 0
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(d, last))).toISOString().slice(0, 10);
}

export function findRecurring(entries: MoneyEntry[]): RecurringCost[] {
  const groups = new Map<string, MoneyEntry[]>();
  for (const e of entries) {
    if (e.kind !== "expense") continue;
    const key = e.label.toLowerCase().replace(/\s+/g, " ").trim();
    const group = groups.get(key);
    if (group) group.push(e);
    else groups.set(key, [e]);
  }
  const found: RecurringCost[] = [];
  for (const group of groups.values()) {
    if (group.length < 3) continue;
    const amounts = group.map((e) => e.amount).sort((a, b) => a - b);
    const mid = Math.floor(amounts.length / 2);
    const median = amounts.length % 2 ? amounts[mid]! : (amounts[mid - 1]! + amounts[mid]!) / 2;
    if (amounts.some((a) => Math.abs(a - median) > Math.abs(median) * 0.05 + 1e-9)) continue;
    const dated = [...group].sort((a, b) => a.date_iso.localeCompare(b.date_iso));
    const gaps = dated.slice(1).map((e, i) => days(dated[i]!.date_iso, e.date_iso));
    const period = PERIODS.find((p) => gaps.every((g) => g >= p.min && g <= p.max));
    if (!period) continue;
    const latest = dated[dated.length - 1]!;
    found.push({
      label: latest.label,
      every: period.every,
      amount: round2(amounts.reduce((sum, a) => sum + a, 0) / amounts.length),
      count: group.length,
      next_iso: after(latest.date_iso, period.every),
    });
  }
  return found.sort((a, b) => a.label.toLowerCase().localeCompare(b.label.toLowerCase()));
}

export interface CategoryEntry {
  category_id: number | null;
  date_iso: string;
  total: number;
  kind: MoneyKind;
}

function spending(entries: CategoryEntry[], month: string): Map<number | null, number> {
  const sums = new Map<number | null, number>();
  for (const e of entries) {
    if (e.kind !== "expense" || !e.date_iso.startsWith(month)) continue;
    sums.set(e.category_id, round2((sums.get(e.category_id) ?? 0) + e.total));
  }
  return sums;
}

export interface BudgetProgress {
  category_id: number;
  budget: number;
  spent: number;
  left: number;
  pct: number;
  level: "ok" | "near" | "over";
}

export function budgetProgress(
  budgets: { category_id: number; monthly: number }[],
  entries: CategoryEntry[],
  month: string,
): BudgetProgress[] {
  const sums = spending(entries, month);
  return budgets.map(({ category_id, monthly }) => {
    const spent = sums.get(category_id) ?? 0;
    const ratio = monthly > 0 ? spent / monthly : spent > 0 ? Infinity : 0;
    return {
      category_id,
      budget: monthly,
      spent,
      left: round2(monthly - spent),
      pct: Number.isFinite(ratio) ? Math.round(ratio * 100) : 100,
      level: ratio > 1 ? "over" : ratio >= 0.8 ? "near" : "ok",
    };
  });
}

export interface MonthChange {
  category_id: number | null;
  a: number;
  b: number;
  change: number;
  pct: number | null;
}

export function compareMonths(entries: CategoryEntry[], monthA: string, monthB: string): MonthChange[] {
  const first = spending(entries, monthA);
  const second = spending(entries, monthB);
  const ids = [...new Set([...first.keys(), ...second.keys()])];
  ids.sort((x, y) => (x === null ? 1 : y === null ? -1 : x - y));
  return ids.map((category_id) => {
    const a = first.get(category_id) ?? 0;
    const b = second.get(category_id) ?? 0;
    const change = round2(b - a);
    return { category_id, a, b, change, pct: a === 0 ? null : Math.round((change / a) * 100) };
  });
}

export interface InvoiceTotals {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
}

export function invoiceTotals(
  lines: { quantity: number; unit_price: number }[],
  pct: { discount_pct?: number; tax_pct?: number },
): InvoiceTotals {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.quantity * l.unit_price, 0));
  const discount = round2((subtotal * (pct.discount_pct ?? 0)) / 100);
  const tax = round2(((subtotal - discount) * (pct.tax_pct ?? 0)) / 100);
  return { subtotal, discount, tax, total: round2(subtotal - discount + tax) };
}

export function nextInvoiceNumber(existing: string[], prefix: string, year: number): string {
  const head = `${prefix}-${year}-`;
  const used = existing
    .filter((n) => n.startsWith(head))
    .map((n) => n.slice(head.length))
    .filter((n) => /^\d{3,}$/.test(n))
    .map(Number);
  return `${head}${String(Math.max(0, ...used) + 1).padStart(3, "0")}`;
}

export type InvoiceStatus = "draft" | "paid" | "overdue" | "pending";

export function invoiceStatus(
  invoice: { draft: number; paid_date_iso: string | null; due_date_iso: string | null },
  todayIso: string,
): InvoiceStatus {
  if (invoice.draft === 1) return "draft";
  if (invoice.paid_date_iso) return "paid";
  return invoice.due_date_iso && invoice.due_date_iso < todayIso ? "overdue" : "pending";
}

export interface Contact {
  id: number;
  name: string;
  email?: string | null;
  phone?: string | null;
}

export interface ContactDuplicate {
  a: number;
  b: number;
  why: "name" | "email" | "phone";
}

const REASONS = ["name", "email", "phone"] as const;

function contactKeys(c: Contact): Record<ContactDuplicate["why"], string> {
  const name = c.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const phone = (c.phone ?? "").replace(/\D/g, "");
  return {
    name: name.length >= 3 ? name : "",
    email: (c.email ?? "").toLowerCase().trim(),
    phone: phone.length >= 6 ? phone : "",
  };
}

export function contactDuplicates(contacts: Contact[]): ContactDuplicate[] {
  const keyed = [...contacts].sort((x, y) => x.id - y.id).map((c) => ({ id: c.id, keys: contactKeys(c) }));
  const pairs: ContactDuplicate[] = [];
  keyed.forEach((x, i) => {
    for (const y of keyed.slice(i + 1)) {
      const why = REASONS.find((k) => x.keys[k] !== "" && x.keys[k] === y.keys[k]);
      if (why) pairs.push({ a: x.id, b: y.id, why });
    }
  });
  return pairs;
}
