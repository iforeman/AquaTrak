import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import BudgetRollups from "./BudgetRollups";
import type { BudgetRow } from "../../lib/budget";

const suppliers = [
  { id: 1, name: "Neon Fish Co" },
  { id: 2, name: "Beta" },
];
const rows: BudgetRow[] = [
  {
    kind: "expense",
    line: "fish",
    label: "Neon tetra",
    category: "Livestock",
    unitPrice: 10,
    quantity: 1,
    dateIso: "2025-01-10",
    tankId: null,
    supplierId: 1,
  },
  {
    kind: "expense",
    line: "fish",
    label: "Betta",
    category: "Livestock",
    unitPrice: 5,
    quantity: 1,
    dateIso: "2025-02-05",
    tankId: null,
    supplierId: 2,
  },
];

describe("BudgetRollups", () => {
  it("switching to Supplier shows each store's name and its row count", () => {
    const html = renderToStaticMarkup(
      <BudgetRollups rows={rows} suppliers={suppliers} initialMode="supplier" />,
    );
    expect(html).toContain("Neon Fish Co");
    expect(html).toContain("Rows");
    expect(html).not.toContain("Totals by month");
  });

  it("opens on Month by default, with the chart heading and a total", () => {
    const html = renderToStaticMarkup(
      <BudgetRollups rows={rows} suppliers={suppliers} />,
    );
    expect(html).toContain("Totals by month");
    expect(html).toContain("2025-01");
    expect(html).toContain("Total");
  });
});
