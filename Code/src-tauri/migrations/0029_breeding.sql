-- 35-build-01: breeding & propagation tables (projects, conditioning, spawns, clutches, fry feeding, culling).
CREATE TABLE breeding_projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  species_name TEXT NOT NULL,
  breeding_type TEXT NOT NULL CHECK (breeding_type IN ('Egg_Scatterer','Egg_Depositor','Mouthbrooder','Bubble_Nester','Livebearer','Cave_Spawner','Invertebrate_Berried')),
  status TEXT NOT NULL DEFAULT 'Planning' CHECK (status IN ('Planning','Conditioning','Spawning_Attempt','Incubating','Fry_Rearing','Completed','Paused')),
  generation_tag TEXT NOT NULL DEFAULT 'P0' CHECK (generation_tag IN ('P0','F1','F2','F3','Line_Bred')),
  start_date TEXT NOT NULL,
  primary_tank_id TEXT NOT NULL REFERENCES tanks(id) ON DELETE CASCADE,
  growout_tank_id TEXT REFERENCES tanks(id) ON DELETE SET NULL,
  preset_template_id TEXT,
  target_goals TEXT,
  parents_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(parents_json)),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_breeding_projects_primary_tank ON breeding_projects(primary_tank_id);
CREATE INDEX idx_breeding_projects_growout_tank ON breeding_projects(growout_tank_id);

CREATE TABLE conditioning_logs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES breeding_projects(id) ON DELETE CASCADE,
  start_date TEXT NOT NULL,
  end_date TEXT,
  separation_method TEXT NOT NULL DEFAULT 'None' CHECK (separation_method IN ('None','Tank_Divider','Separate_Tanks','Conditioning_Basket')),
  diet_regimen_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(diet_regimen_json)),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_conditioning_logs_project ON conditioning_logs(project_id);

CREATE TABLE spawning_events (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES breeding_projects(id) ON DELETE CASCADE,
  spawn_date TEXT NOT NULL,
  triggers_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(triggers_json)),
  water_params_snapshot_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(water_params_snapshot_json)),
  spawning_substrate TEXT,
  estimated_egg_or_fry_count INTEGER CHECK (estimated_egg_or_fry_count IS NULL OR estimated_egg_or_fry_count >= 0),
  intervention_taken TEXT NOT NULL CHECK (intervention_taken IN ('Left_With_Parents','Pulled_Eggs_To_Tumbler','Pulled_Eggs_To_Breeder_Box','Stripped_Mouthbrooder','Parents_Removed')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_spawning_events_project ON spawning_events(project_id);

CREATE TABLE clutches_batches (
  id TEXT PRIMARY KEY,
  spawning_event_id TEXT NOT NULL REFERENCES spawning_events(id) ON DELETE CASCADE,
  batch_code TEXT NOT NULL UNIQUE,
  initial_count INTEGER CHECK (initial_count IS NULL OR initial_count >= 0),
  current_estimated_count INTEGER NOT NULL DEFAULT 0 CHECK (current_estimated_count >= 0),
  hatch_date TEXT,
  free_swimming_date TEXT,
  water_change_schedule TEXT,
  mortality_log_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(mortality_log_json)),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_clutches_batches_spawn ON clutches_batches(spawning_event_id);

CREATE TABLE fry_feeding_weaning_logs (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES clutches_batches(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN ('Yolk_Sac_Absorption','Stage_1_Infusoria_Liquid','Stage_2_Live_Micro_Foods','Stage_3_Weaning_To_Crushed_Dry','Stage_4_Juvenile_Standard_Diet')),
  start_date TEXT NOT NULL,
  end_date TEXT,
  feedings_per_day INTEGER,
  primary_foods_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(primary_foods_json)),
  weaning_success_status TEXT NOT NULL DEFAULT 'Not_Started' CHECK (weaning_success_status IN ('Not_Started','In_Progress','Fully_Weaned')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_fry_feeding_batch ON fry_feeding_weaning_logs(batch_id);

CREATE TABLE culling_distribution_logs (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES clutches_batches(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('Culled_Deformity','Culled_Trait_Selection','Sold_LFS','Sold_Hobbyist','Traded','Retained_For_Colony')),
  quantity INTEGER NOT NULL CHECK (quantity >= 0),
  recipient TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_culling_batch ON culling_distribution_logs(batch_id);
