import { getDb, runTransaction } from "../db";
import { budgetRepo, type BudgetEntry } from "./budget";
import {
  PROJECT_STATUSES, PAYMENT_TYPES, BAP_STATUSES, validateClutchDates, isSuccessfulBreeding, label,
  type BapSubmission, type FryGrowthLog, type PaymentType,
  type BreedingProject, type BreedingType, type ClutchBatch, type ConditioningLog, type CullAction, type CullingLog,
  type DietItem, type FryFeedingLog, type FryStage, type GenerationTag, type Intervention, type MortalityEntry,
  type Parent, type ProjectDetail, type ProjectStatus, type ProjectSummary, type SeparationMethod, type SpawnTrigger,
  type SpawningEvent, type WaterSnapshot, type WeaningStatus,
} from "../breeding";

export interface BatchRow {
  id: string;
  batch_code: string;
  project_id: string;
  project_title: string;
  spawning_event_id: string;
  initial_count: number | null;
  current_estimated_count: number;
  stage: FryStage | null;
  hatch_date: string | null;
  free_swimming_date: string | null;
}

export interface ProjectInput {
  title: string;
  species_name: string;
  preset_template_id?: string | null;
  breeding_type: BreedingType;
  start_date: string;
  primary_tank_id: string;
  growout_tank_id?: string | null;
  species_slug?: string | null; // 36-breed-01
  scientific_name?: string | null;
  parents: Parent[];
  generation_tag?: GenerationTag;
  target_goals?: string | null;
}
export interface ConditioningInput {
  project_id: string;
  start_date: string;
  end_date?: string | null;
  separation_method: SeparationMethod;
  diet_regimen: DietItem[];
  conditioning_notes?: string | null;
}
export interface SpawnInput {
  project_id: string;
  spawn_date: string;
  triggers: SpawnTrigger[];
  water_params: WaterSnapshot;
  spawning_substrate?: string | null;
  estimated_egg_or_fry_count?: number | null;
  intervention_taken: Intervention;
  notes?: string | null;
  parent_recovery_days?: number | null; // 36-breed-01
  parent_recovery_notes?: string | null;
}
export interface ClutchInput {
  spawning_event_id: string;
  batch_code: string;
  initial_count?: number | null;
  current_estimated_count: number;
  hatch_date?: string | null;
  free_swimming_date?: string | null;
  water_change_schedule?: string | null;
  notes?: string | null;
}
export interface ClutchPatch {
  hatch_date?: string | null;
  free_swimming_date?: string | null;
  current_estimated_count?: number;
  water_change_schedule?: string | null;
  mortality?: MortalityEntry;
}
export interface FeedingInput {
  batch_id: string;
  stage: FryStage;
  start_date: string;
  end_date?: string | null;
  primary_foods: string[];
  feedings_per_day?: number | null;
  weaning_success_status?: WeaningStatus;
  notes?: string | null;
}
export interface CullingInput {
  batch_id: string;
  log_date: string;
  action_type: CullAction;
  quantity: number;
  recipient?: string | null;
  notes?: string | null;
  trait?: string | null; // 36-breed-01
  unit_price?: number | null;
  payment_type?: PaymentType | null;
}
export interface GrowthInput {
  batch_id: string;
  log_date: string;
  avg_length_mm?: number | null;
  sample_size?: number | null;
  count_estimate?: number | null;
  notes?: string | null;
}
export interface ExpenseInput {
  label: string;
  unit_price: number;
  quantity?: number;
  date_iso: string;
  category_id?: number | null;
  supplier_id?: number | null;
  notes?: string | null;
}
const BAP_FIELDS = ["club_name", "member_name", "member_number", "class_category", "points_claimed", "fry_count_60d",
  "fry_age_days", "witness_name", "witness_date", "submitted_date", "notes"] as const;
export type BapPatch = Partial<Omit<BapSubmission, "project_id" | "updated_at">>;

async function rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await getDb()).select<T[]>(sql, params);
}
async function one<T>(table: string, id: string): Promise<T> {
  const r = await rows<T>(`SELECT * FROM ${table} WHERE id = $1`, [id]);
  if (!r[0]) throw new Error("That record could not be found.");
  return r[0];
}
const uuid = () => crypto.randomUUID();

async function spawnDateOfBatch(spawnId: string): Promise<string> {
  const s = await rows<{ spawn_date: string }>("SELECT spawn_date FROM spawning_events WHERE id = $1", [spawnId]);
  if (!s[0]) throw new Error("That spawn could not be found.");
  return s[0].spawn_date;
}

