import { describe, it, expect } from "vitest";
import {
  plannerOptions,
  planAdditions,
  currentStockToPlan,
  plannerFiltFromConfig,
  type PlannerUiArgs,
} from "./planner";

describe("plannerOptions", () => {
  it("keeps care/water/variety and forces extras to a Set", () => {
    const args: PlannerUiArgs = {
      style: "add",
      litres: 100,
      plants: "none",
      stock: [{ species: "Neon Tetra", qty: 6, isJuvenile: false }],
      filtration: null,
      care: "easy",
      water: "soft",
      variety: "lots",
      must: "",
      units: "metric",
      extras: ["nofry", "noinverts"],
    };
    const o = plannerOptions(args);

    expect(o.extras).toBeInstanceOf(Set);
    expect(o.extras.has("nofry")).toBe(true);
    expect(o.extras.has("noinverts")).toBe(true);
    expect(o.extras.has("shrimpsafe")).toBe(false);
    expect(o.extras.size).toBe(2);

    expect(o.care).toBe("easy");
    expect(o.water).toBe("soft");
    expect(o.variety).toBe("lots");
    expect(o.style).toBe("add");
    expect(o.tank.litres).toBe(100);
    expect(o.units).toBe("metric");
  });

  it("defaults the optional selectors to buildPlans' built-in values", () => {
    const o = plannerOptions({ style: "community", litres: 40 } as PlannerUiArgs);
    expect(o.care).toBe("any");
    expect(o.water).toBe("any");
    expect(o.variety).toBe("balanced");
    expect(o.units).toBe("metric");
    expect(o.filt).toEqual({ type: "unknown", media: "stock", maturity: "newOrUnsure" });
    expect(o.extras).toBeInstanceOf(Set);
    expect(o.extras.size).toBe(0);
    expect(o.stock).toEqual([]);
  });

  it("maps on-disk filtration and the tank's current stock through", () => {
    const o = plannerOptions({
      style: "community",
      litres: 80,
      plants: "planted",
      stock: [{ species: "Nerite Snail", qty: 2, juvenile: true }],
      filtration: { filterType: "canister", mediaLevel: "large", maturity: "mature" },
      extras: [],
    } as PlannerUiArgs);

    expect(o.filt).toMatchObject({ type: "canister", media: "large", maturity: "mature" });
    expect(o.filt.multiplier).toBeGreaterThanOrEqual(1);
    expect(o.stock).toEqual([{ species: "Nerite Snail", qty: 2,
      fish: undefined, isJuvenile: true, isNew: false }]);
    expect(o.tank.litres).toBe(80);
  });
});

describe("plannerFiltFromConfig", () => {
  it("is neutral on a null or empty config", () => {
    expect(plannerFiltFromConfig(null)).toEqual(
      { type: "unknown", media: "stock", maturity: "newOrUnsure" });
    expect(plannerFiltFromConfig({})).toEqual(
      { type: "unknown", media: "stock", maturity: "newOrUnsure" });
  });

  it("maps the on-disk field names", () => {
    expect(plannerFiltFromConfig({ filterType: "canister", mediaLevel: "large", maturity: "mature" }))
      .toEqual({ type: "canister", media: "large", maturity: "mature" });
  });
});

describe("currentStockToPlan", () => {
  it("keeps quantity and reads either juvenile flag name", () => {
    expect(currentStockToPlan([{ species: "A", qty: 6, isJuvenile: false },
      { species: "B", qty: 2, juvenile: true },
      { species: "C", qty: 1 }])).toEqual([
      { species: "A", qty: 6, fish: undefined, isJuvenile: false, isNew: false },
      { species: "B", qty: 2, fish: undefined, isJuvenile: true, isNew: false },
      { species: "C", qty: 1, fish: undefined, isJuvenile: false, isNew: false },
    ]);
  });

  it("is empty on missing stock", () => {
    expect(currentStockToPlan(null)).toEqual([]);
  });
});

describe("planAdditions", () => {
  it("returns only the new items of a plan", () => {
    const plan = {
      stock: [
        { species: "Neon Tetra", qty: 8, isNew: false }, // already in the tank
        { species: "Cherry Shrimp", qty: 12, isNew: true }, // what to add
      ],
      tank: { litres: 100 },
      ev: { overall: "good" },
    };
    expect(planAdditions(plan).map((s: any) => s.species)).toEqual(["Cherry Shrimp"]);
    expect(planAdditions(plan).map((s: any) => [s.species, s.qty]))
      .toEqual([["Cherry Shrimp", 12]]);
  });

  it("is empty when nothing new was suggested", () => {
    const plan = { stock: [{ species: "Neon Tetra", qty: 8, isNew: false }] };
    expect(planAdditions(plan)).toEqual([]);
    expect(planAdditions(null)).toEqual([]);
  });
});
