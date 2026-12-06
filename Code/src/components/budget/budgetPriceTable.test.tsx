import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import BudgetPriceTable from "./BudgetPriceTable";
import { formatMoney } from "../../lib/money";
import type { BudgetRow } from "../../lib/budget";

const rows: BudgetRow[] = [
  {
    kind: "expense",
    line: "fish",
    label: "Neon tetra",
    category: "Livestock",
    unitPrice: 4,
    quantity: 1,
    dateIso: "2026-01-01",
    tankId: null,
  },
  {
    kind: "expense",
    line: "fish",
    label: "Neon tetra",
    category: "Livestock",
    unitPrice: 6,
    quantity: 1,
    dateIso: "2026-01-02",
    tankId: null,
  },
];

describe("BudgetPriceTable", () => {
  it("groups one line's rows and shows each price column plus the Purchase/Sale toggle", () => {
    const html = renderToStaticMarkup(<BudgetPriceTable rows={rows} line="fish" />);
    expect(html).toContain("Mini price");
    expect(html).toContain("Avg. price");
    expect(html).toContain("Purchase");
    expect(html).toContain("Sale");
    expect(html).toContain(formatMoney(5, "GBP"));
  });
});
