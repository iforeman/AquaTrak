import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { fertiliserRepo } from "./fertiliser";
import { tanksRepo } from "./tanks";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const makeRecipe = (name: string) => ({
  name,
  compound: "KNO3",
  method: 0,
  form: "solid",
  water_litres: 60,
  solution_ml: 1000,
  dose_ml: 10,
  target_ppm: 3,
  notes: "weekly",
});

const seedTank = (id: string, name = "Fert Tank") =>
  tanksRepo.create({
    id,
    name,
    tank_kit_id: "kit-1",
    plants: "lightly",
    is_quarantine: 0,
    is_breeding: 0,
    filtration_config: null,
    ledger_enabled: 1,
  });

describe("fertiliserRepo (integration, migration 0018)", () => {
  it("saves a recipe, lists it, and overwrites the same name in place", async () => {
    const id = await fertiliserRepo.saveRecipe(makeRecipe("Nitrate A"));
    expect(id).toBeTypeOf("number");
    expect(await fertiliserRepo.getRecipe(9999)).toBeUndefined();

    let recipes = await fertiliserRepo.listRecipes();
    expect(recipes).toHaveLength(1);
    expect(recipes[0]!.id).toBe(id);
    expect(recipes[0]!.name).toBe("Nitrate A");
    expect(recipes[0]!.compound).toBe("KNO3");
    expect(recipes[0]!.notes).toBe("weekly");

    const again = await fertiliserRepo.saveRecipe({
      ...makeRecipe("Nitrate A"),
      compound: "K2SO4",
      form: "liquid",
      water_litres: 90,
      target_ppm: 5,
      notes: "",
    });
    expect(again).toBe(id);
    recipes = await fertiliserRepo.listRecipes();
    expect(recipes).toHaveLength(1);
    expect(recipes[0]!.id).toBe(id);
    expect(recipes[0]!.compound).toBe("K2SO4");
    expect(recipes[0]!.form).toBe("liquid");
    expect(recipes[0]!.water_litres).toBe(90);
    expect(recipes[0]!.target_ppm).toBe(5);
    expect(recipes[0]!.notes).toBe("");
  });

  it("lists recipes ordered by name, case-insensitively", async () => {
    await fertiliserRepo.saveRecipe({ ...makeRecipe("Zoo mix"), name: "Zoo mix" });
    await fertiliserRepo.saveRecipe({ ...makeRecipe("Apple mix"), name: "Apple mix" });
    await fertiliserRepo.saveRecipe({ ...makeRecipe("Beta mix"), name: "Beta mix" });

    const names = (await fertiliserRepo.listRecipes()).map((r) => r.name);
    expect(names).toEqual(["Apple mix", "Beta mix", "Zoo mix"]);
  });

  it("defaults a recipe's notes to empty when omitted", async () => {
    const id = await fertiliserRepo.saveRecipe({
      name: "No-note",
      compound: "KCl",
      method: 2,
      form: "powder",
      water_litres: 30,
      solution_ml: 500,
      dose_ml: 4,
      target_ppm: 2,
    });
    expect((await fertiliserRepo.getRecipe(id))?.notes).toBe("");
  });

  it("deletes a free recipe but throws when a plan still points at it", async () => {
    const free = await fertiliserRepo.saveRecipe({ ...makeRecipe("Free") });
    await fertiliserRepo.deleteRecipe(free);
    expect(await fertiliserRepo.getRecipe(free)).toBeUndefined();

    await seedTank("tank-recipes");
    const used = await fertiliserRepo.saveRecipe({ ...makeRecipe("Used") });
    await fertiliserRepo.addPlan({
      tank_id: "tank-recipes",
      recipe_id: used,
      method: 2,
      dose_every_days: 7,
      water_change_days: 14,
    });

    await expect(fertiliserRepo.deleteRecipe(used)).rejects.toThrow("Recipe is used in a plan");
    expect(await fertiliserRepo.getRecipe(used)).toBeDefined();

    const [plan] = await fertiliserRepo.listPlans("tank-recipes");
    await fertiliserRepo.deletePlan(plan!.id);
    await expect(fertiliserRepo.deleteRecipe(used)).resolves.toBeUndefined();
    expect(await fertiliserRepo.getRecipe(used)).toBeUndefined();
  });

  it("round-trips a plan, defaulting delay_days and care_task_id", async () => {
    await seedTank("tank-plans");
    const recipeId = await fertiliserRepo.saveRecipe({ ...makeRecipe("Fe Dose") });

    const plan = await fertiliserRepo.addPlan({
      tank_id: "tank-plans",
      recipe_id: recipeId,
      method: 4,
      dose_every_days: 7,
      water_change_days: 14,
    });
    expect(plan.tank_id).toBe("tank-plans");
    expect(plan.recipe_id).toBe(recipeId);
    expect(plan.method).toBe(4);
    expect(plan.dose_every_days).toBe(7);
    expect(plan.water_change_days).toBe(14);
    expect(plan.delay_days).toBe(0);
    expect(plan.care_task_id).toBeNull();
    expect(plan.id).toBeTypeOf("number");

    await fertiliserRepo.addPlan({
      tank_id: "tank-plans",
      recipe_id: recipeId,
      method: 2,
      dose_every_days: 3,
      delay_days: 1,
      water_change_days: 14,
      care_task_id: 9,
    });

    const plans = await fertiliserRepo.listPlans("tank-plans");
    expect(plans).toHaveLength(2);
    expect(plans[0]!.id).toBe(plan.id);
    expect(plans[1]!.delay_days).toBe(1);
    expect(plans[1]!.care_task_id).toBe(9);

    expect(await fertiliserRepo.listPlans("tank-empty")).toHaveLength(0);
  });

  it("removing a tank removes its plans", async () => {
    const tank = await seedTank("tank-cascade");
    const recipeId = await fertiliserRepo.saveRecipe({ ...makeRecipe("NO3 cascade") });
    await fertiliserRepo.addPlan({
      tank_id: tank.id,
      recipe_id: recipeId,
      method: 0,
      dose_every_days: 7,
      water_change_days: 14,
    });
    expect(await fertiliserRepo.listPlans(tank.id)).toHaveLength(1);

    await tanksRepo.remove(tank.id);

    expect(await tanksRepo.get(tank.id)).toBeNull();
    expect(await fertiliserRepo.listPlans(tank.id)).toHaveLength(0);
    expect(await fertiliserRepo.getRecipe(recipeId)).toBeDefined();
  });
});
