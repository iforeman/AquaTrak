import { describe, it, expect } from "vitest";
import { validEntry, emptyEntryForm } from "./BudgetEntryForm";

describe("validEntry", () => {
  it("rejects a fresh entry (blank item)", () => {
    expect(validEntry(emptyEntryForm("expense"))).toBe(false);
  });

  it("rejects a negative unit price", () => {
    expect(
      validEntry({ ...emptyEntryForm("expense"), item: "Filter", unitPrice: -1 }),
    ).toBe(false);
  });

  it("rejects a zero quantity", () => {
    expect(
      validEntry({ ...emptyEntryForm("expense"), item: "Filter", unitPrice: 5, quantity: 0 }),
    ).toBe(false);
  });

  it("accepts a named entry with a non-negative price and positive quantity", () => {
    expect(
      validEntry({ ...emptyEntryForm("income"), item: "Fish sale", unitPrice: 12.5, quantity: 3 }),
    ).toBe(true);
  });
});
