import { describe, it, expect } from "vitest";
import { filterSupplies } from "../lib/supplies";
import type { TankSupply } from "../lib/types";
import src from "./Supplies.tsx?raw";

const s = (id: number, product_name: string, category: string, expiry_date_iso: string | null) =>
  ({ id, product_name, category, expiry_date_iso, opened_date_iso: null, notes: null }) as unknown as TankSupply;
const rows = [s(1, "Frozen bloodworm", "food", "2020-01-01"), s(2, "Dechlorinator", "treatment", null), s(3, "Flakes", "food", null)];
const now = new Date("2026-12-01");

describe("dense Pantry (37-dense-01)", () => {
  it("filters by category, status and name; an empty filter shows everything", () => {
    const ids = (categories: string[], statuses: string[], search = "") =>
      filterSupplies(rows, { categories: new Set(categories), statuses: new Set(statuses), search }, now).map((r) => r.id);
    expect(ids([], [])).toEqual([1, 2, 3]);
    expect(ids(["food"], [])).toEqual([1, 3]);
    expect(ids(["food"], ["ok"])).toEqual([3]);
    expect(ids([], ["expired"])).toEqual([1]);
    expect(ids([], [], " DECH ")).toEqual([2]);
  });

  it("draws one table row per supply and keeps every field and action", () => {
    expect(src).toMatch(/<DenseTable\s+label="Supplies"/);
    for (const t of ["<FilterToolbar", "<FilterMenu", "openEdit(item)", "usedUp(item)", "item.notes", "item.source_url",
      "item.opened_date_iso", "item.price_paid", "item.quantity_left", "Out of stock"]) expect(src).toContain(t);
  });
});
