import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import BudgetGeneral from "./BudgetGeneral";
import type { BudgetRow } from "../../lib/budget";

const rows: BudgetRow[] = [
  {
    kind: "expense",
    line: "fish",
    label: "Neon tetra",
    category: "Livestock",
    unitPrice: 3.5,
    quantity: 2,
    dateIso: "2026-01-01",
    tankId: null,
  },
  {
    kind: "income",
    line: "fish",
    label: "Nerite sale",
    category: "Livestock",
    unitPrice: 2,
    quantity: 3,
    dateIso: "2026-01-02",
    tankId: null,
  },
];

describe("BudgetGeneral", () => {
  it("lists each kind's fixed lines plus its bold totals", () => {
    const html = renderToStaticMarkup(<BudgetGeneral rows={rows} />);
    expect(html).toContain("Tank purchase");
    expect(html).toContain("Invertebrate sale");
    expect(html).toContain("Total expenses");
    expect(html).toContain("Total incomes");
  });
});
