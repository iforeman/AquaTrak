import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, getDb, __resetDb } from "./db";
import { loadTankLoad } from "./tankLoad";
import { tanksRepo } from "./repos/tanks";
import { buildPlans, plannerOptions, planAdditions, evaluate } from "./planner";
import sampleSql from "../../scripts/seed/sample.sql?raw";

beforeAll(async () => {
  setDbForTests(makeTestDb());
  const db = await getDb();
  for (const line of sampleSql.split("\n")) {
    const s = line.trim();
    if (s && !s.startsWith("--")) await db.execute(s, []);
  }
});
afterAll(() => __resetDb());

describe("planner on a real loaded tank", () => {
  it("'add' plans keep current fish fixed and only suggest new species", async () => {
    const load = await loadTankLoad("seed-amazon-240");
    const current = new Set(load.stock.map((s) => s.species));
    const plans = buildPlans(plannerOptions({
      style: "add", litres: load.litres, plants: load.plants, stock: load.stock,
      filtration: await tanksRepo.getFiltration("seed-amazon-240"),
    }));
    expect(plans.length).toBeGreaterThan(0);
    for (const p of plans) {
      const adds = planAdditions(p);
      expect(adds.length).toBeGreaterThan(0);
      for (const a of adds) expect(current.has(a.species), `re-added ${a.species}`).toBe(false);
      for (const s of p.stock.filter((x: any) => current.has(x.species))) expect(s.isNew, s.species).toBe(false);
    }
  });

  it("an empty tank gets no 'add' plans but does get full plans", async () => {
    const load = await loadTankLoad("seed-community-125");
    const base = { litres: load.litres, plants: load.plants, stock: [] as any[], filtration: null };
    expect(buildPlans(plannerOptions({ style: "add", ...base }))).toEqual([]);
    expect(buildPlans(plannerOptions({ style: "community", ...base })).length).toBeGreaterThan(0);
  });

  it("plans use the same bioload ratio as the dashboard for every seed tank", async () => {
    for (const id of ["seed-nano-60", "seed-community-125", "seed-amazon-240", "seed-breeder-300"]) {
      const load = await loadTankLoad(id);
      const o = plannerOptions({ style: "add", litres: load.litres, plants: load.plants, stock: load.stock,
        filtration: await tanksRepo.getFiltration(id) });
      expect(evaluate(o.tank, o.plants, o.filt, o.stock, "metric").ratio, id).toBeCloseTo(load.ratio, 6);
    }
  });
});
