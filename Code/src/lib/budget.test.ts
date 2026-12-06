import { describe, it, expect } from "vitest";
import {
  rowTotal,
  forTank,
  general,
  byCategory,
  priceTable,
  electricity,
  POWER_GROUPS,
  byMonth,
  byYear,
  bySupplier,
  type BudgetRow,
} from "./budget";

function row(partial: Partial<BudgetRow>): BudgetRow {
  return {
    kind: "expense",
    line: "food",
    label: "Fish food",
    category: "Food",
    unitPrice: 1,
    quantity: 1,
    dateIso: "2026-01-01",
    tankId: null,
    ...partial,
  };
}

describe("rowTotal", () => {
  it("is unitPrice times quantity", () => {
    expect(rowTotal(row({ unitPrice: 3.5, quantity: 2 }))).toBe(7);
    expect(rowTotal(row({ unitPrice: 0, quantity: 9 }))).toBe(0);
  });
});

describe("forTank", () => {
  it("keeps null-tank (shared) rows for any tank and returns all when tankId is null", () => {
    const rows = [
      row({ label: "shared", tankId: null }),
      row({ label: "t1 only", tankId: "t1" }),
      row({ label: "t2 only", tankId: "t2" }),
    ];
    expect(forTank(rows, null).map((r) => r.label)).toEqual([
      "shared",
      "t1 only",
      "t2 only",
    ]);
    expect(forTank(rows, "t1").map((r) => r.label)).toEqual(["shared", "t1 only"]);
    expect(forTank(rows, "t2").map((r) => r.label)).toEqual(["shared", "t2 only"]);
    expect(forTank(rows, "gone").map((r) => r.label)).toEqual(["shared"]);
  });
});

describe("general", () => {
  it("totals two expenses and one income, balance is incomes minus expenses", () => {
    const rows = [
      row({ kind: "expense", line: "food", label: "Fish food", category: "Food", unitPrice: 4, quantity: 2 }),
      row({ kind: "expense", line: "media", label: "Filter media", category: "Maintenance", unitPrice: 6, quantity: 1 }),
      row({ kind: "income", line: "gift", label: "Gift", category: "Other", unitPrice: 10, quantity: 1 }),
    ];
    const g = general(rows);
    expect(g.expenses).toEqual({ food: 8, media: 6 });
    expect(g.incomes).toEqual({ gift: 10 });
    expect(g.totalExpenses).toBe(14);
    expect(g.totalIncomes).toBe(10);
    expect(g.balance).toBe(-4);
  });

  it("sums the same line over several rows", () => {
    const g = general([
      row({ line: "food", unitPrice: 3, quantity: 1 }),
      row({ line: "food", unitPrice: 2, quantity: 1 }),
    ]);
    expect(g.expenses).toEqual({ food: 5 });
    expect(g.totalExpenses).toBe(5);
    expect(g.balance).toBe(-5);
  });
});

describe("byCategory", () => {
  it("groups expense rows by category, largest first, with a 1-decimal pct", () => {
    const rows = [
      row({ category: "Lights", unitPrice: 50, quantity: 1 }),
      row({ category: "Pumps", unitPrice: 20, quantity: 1 }),
      row({ category: "Food", unitPrice: 10, quantity: 1 }),
      row({ kind: "income", category: "Gifts", unitPrice: 99, quantity: 1 }),
    ];
    const out = byCategory(rows);
    expect(out.map((c) => c.name)).toEqual(["Lights", "Pumps", "Food"]);
    expect(out[0]!.total).toBe(50);
    expect(out[0]!.pct).toBe(62.5);
    expect(out[1]!.pct).toBe(25);
    expect(out[1]!.total).toBe(20);
    expect(out[2]!.pct).toBe(12.5);
    expect(out[2]!.total).toBe(10);
    const sum = out.reduce((s, c) => s + c.pct, 0);
    expect(sum).toBe(100);
  });

  it("rounds a repeating share to one decimal", () => {
    const out = byCategory([
      row({ category: "a", unitPrice: 10, quantity: 1 }),
      row({ category: "b", unitPrice: 10, quantity: 1 }),
      row({ category: "c", unitPrice: 10, quantity: 1 }),
    ]);
    expect(out[0]!.pct).toBe(33.3);
  });
});

