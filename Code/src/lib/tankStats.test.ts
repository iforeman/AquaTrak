import { describe, it, expect } from "vitest";
import {
  DENSITY_BANDS,
  fishDensity,
  lifeStats,
  plantStats,
  type StatEvent,
} from "./tankStats";

const evt = (kind: string | null, title: string, occurred_at: string): StatEvent => ({
  kind,
  title,
  occurred_at,
});

describe("lifeStats", () => {
  it("sums purchases and sales and picks the newest purchase date", () => {
    const events = [
      evt("fish_purchase", "Added 2 × A", "2026-05-01T00:00:00Z"),
      evt("fish_purchase", "Added 1 × A", "2026-06-01T00:00:00Z"),
      evt("fish_sale", "Sold 1 × A", "2026-06-15T00:00:00Z"),
    ];
    const s = lifeStats(1, events, "fish");
    expect(s.bought).toBe(3); // 2 + 1
    expect(s.sold).toBe(1);
    expect(s.lastBought).toBe("2026-06-01T00:00:00Z"); // newest purchase, not the later sale
    expect(s.born).toBe(0);
    expect(s.dead).toBe(0);
    expect(s.alive).toBe(1);
  });

  it("counts birth and death and nulls lastBought when there is no purchase", () => {
    const events = [
      evt("fish_birth", "Added 3 × A", "2026-04-01T00:00:00Z"),
      evt("fish_death", "Removed 1 × A", "2026-04-10T00:00:00Z"),
    ];
    const s = lifeStats(5, events, "fish");
    expect(s.born).toBe(3);
    expect(s.dead).toBe(1);
    expect(s.bought).toBe(0);
    expect(s.lastBought).toBeNull();
  });

  it("keys on the prefix and ignores the other group's events", () => {
    const events = [
      evt("invert_purchase", "Added 4 × A", "2026-01-01T00:00:00Z"),
      evt("fish_sale", "Sold 1 × B", "2026-02-01T00:00:00Z"),
    ];
    expect(lifeStats(0, events, "invert").bought).toBe(4);
    expect(lifeStats(0, events, "invert").lastBought).toBe("2026-01-01T00:00:00Z");
    expect(lifeStats(0, events, "fish").bought).toBe(0);
    expect(lifeStats(0, events, "fish").sold).toBe(1);
  });

  it("treats a null kind as not matching any counter", () => {
    const events = [evt(null, "Added 9 × A", "2026-03-01T00:00:00Z")];
    const s = lifeStats(0, events, "fish");
    expect(s.bought).toBe(0);
    expect(s.lastBought).toBeNull();
  });
});

describe("plantStats", () => {
  it("sums purchase / multiplied / removal / sale and the newest purchase", () => {
    const events = [
      evt("plant_purchase", "Added 2 × A", "2026-05-01T00:00:00Z"),
      evt("plant_purchase", "Added 1 × B", "2026-06-01T00:00:00Z"),
      evt("plant_multiplied", "Added 3 × A", "2026-05-20T00:00:00Z"),
      evt("plant_removal", "Removed 1 × A", "2026-05-25T00:00:00Z"),
      evt("plant_sale", "Sold 1 × B", "2026-06-15T00:00:00Z"),
    ];
    const s = plantStats(4, events);
    expect(s.bought).toBe(3);
    expect(s.multiplied).toBe(3);
    expect(s.removed).toBe(1);
    expect(s.sold).toBe(1);
    expect(s.lastBought).toBe("2026-06-01T00:00:00Z");
    expect(s.alive).toBe(4);
  });
});

describe("DENSITY_BANDS", () => {
  it("exposes three ascending bands with an unbounded top band", () => {
    expect(DENSITY_BANDS).toEqual([
      { label: "<=5 cm", maxCm: 5, ratio: 1 },
      { label: "<=9 cm", maxCm: 9, ratio: 2 },
      { label: ">9 cm", maxCm: Infinity, ratio: 3 },
    ]);
    expect(DENSITY_BANDS[2]!.maxCm).toBe(Infinity);
  });
});

describe("fishDensity", () => {
  it("buckets each fish in its first fitting band", () => {
    const rows = fishDensity([
      { qty: 5, sizeCm: 4 },
      { qty: 2, sizeCm: 9 },
      { qty: 1, sizeCm: 12 },
    ]);
    expect(rows).toEqual([
      { label: "<=5 cm", ratio: 1, quantity: 5, totalCm: 20, totalLitres: 20 },
      { label: "<=9 cm", ratio: 2, quantity: 2, totalCm: 18, totalLitres: 36 },
      { label: ">9 cm", ratio: 3, quantity: 1, totalCm: 12, totalLitres: 36 },
    ]);
  });

  it("counts no fish in a band that catches nothing", () => {
    const rows = fishDensity([{ qty: 3, sizeCm: 15 }]);
    expect(rows[0]).toMatchObject({ quantity: 0, totalCm: 0, totalLitres: 0 });
    expect(rows[2]).toMatchObject({ quantity: 3, totalCm: 45, totalLitres: 135 });
  });

  it("returns three empty rows for an empty population", () => {
    const rows = fishDensity([]);
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.quantity === 0 && r.totalCm === 0 && r.totalLitres === 0)).toBe(true);
  });
});
