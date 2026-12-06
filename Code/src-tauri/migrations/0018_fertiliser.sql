-- 0018: fertiliser recipes (a saved calculation) and plans (a recipe dosed on an aquarium every N days).
CREATE TABLE IF NOT EXISTS fert_recipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, compound TEXT NOT NULL,
  method INTEGER NOT NULL, form TEXT NOT NULL, water_litres REAL NOT NULL, solution_ml REAL NOT NULL,
  dose_ml REAL NOT NULL, target_ppm REAL NOT NULL, notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fert_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT, tank_id TEXT NOT NULL, recipe_id INTEGER NOT NULL,
  method INTEGER NOT NULL, dose_every_days INTEGER NOT NULL, delay_days INTEGER NOT NULL DEFAULT 0,
  water_change_days INTEGER NOT NULL, care_task_id INTEGER, created_at TEXT NOT NULL
);
