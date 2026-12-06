import { describe, it, expect } from "vitest";
import { parseCsv, mapStatement, lineHash } from "./statements";
import { readXlsx, writeXlsx } from "./xlsx";
import {
  applyRules, findDuplicates, findRecurring, budgetProgress, compareMonths,
  invoiceTotals, nextInvoiceNumber, invoiceStatus, contactDuplicates,
} from "./hobby";

describe("parseCsv", () => {
  it("reads quotes, embedded commas, CRLF and a trailing newline", () => {
    expect(parseCsv('Date,Description,Amount\r\n01/11/2026,"Pets, Leeds",-12.50\r\n')).toEqual([
      ["Date", "Description", "Amount"],
      ["01/11/2026", "Pets, Leeds", "-12.50"],
    ]);
    expect(parseCsv('a,"say ""hi""",c')).toEqual([["a", 'say "hi"', "c"]]);
  });
  it("detects a semicolon delimiter", () => {
    expect(parseCsv("Date;Amount\n02/11/2026;3,50")).toEqual([["Date", "Amount"], ["02/11/2026", "3,50"]]);
  });
});

describe("mapStatement", () => {
  it("finds the columns, reads UK dates and signed amounts", () => {
    const lines = mapStatement([
      ["Transaction Date", "Details", "Amount"],
      ["01/11/2026", "PETS AT HOME", "£1,234.56"],
      ["02/11/2026", "Refund", "(12.30)"],
      ["2026-11-03", "Sold fry", "+20"],
      ["", "", ""],
    ]);
    expect(lines).toEqual([
      { date_iso: "2026-11-01", description: "PETS AT HOME", amount: 1234.56 },
      { date_iso: "2026-11-02", description: "Refund", amount: -12.3 },
      { date_iso: "2026-11-03", description: "Sold fry", amount: 20 },
    ]);
  });
  it("combines separate debit and credit columns (money out is negative)", () => {
    expect(mapStatement([["Date", "Description", "Paid out", "Paid in"], ["05/11/2026", "Shop", "10.00", ""], ["06/11/2026", "Club sale", "", "15"]]))
      .toEqual([
        { date_iso: "2026-11-05", description: "Shop", amount: -10 },
        { date_iso: "2026-11-06", description: "Club sale", amount: 15 },
      ]);
  });
  it("returns [] when it can't find a date and an amount column", () => {
    expect(mapStatement([["Foo", "Bar"], ["1", "2"]])).toEqual([]);
  });
});

describe("lineHash", () => {
  it("is the same for the same date, amount and description, ignoring case and spaces", () => {
    const a = lineHash({ date_iso: "2026-11-01", description: "Pets  at Home", amount: -12.5 });
    expect(a).toBe(lineHash({ date_iso: "2026-11-01", description: " PETS AT HOME ", amount: -12.5 }));
    expect(a).not.toBe(lineHash({ date_iso: "2026-11-02", description: "Pets at Home", amount: -12.5 }));
    expect(a).not.toBe(lineHash({ date_iso: "2026-11-01", description: "Pets at Home", amount: -12.4 }));
  });
});

describe("xlsx", () => {
  it("writes a workbook and reads it back (strings, numbers, empty cells)", async () => {
    const rows = [["Date", "Description", "Amount"], ["01/11/2026", "Pets & <Home>", -12.5], ["02/11/2026", "", 20]];
    const bytes = writeXlsx(rows, "Spending");
    expect(bytes[0]).toBe(0x50); // "PK": a zip
    expect(bytes[1]).toBe(0x4b);
    expect(await readXlsx(bytes)).toEqual([["Date", "Description", "Amount"], ["01/11/2026", "Pets & <Home>", "-12.5"], ["02/11/2026", "", "20"]]);
  });
});

describe("applyRules", () => {
  const rules = [
    { id: 1, pattern: "pets", match: "contains" as const, category_id: 7, kind: null, priority: 0 },
    { id: 2, pattern: "^edf", match: "regex" as const, category_id: 8, kind: "expense" as const, priority: 5 },
    { id: 3, pattern: "club", match: "starts" as const, category_id: 9, kind: "income" as const, priority: 0 },
  ];
  it("gives each line the category of the highest-priority matching rule", () => {
    const out = applyRules([
      { date_iso: "2026-11-01", description: "PETS AT HOME", amount: -5 },
      { date_iso: "2026-11-01", description: "EDF Energy pets", amount: -40 },
      { date_iso: "2026-11-01", description: "Club auction", amount: 12 },
      { date_iso: "2026-11-01", description: "Club auction fee", amount: -2 },
      { date_iso: "2026-11-01", description: "Unknown", amount: -1 },
    ], rules);
    expect(out.map((l) => [l.category_id, l.rule_id])).toEqual([[7, 1], [8, 2], [9, 3], [null, null], [null, null]]);
  });
  it("ignores a broken regex instead of throwing", () => {
    expect(applyRules([{ date_iso: "2026-11-01", description: "x", amount: -1 }], [{ id: 1, pattern: "(", match: "regex", category_id: 1, kind: null, priority: 0 }])[0]!.category_id).toBeNull();
  });
});

describe("findDuplicates", () => {
  it("flags lines already booked and repeats inside the file", () => {
    const l = { date_iso: "2026-11-01", description: "Shop", amount: -5 };
    const flags = findDuplicates([l, { ...l }, { ...l, amount: -6 }], new Set([lineHash({ ...l, amount: -6 })]));
    expect(flags).toEqual([false, true, true]);
  });
});

