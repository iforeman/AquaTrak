import { describe, it, expect } from "vitest";
import { fitRows, type FitSpecies } from "./waterFit";

const sp = (name: string, min: number | null, max: number | null): FitSpecies => ({
  name,
  min,
  max,
});
const row = (rows: ReturnType<typeof fitRows>, name: string) =>
  rows.find((r) => r.name === name);

describe("fitRows", () => {
  it("marks an in-range species true and an out-of-range one false", () => {
    const rows = fitRows(
      [sp("Neon Tetra", 6, 8), sp("Goldfish", 7.5, 8.5)],
      7,
    );
    expect(row(rows, "Neon Tetra")?.fits).toBe(true); // 6 <= 7 <= 8
    expect(row(rows, "Goldfish")?.fits).toBe(false); // 7 < 7.5
  });

  it("lets a null value fit every species", () => {
    const rows = fitRows(
      [sp("Neon Tetra", 6, 8), sp("Goldfish", 7.5, 8.5)],
      null,
    );
    expect(rows.map((r) => r.fits)).toEqual([true, true]);
    expect(rows).toHaveLength(2);
  });

  it("skips a species with a null min", () => {
    const rows = fitRows(
      [sp("Bounded", 6, 8), sp("Unbounded", null, 8)],
      7,
    );
    expect(rows.map((r) => r.name)).toEqual(["Bounded"]);
    expect(row(rows, "Bounded")?.fits).toBe(true);
  });

  it("returns the rows sorted by name", () => {
    const rows = fitRows([sp("Zebra", 6, 8), sp("Albino", 6, 8)], 7);
    expect(rows.map((r) => r.name)).toEqual(["Albino", "Zebra"]);
  });
});
