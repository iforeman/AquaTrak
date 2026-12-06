export const BREEDING_TYPES = ["Egg_Scatterer", "Egg_Depositor", "Mouthbrooder", "Bubble_Nester", "Livebearer", "Cave_Spawner", "Invertebrate_Berried"] as const;
export type BreedingType = (typeof BREEDING_TYPES)[number];
export const PROJECT_STATUSES = ["Planning", "Conditioning", "Spawning_Attempt", "Incubating", "Fry_Rearing", "Completed", "Paused"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const GENERATION_TAGS = ["P0", "F1", "F2", "F3", "Line_Bred"] as const;
export type GenerationTag = (typeof GENERATION_TAGS)[number];
export const SEPARATION_METHODS = ["None", "Tank_Divider", "Separate_Tanks", "Conditioning_Basket"] as const;
export type SeparationMethod = (typeof SEPARATION_METHODS)[number];
export const SPAWN_TRIGGERS = [
  "Cool_Water_Change", "Warm_Water_Change", "TDS_Drop_RO_Water", "Barometric_Pressure_Drop", "Flow_Increase",
  "Cave_Added", "Live_Food_Spike", "Almond_Leaves_Tannins", "Photoperiod_Change", "Spawning_Mop_Added",
] as const;
export type SpawnTrigger = (typeof SPAWN_TRIGGERS)[number];
export const INTERVENTIONS = ["Left_With_Parents", "Pulled_Eggs_To_Tumbler", "Pulled_Eggs_To_Breeder_Box", "Stripped_Mouthbrooder", "Parents_Removed"] as const;
export type Intervention = (typeof INTERVENTIONS)[number];
export const FRY_STAGES = ["Yolk_Sac_Absorption", "Stage_1_Infusoria_Liquid", "Stage_2_Live_Micro_Foods", "Stage_3_Weaning_To_Crushed_Dry", "Stage_4_Juvenile_Standard_Diet"] as const;
export type FryStage = (typeof FRY_STAGES)[number];
export const WEANING_STATUSES = ["Not_Started", "In_Progress", "Fully_Weaned"] as const;
export type WeaningStatus = (typeof WEANING_STATUSES)[number];
export const CULL_ACTIONS = ["Culled_Deformity", "Culled_Trait_Selection", "Sold_LFS", "Sold_Hobbyist", "Traded", "Retained_For_Colony"] as const;
export type CullAction = (typeof CULL_ACTIONS)[number];

export interface BreedingProject {
  id: string;
  title: string;
  species_name: string;
  breeding_type: BreedingType;
  status: ProjectStatus;
  generation_tag: GenerationTag;
  start_date: string;
  primary_tank_id: string;
  growout_tank_id: string | null;
  preset_template_id: string | null;
  target_goals: string | null;
  parents_json: string;
  notes: string | null;
  created_at: string;
  species_slug: string | null; // 36-breed-01
  scientific_name: string | null; // 0031: shown beside the common name (species_name)
  archived_at: string | null;
  completed_date: string | null;
}
export interface ConditioningLog {
  id: string;
  project_id: string;
  start_date: string;
  end_date: string | null;
  separation_method: SeparationMethod;
  diet_regimen_json: string;
  notes: string | null;
  created_at: string;
}
export interface SpawningEvent {
  id: string;
  project_id: string;
  spawn_date: string;
  triggers_json: string;
  spawning_substrate: string | null;
  estimated_egg_or_fry_count: number | null;
  water_params_snapshot_json: string;
  intervention_taken: Intervention;
  notes: string | null;
  created_at: string;
  parent_recovery_days: number | null; // 36-breed-01
  parent_recovery_notes: string | null;
}
export interface ClutchBatch {
  id: string;
  spawning_event_id: string;
  batch_code: string;
  initial_count: number | null;
  current_estimated_count: number;
  hatch_date: string | null;
  free_swimming_date: string | null;
  water_change_schedule: string | null;
  mortality_log_json: string;
  notes: string | null;
  created_at: string;
}
export interface FryFeedingLog {
  id: string;
  batch_id: string;
  stage: FryStage;
  start_date: string;
  end_date: string | null;
  feedings_per_day: number | null;
  primary_foods_json: string;
  weaning_success_status: WeaningStatus;
  notes: string | null;
  created_at: string;
}
export interface CullingLog {
  id: string;
  batch_id: string;
  log_date: string;
  action_type: CullAction;
  quantity: number;
  recipient: string | null;
  notes: string | null;
  created_at: string;
  trait: string | null; // 36-breed-01
  unit_price: number | null;
  payment_type: PaymentType | null;
}
export const PAYMENT_TYPES = ["Cash", "Store_Credit", "Trade", "None"] as const; // 36-breed-01
export type PaymentType = (typeof PAYMENT_TYPES)[number];
export const BAP_STATUSES = ["Draft", "Submitted", "Approved"] as const;
export type BapStatus = (typeof BAP_STATUSES)[number];
export interface FryGrowthLog {
  id: string;
  batch_id: string;
  log_date: string;
  avg_length_mm: number | null;
  sample_size: number | null;
  count_estimate: number | null;
  notes: string | null;
  created_at: string;
}
export interface BapSubmission {
  project_id: string;
  club_name: string | null;
  member_name: string | null;
  member_number: string | null;
  class_category: string | null;
  points_claimed: number | null;
  fry_count_60d: number | null;
  fry_age_days: number | null;
  witness_name: string | null;
  witness_date: string | null;
  submitted_date: string | null;
  status: BapStatus;
  notes: string | null;
  updated_at: string;
}
export interface SpeciesSexing {
  slug: string;
  male_traits: string | null;
  female_traits: string | null;
  notes: string | null;
  updated_at: string;
}

export interface Parent {
  tank_id: string;
  fish_id: string;
  role: "Male" | "Female" | "Unsexed";
  genetics_notes: string | null;
  from_batch_code?: string | null;
}
export interface DietItem {
  food_type: string;
  food_name: string;
  frequency_per_day: number;
}
export interface WaterSnapshot {
  temp_c: number | null;
  ph: number | null;
  gh: number | null;
  kh: number | null;
  tds: number | null;
  ammonia: number | null;
  nitrite: number | null;
  nitrate: number | null;
}
export interface MortalityEntry {
  date: string;
  count_lost: number;
  suspected_cause: string;
}

export function label(v: string): string {
  return v.replace(/_/g, " ");
}

export type ProjectSummary = BreedingProject & { spawn_count: number; batch_count: number; initial_count: number; current_count: number; successful: boolean };
export type ProjectDetail = {
  project: BreedingProject;
  conditioning: ConditioningLog[];
  spawns: SpawningEvent[];
  clutches: ClutchBatch[];
  feeding: FryFeedingLog[];
  culling: CullingLog[];
  growth: FryGrowthLog[];
};

const KEPT_OR_SOLD: readonly string[] = ["Sold_LFS", "Sold_Hobbyist", "Traded", "Retained_For_Colony"];
export function isSuccessfulBreeding(d: Pick<ProjectDetail, "clutches" | "culling">): boolean {
  return d.clutches.some((c) => !!c.hatch_date && c.current_estimated_count > 0)
    || d.culling.some((g) => KEPT_OR_SOLD.includes(g.action_type) && g.quantity > 0);
}

export function survivalRate(current: number, initial: number): number {
  return initial <= 0 ? 0 : Math.min(100, Math.floor((current / initial) * 100));
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "now";
  const minutes = Math.ceil(ms / 60000);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
}

export interface TimelineEvent {
  date: string;
  kind: "start" | "conditioning" | "spawn" | "hatch" | "free_swimming" | "mortality" | "feeding" | "culling";
  title: string;
  detail?: string;
}

export function projectTimeline(d: ProjectDetail): TimelineEvent[] {
  const ev: TimelineEvent[] = [{ date: d.project.start_date.slice(0, 10), kind: "start", title: "Project started" }];
  for (const c of d.conditioning) ev.push({ date: c.start_date.slice(0, 10), kind: "conditioning", title: "Conditioning", detail: label(c.separation_method) });
  for (const s of d.spawns) {
    ev.push({ date: s.spawn_date.slice(0, 10), kind: "spawn", title: "Spawn", detail: s.estimated_egg_or_fry_count != null ? `about ${s.estimated_egg_or_fry_count}` : undefined });
  }
  for (const c of d.clutches) {
    if (c.hatch_date) ev.push({ date: c.hatch_date.slice(0, 10), kind: "hatch", title: `Hatch ${c.batch_code}` });
    if (c.free_swimming_date) ev.push({ date: c.free_swimming_date.slice(0, 10), kind: "free_swimming", title: `Free swimming ${c.batch_code}` });
  }
  for (const c of d.clutches) {
    for (const m of JSON.parse(c.mortality_log_json || "[]") as MortalityEntry[]) {
      ev.push({ date: m.date.slice(0, 10), kind: "mortality", title: `Lost ${m.count_lost} (${c.batch_code})`, detail: m.suspected_cause });
    }
  }
  for (const f of d.feeding) ev.push({ date: f.start_date.slice(0, 10), kind: "feeding", title: label(f.stage) });
  for (const g of d.culling) ev.push({ date: g.log_date.slice(0, 10), kind: "culling", title: `${label(g.action_type)}: ${g.quantity}` });
  return ev.map((e, i) => ({ e, i })).sort((a, b) => (a.e.date < b.e.date ? -1 : a.e.date > b.e.date ? 1 : a.i - b.i)).map((x) => x.e);
}

export function siblingPairing(parents: Parent[]): boolean {
  const seen = new Set<string>();
  for (const p of parents) {
    const c = p.from_batch_code?.trim();
    if (!c) continue;
    if (seen.has(c)) return true;
    seen.add(c);
  }
  return false;
}

export function nextGeneration(tag: GenerationTag): GenerationTag {
  const i = GENERATION_TAGS.indexOf(tag);
  return GENERATION_TAGS[Math.min(GENERATION_TAGS.length - 1, i + 1)] ?? "Line_Bred";
}

export function currentStage(feeding: FryFeedingLog[]): FryStage | null {
  let best: FryFeedingLog | null = null;
  for (const f of feeding) if (!best || f.start_date >= best.start_date) best = f;
  return best ? best.stage : null;
}

export interface SpawnChartPoint { date: string; temperature: number | null; ph: number | null; tds: number | null; spawn: boolean }

export function spawnChartData(
  readings: { date_iso: string; temperature: number | null; ph: number | null; tds: number | null }[],
  spawns: { id: string; spawn_date: string }[],
): SpawnChartPoint[] {
  const byDay = new Map<string, (typeof readings)[number]>();
  for (const r of readings) {
    const d = r.date_iso.slice(0, 10);
    const cur = byDay.get(d);
    if (!cur || r.date_iso >= cur.date_iso) byDay.set(d, r);
  }
  const spawnDays = new Set(spawns.map((s) => s.spawn_date.slice(0, 10)));
  const points = new Map<string, SpawnChartPoint>();
  for (const [date, r] of byDay) {
    points.set(date, { date, temperature: r.temperature ?? null, ph: r.ph ?? null, tds: r.tds ?? null, spawn: spawnDays.has(date) });
  }
  for (const date of spawnDays) {
    if (!points.has(date)) points.set(date, { date, temperature: null, ph: null, tds: null, spawn: true });
  }
  return [...points.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function validateClutchDates(spawnDate: string, hatch: string | null, freeSwimming: string | null): void {
  const d = (v: string) => v.slice(0, 10);
  if (hatch && d(hatch) < d(spawnDate)) throw new Error("The hatch date can't be before the spawn date.");
  if (freeSwimming) {
    if (hatch) {
      if (d(freeSwimming) < d(hatch)) throw new Error("The free-swimming date can't be before the hatch date.");
    } else if (d(freeSwimming) < d(spawnDate)) throw new Error("The free-swimming date can't be before the spawn date.");
  }
}