describe("findRecurring", () => {
  const e = (date_iso: string, label: string, amount: number) => ({ date_iso, label, amount, kind: "expense" as const });
  it("finds monthly and weekly costs seen 3 or more times", () => {
    const out = findRecurring([
      e("2026-08-03", "Fish food club", 9.99), e("2026-09-02", "Fish food club", 9.99), e("2026-10-03", "FISH FOOD CLUB", 10.2),
      e("2026-11-01", "Live food", 3), e("2026-11-08", "Live food", 3), e("2026-11-15", "Live food", 3),
      e("2026-11-02", "One-off tank", 300),
      e("2026-01-10", "Random", 5), e("2026-05-01", "Random", 5), e("2026-06-20", "Random", 5),
    ]);
    expect(out.map((r) => [r.label.toLowerCase(), r.every, r.count])).toEqual([["fish food club", "month", 3], ["live food", "week", 3]]);
    expect(out[0]!.next_iso).toBe("2026-11-03"); // monthly: same day next month; weekly: +7 days
    expect(out[0]!.amount).toBeCloseTo(10.06, 2);
  });
});

describe("budgetProgress", () => {
  it("adds up the month's spending per budgeted category", () => {
    const out = budgetProgress(
      [{ category_id: 1, monthly: 20 }, { category_id: 2, monthly: 50 }, { category_id: 3, monthly: 10 }],
      [
        { category_id: 1, date_iso: "2026-11-03", total: 12, kind: "expense" }, { category_id: 1, date_iso: "2026-11-20", total: 5, kind: "expense" },
        { category_id: 1, date_iso: "2026-10-30", total: 99, kind: "expense" }, { category_id: 2, date_iso: "2026-11-01", total: 60, kind: "expense" },
        { category_id: 3, date_iso: "2026-11-01", total: 4, kind: "income" },
      ],
      "2026-11",
    );
    expect(out).toEqual([
      { category_id: 1, budget: 20, spent: 17, left: 3, pct: 85, level: "near" },
      { category_id: 2, budget: 50, spent: 60, left: -10, pct: 120, level: "over" },
      { category_id: 3, budget: 10, spent: 0, left: 10, pct: 0, level: "ok" },
    ]);
  });
});

describe("compareMonths", () => {
  it("compares spending per category between two months", () => {
    const out = compareMonths(
      [{ category_id: 1, date_iso: "2026-10-05", total: 10, kind: "expense" }, { category_id: 1, date_iso: "2026-11-05", total: 15, kind: "expense" },
       { category_id: null, date_iso: "2026-11-06", total: 4, kind: "expense" }, { category_id: 2, date_iso: "2026-10-06", total: 8, kind: "expense" }],
      "2026-10", "2026-11",
    );
    expect(out).toEqual([
      { category_id: 1, a: 10, b: 15, change: 5, pct: 50 },
      { category_id: 2, a: 8, b: 0, change: -8, pct: -100 },
      { category_id: null, a: 0, b: 4, change: 4, pct: null },
    ]);
  });
});

describe("invoices", () => {
  it("works out subtotal, discount, tax and total to the penny", () => {
    expect(invoiceTotals([{ quantity: 10, unit_price: 2.5 }, { quantity: 1, unit_price: 1 }], { discount_pct: 10, tax_pct: 20 }))
      .toEqual({ subtotal: 26, discount: 2.6, tax: 4.68, total: 28.08 });
    expect(invoiceTotals([{ quantity: 3, unit_price: 0.333 }], {})).toEqual({ subtotal: 1, discount: 0, tax: 0, total: 1 });
  });
  it("numbers invoices per year with the prefix", () => {
    expect(nextInvoiceNumber([], "INV", 2026)).toBe("INV-2026-001");
    expect(nextInvoiceNumber(["INV-2026-001", "INV-2026-009", "INV-2025-044", "hand typed"], "INV", 2026)).toBe("INV-2026-010");
    expect(nextInvoiceNumber(["FR-2026-003"], "FR", 2026)).toBe("FR-2026-004");
  });
  it("says whether an invoice is draft, paid, pending or overdue", () => {
    expect(invoiceStatus({ draft: 1, paid_date_iso: null, due_date_iso: null }, "2026-12-04")).toBe("draft");
    expect(invoiceStatus({ draft: 0, paid_date_iso: "2026-12-01", due_date_iso: "2026-11-01" }, "2026-12-04")).toBe("paid");
    expect(invoiceStatus({ draft: 0, paid_date_iso: null, due_date_iso: "2026-12-03" }, "2026-12-04")).toBe("overdue");
    expect(invoiceStatus({ draft: 0, paid_date_iso: null, due_date_iso: "2026-12-04" }, "2026-12-04")).toBe("pending");
    expect(invoiceStatus({ draft: 0, paid_date_iso: null, due_date_iso: null }, "2026-12-04")).toBe("pending");
  });
});

describe("contactDuplicates", () => {
  it("pairs contacts with the same name, email or phone", () => {
    const out = contactDuplicates([
      { id: 1, name: "Bob's Fish Room", email: "bob@x.uk", phone: null },
      { id: 2, name: "bobs fish room", email: null, phone: null },
      { id: 3, name: "Ann", email: "BOB@x.uk", phone: null },
      { id: 4, name: "Cy", email: null, phone: "0113 496 0000" },
      { id: 5, name: "Di", email: null, phone: "01134960000" },
      { id: 6, name: "Ed", email: null, phone: null },
    ]);
    expect(out).toEqual([
      { a: 1, b: 2, why: "name" },
      { a: 1, b: 3, why: "email" },
      { a: 4, b: 5, why: "phone" },
    ]);
  });
});
