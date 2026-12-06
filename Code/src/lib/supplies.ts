import { addDays, diffDays, parseIsoDate, localIsoDate } from "./money";
import type { TankSupply } from "./types";
import type { SupplyInput } from "./repos/supplies";

export const FOOD_SHELF_DAYS = 90;
export const EXPIRING_SOON_DAYS = 30;

export type SupplyCategory = "food" | "treatment" | "test_kit" | "other";

export interface SupplyCategoryDef {
  id: SupplyCategory;
  label: string;
  expenseCategory: string;
}

export const SUPPLY_CATEGORIES: readonly SupplyCategoryDef[] = [
  { id: "food", label: "Food", expenseCategory: "Food" },
  { id: "treatment", label: "Treatments & conditioners", expenseCategory: "Treatments & conditioners" },
  { id: "test_kit", label: "Test kit", expenseCategory: "Maintenance" },
  { id: "other", label: "Other", expenseCategory: "Other" },
] as const;

export function defaultSupplyExpenseCategory(category: string): string {
  return SUPPLY_CATEGORIES.find((c) => c.id === category)?.expenseCategory ?? "Other";
}

export type SupplyStatus = "ok" | "expiring" | "expired";

export function supplyStatus(item: TankSupply, now: Date): SupplyStatus {
  let expiry: string | null = item.expiry_date_iso;
  if (!expiry && item.category === "food" && item.opened_date_iso) {
    expiry = addDays(parseIsoDate(item.opened_date_iso), FOOD_SHELF_DAYS);
  }
  if (!expiry) return "ok";

  const days = diffDays(localIsoDate(now), expiry);
  if (days < 0) return "expired";
  if (days <= EXPIRING_SOON_DAYS) return "expiring";
  return "ok";
}

export function filterSupplies(
  rows: readonly TankSupply[],
  { categories, statuses, search }: { categories: ReadonlySet<string>; statuses: ReadonlySet<string>; search: string },
  now: Date,
): TankSupply[] {
  const q = search.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (!categories.size || categories.has(r.category)) &&
      (!statuses.size || statuses.has(supplyStatus(r, now))) &&
      (!q || r.product_name.toLowerCase().includes(q)),
  );
}

export interface SupplyForm {
  category: string;
  product_name: string;
  opened_date_iso: string;
  expiry_date_iso: string;
  quantity_left: string;
  quantity_unit: string;
  in_stock: boolean;
  price: string;
  notes: string;
  supplier_id: number | null;
  source_url: string;
  expense_category_id: number | null;
}

export function supplyFormToInput(f: SupplyForm): SupplyInput {
  const blank = (v: string) => (v.trim() ? v.trim() : null);
  const price = f.price.trim() === "" ? NaN : Number(f.price);
  const qty = f.quantity_left.trim() === "" ? NaN : Number(f.quantity_left);
  return {
    category: f.category,
    product_name: f.product_name.trim(),
    opened_date_iso: blank(f.opened_date_iso),
    expiry_date_iso: blank(f.expiry_date_iso),
    quantity_left: Number.isFinite(qty) ? qty : null,
    quantity_unit: blank(f.quantity_unit),
    in_stock: f.in_stock ? 1 : 0,
    price_paid: Number.isFinite(price) ? price : null,
    notes: f.notes,
    supplier_id: f.supplier_id,
    source_url: blank(f.source_url),
    expense_category_id: f.expense_category_id,
  };
}
