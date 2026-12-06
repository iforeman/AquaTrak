import { getDb } from "../db";

export interface FertRecipe {
  id: number;
  name: string;
  compound: string;
  method: number;
  form: string;
  water_litres: number;
  solution_ml: number;
  dose_ml: number;
  target_ppm: number;
  notes: string;
  created_at: string;
}

export type FertRecipeInput = Omit<FertRecipe, "id" | "created_at" | "notes"> & {
  notes?: string;
};

export interface FertPlan {
  id: number;
  tank_id: string;
  recipe_id: number;
  method: number;
  dose_every_days: number;
  delay_days: number;
  water_change_days: number;
  care_task_id: number | null;
  created_at: string;
}

export type FertPlanInput = Omit<
  FertPlan,
  "id" | "created_at" | "delay_days" | "care_task_id"
> & {
  delay_days?: number;
  care_task_id?: number | null;
};

export const fertiliserRepo = {
  async listRecipes(): Promise<FertRecipe[]> {
    const db = await getDb();
    return db.select<FertRecipe[]>(
      "SELECT * FROM fert_recipes ORDER BY name COLLATE NOCASE",
    );
  },

  async getRecipe(id: number): Promise<FertRecipe | undefined> {
    const db = await getDb();
    const [row] = await db.select<FertRecipe[]>(
      "SELECT * FROM fert_recipes WHERE id = $1",
      [id],
    );
    return row;
  },

  async saveRecipe(input: FertRecipeInput): Promise<number> {
    const db = await getDb();

    const existing = await db.select<{ id: number }[]>(
      "SELECT id FROM fert_recipes WHERE name = $1",
      [input.name],
    );
    if (existing.length > 0) {
      const id = existing[0]!.id; // in range: length > 0 checked above
      await db.execute(
        `UPDATE fert_recipes
            SET compound = $1, method = $2, form = $3, water_litres = $4,
                solution_ml = $5, dose_ml = $6, target_ppm = $7, notes = $8
          WHERE id = $9`,
        [
          input.compound,
          input.method,
          input.form,
          input.water_litres,
          input.solution_ml,
          input.dose_ml,
          input.target_ppm,
          input.notes ?? "",
          id,
        ],
      );
      return id;
    }

    const now = new Date().toISOString();
    const res = await db.execute(
      `INSERT INTO fert_recipes
         (name, compound, method, form, water_litres, solution_ml, dose_ml, target_ppm, notes, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        input.name,
        input.compound,
        input.method,
        input.form,
        input.water_litres,
        input.solution_ml,
        input.dose_ml,
        input.target_ppm,
        input.notes ?? "",
        now,
      ],
    );
    return Number(res.lastInsertId);
  },

  async deleteRecipe(id: number): Promise<void> {
    const db = await getDb();
    const used = await db.select<{ n: number }[]>(
      "SELECT COUNT(*) AS n FROM fert_plans WHERE recipe_id = $1",
      [id],
    );
    if ((used[0]?.n ?? 0) > 0) {
      throw new Error("Recipe is used in a plan");
    }
    await db.execute("DELETE FROM fert_recipes WHERE id = $1", [id]);
  },

  async listPlans(tankId: string): Promise<FertPlan[]> {
    const db = await getDb();
    return db.select<FertPlan[]>(
      "SELECT * FROM fert_plans WHERE tank_id = $1 ORDER BY id ASC",
      [tankId],
    );
  },

  async addPlan(input: FertPlanInput): Promise<FertPlan> {
    const db = await getDb();
    const now = new Date().toISOString();
    const res = await db.execute(
      `INSERT INTO fert_plans
         (tank_id, recipe_id, method, dose_every_days, delay_days, water_change_days, care_task_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        input.tank_id,
        input.recipe_id,
        input.method,
        input.dose_every_days,
        input.delay_days ?? 0,
        input.water_change_days,
        input.care_task_id ?? null,
        now,
      ],
    );
    const id = Number(res.lastInsertId);
    const [row] = await db.select<FertPlan[]>(
      "SELECT * FROM fert_plans WHERE id = $1",
      [id],
    );
    if (!row) throw new Error("Fertiliser plan was not saved");
    return row;
  },

  async deletePlan(id: number): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM fert_plans WHERE id = $1", [id]);
  },
};