describe("priceTable", () => {
  it("groups by label, sorted by name, with min/max/avg/total", () => {
    const rows = [
      row({ label: "Tetra food", unitPrice: 3, quantity: 1 }),
      row({ label: "Tetra food", unitPrice: 3, quantity: 1 }),
      row({ label: "Tetra food", unitPrice: 6, quantity: 1 }),
      row({ label: "Big food", unitPrice: 9, quantity: 1 }),
      row({ kind: "income", label: "Gift", unitPrice: 100, quantity: 1 }),
    ];
    const out = priceTable(rows, "food", "expense");
    expect(out.map((r) => r.name)).toEqual(["Big food", "Tetra food"]);
    const tetra = out.find((r) => r.name === "Tetra food")!;
    expect(tetra).toMatchObject({ quantity: 3, min: 3, max: 6, avg: 4, total: 12 });
    const big = out.find((r) => r.name === "Big food")!;
    expect(big).toMatchObject({ quantity: 1, min: 9, max: 9, avg: 9, total: 9 });
  });

  it("filters by line", () => {
    const rows = [
      row({ line: "food", label: "Food", unitPrice: 3, quantity: 1 }),
      row({ line: "media", label: "Media", unitPrice: 7, quantity: 1 }),
    ];
    const out = priceTable(rows, "food", "expense");
    expect(out.map((r) => r.name)).toEqual(["Food"]);
    expect(out[0]!.total).toBe(3);
  });
});

describe("electricity", () => {
  it("groups a 50 W light at 10 h as 0.5 kWh and prices it at 0.30", () => {
    const out = electricity(
      [{ name: "HaiLight", category: "light", watts: 50, hours_per_day: 10, is_archived: 0 }],
      0.3,
    );
    expect(out.map((g) => g.group)).toEqual(["Lights"]);
    const lights = out[0]!;
    expect(lights.kwhDay).toBe(0.5);
    expect(lights.costDay).toBeCloseTo(0.15, 10);
    expect(lights.rows).toEqual([
      { model: "HaiLight", quantity: 1, kwhDay: 0.5, costDay: lights.rows[0]!.costDay },
    ]);
    expect(lights.rows[0]!.costDay).toBeCloseTo(0.15, 10);
  });

  it("skips archived items and counts a null watts or hours as 0", () => {
    const out = electricity(
      [
        { name: "Old light", category: "light", watts: 50, hours_per_day: 10, is_archived: 1 },
        { name: "No power", category: "light", watts: null, hours_per_day: 10, is_archived: 0 },
        { name: "No hours", category: "light", watts: 50, hours_per_day: null, is_archived: 0 },
      ],
      0.3,
    );
    expect(out.map((g) => g.group)).toEqual(["Lights"]);
    expect(out[0]!.kwhDay).toBe(0);
    expect(out[0]!.costDay).toBe(0);
    expect(out[0]!.rows.map((r) => r.model)).toEqual(["No power", "No hours"]);
    expect(out[0]!.rows.every((r) => r.unknownPower === true)).toBe(true);
  });

  it("catches an unnamed category in Others and follows the group order", () => {
    const out = electricity(
      [
        { name: "P", category: "pump", watts: 10, hours_per_day: 24, is_archived: 0 },
        { name: "Dose", category: "dose", watts: 200, hours_per_day: 1, is_archived: 0 },
        { name: "H", category: "heater", watts: 100, hours_per_day: 24, is_archived: 0 },
      ],
      0.1,
    );
    expect(out.map((g) => g.group)).toEqual(["Pumps", "Heaters", "Others"]);
    expect(out[0]!.kwhDay).toBe(0.24);
    expect(out[2]!.kwhDay).toBe(0.2);
  });

  it("prices a device's qty like that many single devices", () => {
    const two = electricity(
      [
        { name: "A", category: "light", watts: 10, hours_per_day: 10, qty: 2, is_archived: 0 },
        { name: "B", category: "light", watts: 10, hours_per_day: 10, qty: 2, is_archived: 0 },
      ],
      0.3,
    );
    const four = electricity(
      [
        { name: "A", category: "light", watts: 10, hours_per_day: 10, qty: 1, is_archived: 0 },
        { name: "B", category: "light", watts: 10, hours_per_day: 10, qty: 1, is_archived: 0 },
        { name: "C", category: "light", watts: 10, hours_per_day: 10, qty: 1, is_archived: 0 },
        { name: "D", category: "light", watts: 10, hours_per_day: 10, qty: 1, is_archived: 0 },
      ],
      0.3,
    );
    expect(two).toHaveLength(1);
    expect(four).toHaveLength(1);
    expect(two[0]!.kwhDay).toBeCloseTo(0.4, 10);
    expect(four[0]!.kwhDay).toBeCloseTo(0.4, 10);
    expect(two[0]!.costDay).toBe(four[0]!.costDay);
    expect(two[0]!.rows[0]!.quantity).toBe(2);
    expect(four[0]!.rows[0]!.quantity).toBe(1);
  });
});

