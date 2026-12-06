export interface BudgetRow {
  kind: "expense" | "income";
  line: string;
  label: string;
  category: string;
  unitPrice: number;
  quantity: number;
  dateIso: string;
  tankId: string | null;
  id?: number;
  supplierId?: number | null;
  customerId?: number | null;
  categoryId?: number | null;
}

export function rowTotal(r: BudgetRow): number {
  return r.unitPrice * r.quantity;
}

export function forTank(rows: BudgetRow[], tankId: string | null): BudgetRow[] {
  if (tankId === null) return rows;
  return rows.filter((r) => r.tankId === tankId || r.tankId === null);
}

export interface GeneralBudget {
  expenses: Record<string, number>;
  incomes: Record<string, number>;
  totalExpenses: number;
  totalIncomes: number;
  balance: number;
}

export function general(rows: BudgetRow[]): GeneralBudget {
  const expenses: Record<string, number> = {};
  const incomes: Record<string, number> = {};
  for (const r of rows) {
    const t = rowTotal(r);
    if (r.kind === "expense") expenses[r.line] = (expenses[r.line] ?? 0) + t;
    else incomes[r.line] = (incomes[r.line] ?? 0) + t;
  }
  const totalExpenses = Object.values(expenses).reduce((s, n) => s + n, 0);
  const totalIncomes = Object.values(incomes).reduce((s, n) => s + n, 0);
  return {
    expenses,
    incomes,
    totalExpenses,
    totalIncomes,
    balance: totalIncomes - totalExpenses,
  };
}

export interface CategoryRow {
  name: string;
  total: number;
  pct: number;
}

export function byCategory(rows: BudgetRow[]): CategoryRow[] {
  const totals: Record<string, number> = {};
  let total = 0;
  for (const r of rows) {
    if (r.kind !== "expense") continue;
    const t = rowTotal(r);
    totals[r.category] = (totals[r.category] ?? 0) + t;
    total += t;
  }
  const out: CategoryRow[] = Object.entries(totals).map(([name, amt]) => ({
    name,
    total: amt,
    pct: Number(((total > 0 ? amt / total : 0) * 100).toFixed(1)),
  }));
  out.sort((a, b) => b.total - a.total);
  return out;
}

export interface PriceTableRow {
  name: string;
  quantity: number;
  min: number;
  max: number;
  avg: number;
  total: number;
}

export function priceTable(
  rows: BudgetRow[],
  line: string,
  kind: "expense" | "income",
): PriceTableRow[] {
  const groups: Record<string, PriceTableRow> = {};
  for (const r of rows) {
    if (r.line !== line || r.kind !== kind) continue;
    const g =
      groups[r.label] ??
      (groups[r.label] = {
        name: r.label,
        quantity: 0,
        min: Infinity,
        max: -Infinity,
        avg: 0,
        total: 0,
      });
    const t = rowTotal(r);
    g.quantity += r.quantity;
    g.min = Math.min(g.min, r.unitPrice);
    g.max = Math.max(g.max, r.unitPrice);
    g.total += t;
  }
  for (const g of Object.values(groups)) g.avg = Number((g.total / g.quantity).toFixed(2));
  const out = Object.values(groups);
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

export interface PowerGroup {
  name: string;
  categories: readonly string[];
}

export const POWER_GROUPS: PowerGroup[] = [
  { name: "Filters", categories: ["filter", "media"] },
  { name: "Lights", categories: ["light"] },
  { name: "Pumps", categories: ["pump", "air"] },
  { name: "Heaters", categories: ["heater"] },
  { name: "Others", categories: [] },
];

export interface PowerItem {
  name: string;
  category: string;
  watts: number | null;
  hours_per_day: number | null;
  qty?: number | null;
  is_archived: number; // INTEGER-boolean, as elsewhere in the app
}

export interface PowerRow {
  model: string;
  quantity: number;
  kwhDay: number;
  costDay: number;
  unknownPower?: boolean;
}

export interface PowerGroupResult {
  group: string;
  kwhDay: number;
  costDay: number;
  rows: PowerRow[];
}

export function electricity(
  items: PowerItem[],
  kwhPrice: number,
): PowerGroupResult[] {
  const buckets = new Map<string, PowerItem[]>();
  for (const g of POWER_GROUPS) buckets.set(g.name, []);

  const ownerOf = (category: string) =>
    POWER_GROUPS.find((g) => g.name !== "Others" && g.categories.includes(category));

  for (const it of items) {
    if (it.is_archived) continue;
    const name = ownerOf(it.category)?.name ?? "Others";
    buckets.get(name)!.push(it);
  }

  const out: PowerGroupResult[] = [];
  for (const g of POWER_GROUPS) {
    const inGroup = buckets.get(g.name)!;
    if (inGroup.length === 0) continue;
    const rows: PowerRow[] = inGroup.map((it) => {
      const watts = it.watts ?? 0;
      const hours = it.hours_per_day ?? 0;
      const qty = Number(it.qty) > 0 ? Number(it.qty) : 1;
      const kwhDay = (watts * hours * qty) / 1000;
      const row: PowerRow = { model: it.name, quantity: qty, kwhDay, costDay: kwhDay * kwhPrice };
      if (it.watts == null || it.hours_per_day == null) row.unknownPower = true;
      return row;
    });
    const kwhDay = rows.reduce((s, r) => s + r.kwhDay, 0);
    out.push({ group: g.name, kwhDay, costDay: kwhDay * kwhPrice, rows });
  }
  return out;
}

const monthKey = (r: BudgetRow): string | null => {
  const m = /^(\d{4}-\d{2})/.exec(r.dateIso);
  return m?.[1] ?? null;
};

const yearKey = (r: BudgetRow): string | null => {
  const m = /^(\d{4})/.exec(r.dateIso);
  return m?.[1] ?? null;
};

export interface MonthTotal {
  month: string;
  total: number;
}

export function byMonth(rows: BudgetRow[]): MonthTotal[] {
  const totals: Record<string, number> = {};
  for (const r of rows) {
    const k = monthKey(r);
    if (k === null) continue;
    totals[k] = (totals[k] ?? 0) + rowTotal(r);
  }
  return Object.entries(totals)
    .map(([month, total]) => ({ month, total }))
    .sort((a, b) => b.month.localeCompare(a.month));
}

export interface YearTotal {
  year: string;
  total: number;
}

export function byYear(rows: BudgetRow[]): YearTotal[] {
  const totals: Record<string, number> = {};
  for (const r of rows) {
    const k = yearKey(r);
    if (k === null) continue;
    totals[k] = (totals[k] ?? 0) + rowTotal(r);
  }
  return Object.entries(totals)
    .map(([year, total]) => ({ year, total }))
    .sort((a, b) => b.year.localeCompare(a.year));
}

export interface SupplierTotal {
  supplier: string;
  total: number;
  count: number;
}

const NO_SUPPLIER = "No supplier";

export function bySupplier(
  rows: BudgetRow[],
  suppliers: { id: number; name: string }[],
): SupplierTotal[] {
  const nameOf = (id: number | null | undefined): string =>
    id == null
      ? NO_SUPPLIER
      : suppliers.find((s) => s.id === id)?.name ?? NO_SUPPLIER;

  const totals: Record<string, SupplierTotal> = {};
  for (const r of rows) {
    const name = nameOf(r.supplierId);
    const acc = totals[name] ?? (totals[name] = { supplier: name, total: 0, count: 0 });
    acc.total += rowTotal(r);
    acc.count += 1;
  }
  return Object.values(totals).sort(
    (a, b) => b.total - a.total || a.supplier.localeCompare(b.supplier),
  );
}
