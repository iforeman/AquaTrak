import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Supplier, ExpenseCategory, RemovalReason } from "../../lib/types";
import {
  PurchaseFields,
  RemovalFields,
  purchaseFrom,
  removalFrom,
  EMPTY_PURCHASE,
} from "./StockForms";

function supplier(id: number, name: string): Supplier {
  return {
    id,
    name,
    address: null,
    address_line2: null,
    postal_code: null,
    city: null,
    country: null,
    phone: null,
    email: null,
    url: null,
    contact: null,
    notes: null,
    hidden: 0,
    created_at: "",
    updated_at: "",
  };
}
function expense(id: number, name: string): ExpenseCategory {
  return { id, name, sort: 0 };
}
function reason(id: number, name: string): RemovalReason {
  return { id, applies_to: "fauna", name, sort: 0 };
}

describe("purchaseFrom (Plant-style boundary)", () => {
  it("returns undefined for the empty block", () => {
    expect(purchaseFrom(EMPTY_PURCHASE)).toBeUndefined();
  });

  it("coerces unitCost and supplierId to numbers", () => {
    const p = purchaseFrom({
      ...EMPTY_PURCHASE,
      unitCost: "2.5",
      supplierId: "3",
    });
    expect(p?.unitCost).toBe(2.5);
    expect(p?.supplierId).toBe(3);
  });

  it("drops a non-numeric unitCost and returns undefined when nothing is left", () => {
    expect(purchaseFrom({ ...EMPTY_PURCHASE, unitCost: "abc" })).toBeUndefined();
  });
});

describe("removalFrom", () => {
  it("trims the note and maps a null reason to undefined", () => {
    const r = removalFrom({ qty: 2, reasonId: null, note: "  rehomed to Dave  " });
    expect(r.note).toBe("rehomed to Dave");
    expect(r.reasonId).toBeUndefined();
    expect(r.qty).toBe(2);
  });
});

describe("PurchaseFields (markup)", () => {
  it("renders the cost labels and every supplier's name", () => {
    const suppliers = [supplier(3, "Blue Planet Aquatics"), supplier(7, "Reef Online")];
    const html = renderToStaticMarkup(
      <PurchaseFields
        value={EMPTY_PURCHASE}
        onChange={() => undefined}
        suppliers={suppliers}
        expenseCategories={[expense(1, "Livestock")]}
      />,
    );
    expect(html).toContain("Unit cost");
    expect(html).toContain("Blue Planet Aquatics");
    expect(html).toContain("Reef Online");
  });
});

describe("RemovalFields (markup)", () => {
  it("renders the quantity, reason and note fields with a 'No reason' first", () => {
    const html = renderToStaticMarkup(
      <RemovalFields
        value={{ qty: 1, reasonId: null, note: "" }}
        max={5}
        reasons={[reason(4, "Died / melted"), reason(6, "Sold")]}
        onChange={() => undefined}
      />,
    );
    expect(html).toContain("Quantity");
    expect(html).toContain("No reason");
    expect(html).toContain("Died / melted");
  });
});