export const breedingRepo = {
  async getProjects(opts?: { includeArchived?: boolean }): Promise<ProjectSummary[]> {
    const list = await rows<ProjectSummary>(
      `SELECT p.*,
         (SELECT COUNT(*) FROM spawning_events s WHERE s.project_id = p.id) AS spawn_count,
         (SELECT COUNT(*) FROM clutches_batches c JOIN spawning_events s ON s.id = c.spawning_event_id WHERE s.project_id = p.id) AS batch_count,
         (SELECT COALESCE(SUM(s.estimated_egg_or_fry_count), 0) FROM spawning_events s
            WHERE s.project_id = p.id AND EXISTS (SELECT 1 FROM clutches_batches c WHERE c.spawning_event_id = s.id)) AS initial_count,
         (SELECT COALESCE(SUM(c.current_estimated_count), 0) FROM clutches_batches c
            JOIN spawning_events s ON s.id = c.spawning_event_id WHERE s.project_id = p.id) AS current_count,
         (EXISTS (SELECT 1 FROM clutches_batches c JOIN spawning_events s ON s.id = c.spawning_event_id
            WHERE s.project_id = p.id AND c.hatch_date IS NOT NULL AND c.current_estimated_count > 0)
          OR EXISTS (SELECT 1 FROM culling_distribution_logs g JOIN clutches_batches c ON c.id = g.batch_id
            JOIN spawning_events s ON s.id = c.spawning_event_id WHERE s.project_id = p.id AND g.quantity > 0
            AND g.action_type IN ('Sold_LFS','Sold_Hobbyist','Traded','Retained_For_Colony'))) AS successful
       FROM breeding_projects p ${opts?.includeArchived ? "" : "WHERE p.archived_at IS NULL"}
       ORDER BY p.start_date DESC, p.created_at DESC`,
    );
    return list.map((p) => ({ ...p, successful: !!p.successful }));
  },

  async getProject(id: string): Promise<ProjectDetail | undefined> {
    const [project] = await rows<BreedingProject>("SELECT * FROM breeding_projects WHERE id = $1", [id]);
    if (!project) return undefined;
    const [conditioning, spawns, clutches, feeding, culling, growth] = await Promise.all([
      rows<ConditioningLog>("SELECT * FROM conditioning_logs WHERE project_id = $1 ORDER BY start_date, rowid", [id]),
      rows<SpawningEvent>("SELECT * FROM spawning_events WHERE project_id = $1 ORDER BY spawn_date, rowid", [id]),
      rows<ClutchBatch>(
        `SELECT c.* FROM clutches_batches c JOIN spawning_events s ON s.id = c.spawning_event_id
         WHERE s.project_id = $1 ORDER BY s.spawn_date, c.rowid`, [id]),
      rows<FryFeedingLog>(
        `SELECT f.* FROM fry_feeding_weaning_logs f JOIN clutches_batches c ON c.id = f.batch_id
         JOIN spawning_events s ON s.id = c.spawning_event_id WHERE s.project_id = $1 ORDER BY f.start_date, f.rowid`, [id]),
      rows<CullingLog>(
        `SELECT g.* FROM culling_distribution_logs g JOIN clutches_batches c ON c.id = g.batch_id
         JOIN spawning_events s ON s.id = c.spawning_event_id WHERE s.project_id = $1 ORDER BY g.log_date, g.rowid`, [id]),
      rows<FryGrowthLog>(
        `SELECT w.* FROM fry_growth_logs w JOIN clutches_batches c ON c.id = w.batch_id
         JOIN spawning_events s ON s.id = c.spawning_event_id WHERE s.project_id = $1 ORDER BY w.log_date, w.rowid`, [id]),
    ]);
    return { project, conditioning, spawns, clutches, feeding, culling, growth };
  },

  async getBatches(): Promise<BatchRow[]> {
    return rows<BatchRow>(
      `SELECT c.id, c.batch_code, p.id AS project_id, p.title AS project_title, c.spawning_event_id,
         s.estimated_egg_or_fry_count AS initial_count, c.current_estimated_count,
         (SELECT f.stage FROM fry_feeding_weaning_logs f WHERE f.batch_id = c.id ORDER BY f.start_date DESC, f.rowid DESC LIMIT 1) AS stage,
         c.hatch_date, c.free_swimming_date
       FROM clutches_batches c JOIN spawning_events s ON s.id = c.spawning_event_id
       JOIN breeding_projects p ON p.id = s.project_id
       WHERE p.status <> 'Completed' ORDER BY s.spawn_date DESC, c.rowid DESC`,
    );
  },

  async createProject(input: ProjectInput): Promise<BreedingProject> {
    const id = uuid();
    await runTransaction([
      {
        sql: `INSERT INTO breeding_projects (id, title, species_name, breeding_type, generation_tag, start_date, primary_tank_id,
                growout_tank_id, preset_template_id, target_goals, parents_json, species_slug, scientific_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        params: [id, input.title, input.species_name, input.breeding_type, input.generation_tag ?? "P0", input.start_date,
          input.primary_tank_id, input.growout_tank_id ?? null, input.preset_template_id ?? null, input.target_goals ?? null,
          JSON.stringify(input.parents), input.species_slug ?? null, input.scientific_name?.trim() || null],
      },
      { sql: "UPDATE tanks SET is_breeding = 1 WHERE id = $1", params: [input.primary_tank_id] },
    ]);
    return one<BreedingProject>("breeding_projects", id);
  },

  async updateProjectStatus(id: string, status: ProjectStatus): Promise<BreedingProject> {
    if (!(PROJECT_STATUSES as readonly string[]).includes(status)) throw new Error(`Unknown project status: ${status}`);
    await (await getDb()).execute("UPDATE breeding_projects SET status = $1 WHERE id = $2", [status, id]);
    return one<BreedingProject>("breeding_projects", id);
  },

  async updateDetails(id: string, d: { title: string; species_name: string; scientific_name: string | null }): Promise<BreedingProject> {
    if (!d.title.trim() || !d.species_name.trim()) throw new Error("A project needs a title and a common name.");
    await (await getDb()).execute(
      "UPDATE breeding_projects SET title = $1, species_name = $2, scientific_name = $3 WHERE id = $4",
      [d.title.trim(), d.species_name.trim(), d.scientific_name?.trim() || null, id],
    );
    return one<BreedingProject>("breeding_projects", id);
  },

  async updateParents(id: string, parents: Parent[]): Promise<BreedingProject> {
    await (await getDb()).execute("UPDATE breeding_projects SET parents_json = $1 WHERE id = $2", [JSON.stringify(parents), id]);
    return one<BreedingProject>("breeding_projects", id);
  },

  async logConditioning(input: ConditioningInput): Promise<ConditioningLog> {
    const id = uuid();
    await (await getDb()).execute(
      `INSERT INTO conditioning_logs (id, project_id, start_date, end_date, separation_method, diet_regimen_json, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, input.project_id, input.start_date, input.end_date ?? null, input.separation_method,
        JSON.stringify(input.diet_regimen), input.conditioning_notes ?? null],
    );
    return one<ConditioningLog>("conditioning_logs", id);
  },

  async logSpawningEvent(input: SpawnInput): Promise<SpawningEvent> {
    const id = uuid();
    await (await getDb()).execute(
      `INSERT INTO spawning_events (id, project_id, spawn_date, triggers_json, water_params_snapshot_json, spawning_substrate,
         estimated_egg_or_fry_count, intervention_taken, notes, parent_recovery_days, parent_recovery_notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [id, input.project_id, input.spawn_date, JSON.stringify(input.triggers), JSON.stringify(input.water_params),
        input.spawning_substrate ?? null, input.estimated_egg_or_fry_count ?? null, input.intervention_taken, input.notes ?? null,
        input.parent_recovery_days ?? null, input.parent_recovery_notes ?? null],
    );
    return one<SpawningEvent>("spawning_events", id);
  },

  async createClutch(input: ClutchInput): Promise<ClutchBatch> {
    validateClutchDates(await spawnDateOfBatch(input.spawning_event_id), input.hatch_date ?? null, input.free_swimming_date ?? null);
    const id = uuid();
    await (await getDb()).execute(
      `INSERT INTO clutches_batches (id, spawning_event_id, batch_code, initial_count, current_estimated_count, hatch_date,
         free_swimming_date, water_change_schedule, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, input.spawning_event_id, input.batch_code, input.initial_count ?? null, input.current_estimated_count,
        input.hatch_date ?? null, input.free_swimming_date ?? null, input.water_change_schedule ?? null, input.notes ?? null],
    );
    return one<ClutchBatch>("clutches_batches", id);
  },

  async updateClutchMetrics(id: string, patch: ClutchPatch): Promise<ClutchBatch> {
    const cur = await one<ClutchBatch>("clutches_batches", id);
    const hatch = "hatch_date" in patch ? patch.hatch_date ?? null : cur.hatch_date;
    const free = "free_swimming_date" in patch ? patch.free_swimming_date ?? null : cur.free_swimming_date;
    validateClutchDates(await spawnDateOfBatch(cur.spawning_event_id), hatch, free);
    const log = JSON.parse(cur.mortality_log_json) as MortalityEntry[];
    let count = patch.current_estimated_count ?? cur.current_estimated_count;
    if (patch.mortality) {
      log.push(patch.mortality);
      if (patch.current_estimated_count === undefined) count = Math.max(0, count - patch.mortality.count_lost);
    }
    const schedule = "water_change_schedule" in patch ? patch.water_change_schedule ?? null : cur.water_change_schedule;
    await (await getDb()).execute(
      `UPDATE clutches_batches SET hatch_date = $1, free_swimming_date = $2, current_estimated_count = $3,
         water_change_schedule = $4, mortality_log_json = $5 WHERE id = $6`,
      [hatch, free, count, schedule, JSON.stringify(log), id],
    );
    return one<ClutchBatch>("clutches_batches", id);
  },

  async logFryFeedingStage(input: FeedingInput): Promise<FryFeedingLog> {
    const id = uuid();
    await (await getDb()).execute(
      `INSERT INTO fry_feeding_weaning_logs (id, batch_id, stage, start_date, end_date, feedings_per_day, primary_foods_json,
         weaning_success_status, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, input.batch_id, input.stage, input.start_date, input.end_date ?? null, input.feedings_per_day ?? null,
        JSON.stringify(input.primary_foods), input.weaning_success_status ?? "Not_Started", input.notes ?? null],
    );
    return one<FryFeedingLog>("fry_feeding_weaning_logs", id);
  },

  async logCullingDistribution(input: CullingInput): Promise<CullingLog> {
    const id = uuid();
    if (input.payment_type != null && !(PAYMENT_TYPES as readonly string[]).includes(input.payment_type)) {
      throw new Error(`Unknown payment type: ${input.payment_type}`);
    }
    const stmts: { sql: string; params: unknown[] }[] = [{
      sql: `INSERT INTO culling_distribution_logs (id, batch_id, log_date, action_type, quantity, recipient, notes, trait, unit_price, payment_type)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      params: [id, input.batch_id, input.log_date, input.action_type, input.quantity, input.recipient ?? null, input.notes ?? null,
        input.trait ?? null, input.unit_price ?? null, input.payment_type ?? null],
    }];
    if (input.action_type !== "Retained_For_Colony") {
      stmts.push({
        sql: "UPDATE clutches_batches SET current_estimated_count = MAX(0, current_estimated_count - $1) WHERE id = $2",
        params: [input.quantity, input.batch_id],
      });
    }
    if (input.action_type.startsWith("Sold_") && input.payment_type === "Cash" && input.unit_price != null) {
      const [ctx] = await rows<{ batch_code: string; project_id: string; tank_id: string }>(
        `SELECT c.batch_code, p.id AS project_id, COALESCE(p.growout_tank_id, p.primary_tank_id) AS tank_id
         FROM clutches_batches c JOIN spawning_events s ON s.id = c.spawning_event_id
         JOIN breeding_projects p ON p.id = s.project_id WHERE c.id = $1`, [input.batch_id]);
      if (!ctx) throw new Error("That batch could not be found.");
      stmts.push({
        sql: `INSERT INTO budget_entries (kind, line, label, tank_id, unit_price, quantity, date_iso, created_at, breeding_project_id)
              VALUES ('income', 'fish', $1, $2, $3, $4, $5, $6, $7)`,
        params: [`${ctx.batch_code} – ${label(input.action_type)}`, ctx.tank_id, input.unit_price, input.quantity, input.log_date,
          new Date().toISOString(), ctx.project_id],
      });
    }
    await runTransaction(stmts as never);
    return one<CullingLog>("culling_distribution_logs", id);
  },

  async updateSpawnRecovery(id: string, r: { parent_recovery_days: number | null; parent_recovery_notes: string | null }): Promise<SpawningEvent> {
    await (await getDb()).execute("UPDATE spawning_events SET parent_recovery_days = $1, parent_recovery_notes = $2 WHERE id = $3",
      [r.parent_recovery_days, r.parent_recovery_notes, id]);
    return one<SpawningEvent>("spawning_events", id);
  },

  async logGrowth(input: GrowthInput): Promise<FryGrowthLog> {
    const id = uuid();
    await (await getDb()).execute(
      `INSERT INTO fry_growth_logs (id, batch_id, log_date, avg_length_mm, sample_size, count_estimate, notes) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [id, input.batch_id, input.log_date, input.avg_length_mm ?? null, input.sample_size ?? null, input.count_estimate ?? null, input.notes ?? null],
    );
    return one<FryGrowthLog>("fry_growth_logs", id);
  },

  async addProjectExpense(projectId: string, e: ExpenseInput): Promise<BudgetEntry> {
    const [p] = await rows<{ primary_tank_id: string }>("SELECT primary_tank_id FROM breeding_projects WHERE id = $1", [projectId]);
    if (!p) throw new Error("That project could not be found.");
    return budgetRepo.addEntry({
      kind: "expense", line: "other", label: e.label, unit_price: e.unit_price, quantity: e.quantity, date_iso: e.date_iso,
      category_id: e.category_id, supplier_id: e.supplier_id, notes: e.notes, tank_id: p.primary_tank_id, breeding_project_id: projectId,
    });
  },

  async getProjectMoney(projectId: string): Promise<BudgetEntry[]> {
    return rows<BudgetEntry>("SELECT * FROM budget_entries WHERE breeding_project_id = $1 ORDER BY date_iso, id", [projectId]);
  },

  async archiveProject(id: string, dateIso: string): Promise<BreedingProject> {
    const d = await this.getProject(id);
    if (!d) throw new Error("That record could not be found.");
    if (!isSuccessfulBreeding(d)) throw new Error("Only a project that bred successfully can be put away.");
    await (await getDb()).execute(
      "UPDATE breeding_projects SET archived_at = $1, completed_date = COALESCE(NULLIF(completed_date, ''), $1), status = 'Completed' WHERE id = $2",
      [dateIso, id]);
    return one<BreedingProject>("breeding_projects", id);
  },

  async unarchiveProject(id: string): Promise<BreedingProject> {
    await (await getDb()).execute("UPDATE breeding_projects SET archived_at = NULL WHERE id = $1", [id]);
    return one<BreedingProject>("breeding_projects", id);
  },

  async deleteProject(id: string): Promise<void> {
    await runTransaction([
      { sql: "UPDATE budget_entries SET breeding_project_id = NULL WHERE breeding_project_id = $1", params: [id] },
      { sql: "DELETE FROM breeding_projects WHERE id = $1", params: [id] },
    ]);
  },

  async getBap(projectId: string): Promise<BapSubmission | undefined> {
    return (await rows<BapSubmission>("SELECT * FROM bap_submissions WHERE project_id = $1", [projectId]))[0];
  },

  async saveBap(projectId: string, patch: BapPatch): Promise<BapSubmission> {
    if (patch.status !== undefined && !(BAP_STATUSES as readonly string[]).includes(patch.status)) {
      throw new Error(`Unknown BAP status: ${patch.status}`);
    }
    const cur = await this.getBap(projectId);
    const m = { ...(cur ?? {}), ...patch } as Record<string, unknown>;
    const vals = BAP_FIELDS.map((k) => m[k] ?? null);
    await (await getDb()).execute(
      `INSERT INTO bap_submissions (project_id, ${BAP_FIELDS.join(", ")}, status, updated_at)
       VALUES ($1, ${BAP_FIELDS.map((_, i) => `$${i + 2}`).join(", ")}, $${BAP_FIELDS.length + 2}, $${BAP_FIELDS.length + 3})
       ON CONFLICT(project_id) DO UPDATE SET ${BAP_FIELDS.map((k) => `${k} = excluded.${k}`).join(", ")},
         status = excluded.status, updated_at = excluded.updated_at`,
      [projectId, ...vals, m.status ?? "Draft", new Date().toISOString()],
    );
    return (await this.getBap(projectId))!;
  },

  async getSpawnParameterCorrelation(projectId: string): Promise<{
    readings: { date_iso: string; temperature: number | null; tds: number | null; ph: number | null }[];
    spawns: { id: string; spawn_date: string }[];
  }> {
    const readings = await rows<{ date_iso: string; temperature: number | null; tds: number | null; ph: number | null }>(
      `SELECT r.date_iso, r.temperature, r.tds, r.ph FROM water_readings r
       JOIN breeding_projects p ON p.primary_tank_id = r.tank_id WHERE p.id = $1 ORDER BY r.date_iso, r.rowid`, [projectId]);
    const spawns = await rows<{ id: string; spawn_date: string }>(
      "SELECT id, spawn_date FROM spawning_events WHERE project_id = $1 ORDER BY spawn_date, rowid", [projectId]);
    return { readings, spawns };
  },
};
