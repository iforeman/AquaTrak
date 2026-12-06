import { describe, it, expect, beforeAll } from "vitest";
import { simulateAdd, type SimStockEntry } from "./simulate";
import { fishCatalog, type FishSpecies } from "./catalog";

let fish: FishSpecies[] = [];

function byName(name: string): FishSpecies {
  const f = fish.find((s) => s.name === name || s.species === name);
  if (!f) throw new Error(`species not in catalogue: ${name}`);
  return f;
}

beforeAll(async () => {
  fish = await fishCatalog();
});

describe("simulateAdd", () => {
  it("adding 6 Neon Tetra to an empty 100 L tank raises the ratio and adds no new issues", () => {
    const neon = byName("Neon Tetra");
    const res = simulateAdd(
      { litres: 100, plants: "mid", filtrationMultiplier: 1, stock: [] },
      neon,
      6,
    );

    expect(res.before.ratio).toBe(0);
    expect(res.after.ratio).toBeGreaterThan(res.before.ratio);

    expect(res.newIssues).toHaveLength(0);
    expect(res.spaceLimited).toBe(false);
  });

  it("a predator next to a Neon Tetra produces a 'bad' issue with a reason and a fix", () => {
    const neon = byName("Neon Tetra");
    const predator = byName("African Knifefish");
    const stock: SimStockEntry[] = [
      { species: neon.name, qty: 6, juvenile: false, fish: neon },
    ];

    const res = simulateAdd(
      { litres: 300, plants: "mid", filtrationMultiplier: 1, stock },
      predator,
      1,
    );

    const bad = res.newIssues.find((i) => i.level === "bad");
    expect(bad).toBeDefined();
    expect(bad?.name).toBe(neon.name);
    expect(bad?.reason.length).toBeGreaterThan(0);
    expect(bad?.fix.length).toBeGreaterThan(0);
  });

  it("adding an already-stocked species merges qty onto the existing row", () => {
    const neon = byName("Neon Tetra");
    const stock: SimStockEntry[] = [
      { species: neon.name, qty: 3, juvenile: false, fish: neon },
    ];

    const res = simulateAdd(
      { litres: 100, plants: "mid", filtrationMultiplier: 1, stock },
      neon,
      2,
    );

    expect(res.before.ratio).toBeGreaterThan(0);
    expect(res.after.ratio).toBeGreaterThan(res.before.ratio);
    expect(res.after.ratio).toBeCloseTo(0.16875, 4);

    expect(res.newIssues).toHaveLength(0);
  });

  it("a species whose tankMinL exceeds the tank is reported space-limited", () => {
    const angel = byName("Angelfish");
    expect(angel.tankMinL).toBeGreaterThan(100);

    const res = simulateAdd(
      { litres: 100, plants: "mid", filtrationMultiplier: 1, stock: [] },
      angel,
      1,
    );

    expect(res.spaceLimited).toBe(true);
    expect(res.bottleneck.factor).toBe("Swimming space");
  });
});
