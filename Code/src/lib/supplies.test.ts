import { describe, it, expect } from "vitest";
import {
  SUPPLY_CATEGORIES,
  supplyStatus,
  FOOD_SHELF_DAYS,
  EXPIRING_SOON_DAYS,
  supplyFormToInput,
} from "./supplies";
import type { TankSupply } from "./types";
import { addDays, parseIsoDate } from "./money";

const NOW = parseIsoDate("2026-06-15");

function mk(over: Partial<TankSupply> = {}): TankSupply {
  return {
    id: 1,
    tank_id: "t",
    category: "other",
    product_name: "Item",
    opened_date_iso: null,
    expiry_date_iso: null,
    price_paid: null,
    notes: "",
    created_at: "2026-06-15T00:00:00Z",
    is_archived: 0,
    supplier_id: null,
    source_url: null,
    expense_category_id: null,
    quantity_left: null,
    quantity_unit: null,
    in_stock: 1,
    ...over,
  };
}

describe("supplyStatus — explicit expiry date", () => {
  it("is 'expired' when the expiry date is in the past", () => {
    expect(supplyStatus(mk({ expiry_date_iso: "2026-01-01" }), NOW)).toBe("expired");
  });

  it("is 'expiring' when the expiry is 10 days out", () => {
    expect(supplyStatus(mk({ expiry_date_iso: addDays(NOW, 10) }), NOW)).toBe("expiring");
  });

  it("is 'ok' when the expiry is 60 days out", () => {
    expect(supplyStatus(mk({ expiry_date_iso: addDays(NOW, 60) }), NOW)).toBe("ok");
  });
});

describe("supplyStatus — food with no printed expiry uses opened date + shelf", () => {
  it("is 'expired' when food was opened 100 days ago (opened + 90d is 10 days past)", () => {
    expect(supplyStatus(mk({ category: "food", opened_date_iso: addDays(NOW, -100) }), NOW)).toBe(
      "expired",
    );
  });

  it("is 'expiring' when food was opened 70 days ago (opened + 90d is 20 days out)", () => {
    expect(supplyStatus(mk({ category: "food", opened_date_iso: addDays(NOW, -70) }), NOW)).toBe(
      "expiring",
    );
  });
});

describe("supplyStatus — no expiry", () => {
  it("is 'ok' when there is no expiry date and no food shelf to fall back on", () => {
    expect(supplyStatus(mk(), NOW)).toBe("ok");
  });

  it("ignores the opened date for non-food with no printed expiry", () => {
    expect(
      supplyStatus(mk({ category: "treatment", opened_date_iso: addDays(NOW, -100) }), NOW),
    ).toBe("ok");
  });
});

describe("SUPPLY_CATEGORIES + windows", () => {
  it("is the four classes with their default expense bucket", () => {
    expect(SUPPLY_CATEGORIES).toEqual([
      { id: "food", label: "Food", expenseCategory: "Food" },
      { id: "treatment", label: "Treatments & conditioners", expenseCategory: "Treatments & conditioners" },
      { id: "test_kit", label: "Test kit", expenseCategory: "Maintenance" },
      { id: "other", label: "Other", expenseCategory: "Other" },
    ]);
  });

  it("uses the 90-day food shelf and 30-day expiring-soon windows", () => {
    expect(FOOD_SHELF_DAYS).toBe(90);
    expect(EXPIRING_SOON_DAYS).toBe(30);
  });
});

describe("supplyFormToInput", () => {
  const form = {
    category: "food", product_name: " Flakes ", opened_date_iso: "", expiry_date_iso: "",
    quantity_left: "", quantity_unit: "", in_stock: true,
    price: "", notes: "", supplier_id: null, source_url: " ", expense_category_id: null,
  };

  it("stores blank dates, price and source as null, never '' or 0", () => {
    const r = supplyFormToInput(form);
    expect(r.product_name).toBe("Flakes");
    expect(r.opened_date_iso).toBeNull();
    expect(r.expiry_date_iso).toBeNull();
    expect(r.price_paid).toBeNull();
    expect(r.source_url).toBeNull();
  });

  it("keeps filled values, including a price of 0", () => {
    const r = supplyFormToInput({ ...form, price: "0", expiry_date_iso: "2027-01-01", supplier_id: 3, expense_category_id: 4 });
    expect(r.price_paid).toBe(0);
    expect(r.expiry_date_iso).toBe("2027-01-01");
    expect(r.supplier_id).toBe(3);
    expect(r.expense_category_id).toBe(4);
  });

  it("treats a non-number price as blank", () => {
    expect(supplyFormToInput({ ...form, price: "abc" }).price_paid).toBeNull();
  });

  it("saves amount left, its unit and the in-stock flag", () => {
    const r = supplyFormToInput({ ...form, quantity_left: "250", quantity_unit: "ml", in_stock: false });
    expect(r.quantity_left).toBe(250);
    expect(r.quantity_unit).toBe("ml");
    expect(r.in_stock).toBe(0);
  });

  it("blanks amount left and unit to null, defaulting in_stock to 1", () => {
    const r = supplyFormToInput(form);
    expect(r.quantity_left).toBeNull();
    expect(r.quantity_unit).toBeNull();
    expect(r.in_stock).toBe(1);
  });
});