describe("POWER_GROUPS", () => {
  it("lists the five buckets in order, with Others as the catch-all", () => {
    expect(POWER_GROUPS.map((g) => g.name)).toEqual([
      "Filters",
      "Lights",
      "Pumps",
      "Heaters",
      "Others",
    ]);
    expect(POWER_GROUPS.find((g) => g.name === "Others")!.categories).toEqual([]);
  });
});

describe("byMonth / byYear / bySupplier (Totals roll-ups)", () => {
  const suppliers = [
    { id: 1, name: "Alpha" },
    { id: 2, name: "Beta" },
  ];
  const rows: BudgetRow[] = [
    row({ supplierId: 1, dateIso: "2025-01-10", unitPrice: 10, quantity: 1 }),
    row({ supplierId: 1, dateIso: "2025-01-20", unitPrice: 5, quantity: 1 }),
    row({ supplierId: 2, dateIso: "2025-02-05", unitPrice: 20, quantity: 1 }),
  ];

  it("byMonth sums each month's rows, newest first", () => {
    expect(byMonth(rows)).toEqual([
      { month: "2025-02", total: 20 },
      { month: "2025-01", total: 15 },
    ]);
  });

  it("byYear sums each year's rows, newest first", () => {
    expect(byYear(rows)).toEqual([{ year: "2025", total: 35 }]);
  });

  it("bySupplier sums each store's rows and count, largest first", () => {
    expect(bySupplier(rows, suppliers)).toEqual([
      { supplier: "Beta", total: 20, count: 1 },
      { supplier: "Alpha", total: 15, count: 2 },
    ]);
  });

  it("leaves out rows without a date from byMonth and byYear", () => {
    const undated: BudgetRow[] = [
      rows[0]!,
      row({ supplierId: 1, dateIso: "", unitPrice: 100, quantity: 1 }),
    ];
    expect(byMonth(undated)).toEqual([{ month: "2025-01", total: 10 }]);
    expect(byYear(undated)).toEqual([{ year: "2025", total: 10 }]);
  });

  it("buckets a row that names no known supplier under \"No supplier\"", () => {
    const out = bySupplier(
      [
        row({ supplierId: 1, unitPrice: 5, quantity: 1 }),
        row({ supplierId: 99, unitPrice: 10, quantity: 1 }),
        row({ unitPrice: 3, quantity: 1 }),
      ],
      suppliers,
    );
    expect(out).toEqual([
      { supplier: "No supplier", total: 13, count: 2 },
      { supplier: "Alpha", total: 5, count: 1 },
    ]);
  });
});
