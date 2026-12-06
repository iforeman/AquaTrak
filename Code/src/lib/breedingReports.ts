import {
  FRY_STAGES, nextGeneration, survivalRate,
  type BapSubmission, type MortalityEntry, type Parent, type ProjectDetail, type WaterSnapshot,
} from "./breeding";

const day = (s: string) => s.slice(0, 10);
const DAY_MS = 86400000;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(day(b)) - Date.parse(day(a))) / DAY_MS);
const round = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp;
const cents = (n: number) => Math.round(n * 100) / 100;
const avg = (xs: number[]) => (xs.length ? round(xs.reduce((a, b) => a + b, 0) / xs.length, 1) : null);
const parse = <T,>(s: string | null | undefined, fallback: T): T => {
  try { return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; }
};

export function spawningSummary(d: ProjectDetail) {
  const triggerCounts: Record<string, number> = {};
  const spawns = d.spawns.map((s) => {
    const triggers = parse<string[]>(s.triggers_json, []);
    for (const t of triggers) triggerCounts[t] = (triggerCounts[t] ?? 0) + 1;
    const w = parse<Partial<WaterSnapshot>>(s.water_params_snapshot_json, {});
    const c = d.clutches.find((x) => x.spawning_event_id === s.id);
    const hatch = c?.hatch_date ? day(c.hatch_date) : null;
    const free = c?.free_swimming_date ? day(c.free_swimming_date) : null;
    return {
      id: s.id, date: day(s.spawn_date), triggers,
      temp_c: w.temp_c ?? null, ph: w.ph ?? null, tds: w.tds ?? null, gh: w.gh ?? null, kh: w.kh ?? null,
      intervention: s.intervention_taken, antifungal: (s as { antifungal_treatment?: string | null }).antifungal_treatment ?? null,
      substrate: s.spawning_substrate,
      eggs: s.estimated_egg_or_fry_count, hatch_date: hatch, free_swimming_date: free,
      incubation_days: hatch ? daysBetween(s.spawn_date, hatch) : null,
      free_swim_days: hatch && free ? daysBetween(hatch, free) : null,
      parent_recovery_days: s.parent_recovery_days, parent_recovery_notes: s.parent_recovery_notes,
    };
  });
  const nums = (xs: (number | null)[]) => xs.filter((x): x is number => x != null);
  return {
    spawns, triggerCounts,
    avgIncubationDays: avg(nums(spawns.map((s) => s.incubation_days))),
    avgParentRecoveryDays: avg(nums(spawns.map((s) => s.parent_recovery_days))),
  };
}

type Reading = { date_iso: string; ammonia: number | null; nitrite: number | null; nitrate: number | null; temperature: number | null };

export function fryReport(d: ProjectDetail, readings: Reading[]) {
  const sorted = [...readings].sort((a, b) => (a.date_iso < b.date_iso ? -1 : a.date_iso > b.date_iso ? 1 : 0));
  return d.clutches.map((c) => {
    const spawn = d.spawns.find((s) => s.id === c.spawning_event_id);
    const initial = c.initial_count ?? spawn?.estimated_egg_or_fry_count ?? 0;
    const mort = parse<MortalityEntry[]>(c.mortality_log_json, []);
    const steps: { date: string; lost: number; label: string }[] = [
      ...mort.map((m) => ({ date: day(m.date), lost: m.count_lost, label: m.suspected_cause })),
      ...d.culling.filter((g) => g.batch_id === c.id && g.action_type !== "Retained_For_Colony")
        .map((g) => ({ date: day(g.log_date), lost: g.quantity, label: g.action_type })),
    ].map((x, i) => ({ x, i })).sort((a, b) => (a.x.date < b.x.date ? -1 : a.x.date > b.x.date ? 1 : a.i - b.i)).map((y) => y.x);
    let left = initial;
    const milestones = [{ date: spawn ? day(spawn.spawn_date) : day(c.created_at || d.project.start_date), remaining: initial, label: "Spawn" }];
    for (const s of steps) {
      left = Math.max(0, left - s.lost);
      milestones.push({ date: s.date, remaining: left, label: s.label });
    }
    const fs = d.feeding.filter((f) => f.batch_id === c.id).sort((a, b) => (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : 0));
    const stages = fs.map((f, i) => ({
      stage: f.stage, start: day(f.start_date), days: fs[i + 1] ? daysBetween(f.start_date, fs[i + 1]!.start_date) : null,
      foods: parse<string[]>(f.primary_foods_json, []), feedings_per_day: f.feedings_per_day, weaning: f.weaning_success_status,
    }));
    const gl = d.growth.filter((g) => g.batch_id === c.id).sort((a, b) => (a.log_date < b.log_date ? -1 : a.log_date > b.log_date ? 1 : 0));
    const growth = gl.map((g, i) => {
      const prev = gl[i - 1];
      const span = prev ? daysBetween(prev.log_date, g.log_date) : 0;
      const mm = prev && prev.avg_length_mm != null && g.avg_length_mm != null && span > 0
        ? round(((g.avg_length_mm - prev.avg_length_mm) / span) * 7, 1) : null;
      return { date: day(g.log_date), avg_length_mm: g.avg_length_mm, count_estimate: g.count_estimate, mm_per_week: mm };
    });
    const losses = mort.map((m) => {
      const r = [...sorted].reverse().find((x) => day(x.date_iso) <= day(m.date));
      return {
        date: day(m.date), count_lost: m.count_lost, cause: m.suspected_cause,
        ammonia: r?.ammonia ?? null, nitrite: r?.nitrite ?? null, nitrate: r?.nitrate ?? null, temperature: r?.temperature ?? null,
      };
    });
    return {
      batch_code: c.batch_code, initial, current: c.current_estimated_count,
      survival: survivalRate(c.current_estimated_count, initial), milestones, stages, growth, losses,
    };
  });
}

export function geneticsReport(d: ProjectDetail) {
  const lineage: string[] = ["P0"];
  let t = "P0" as ReturnType<typeof nextGeneration>;
  while (t !== d.project.generation_tag && nextGeneration(t) !== t) { t = nextGeneration(t); lineage.push(t); }
  const traits: Record<string, number> = {};
  const byAction: Record<string, number> = {};
  for (const g of d.culling) {
    if (g.trait) traits[g.trait] = (traits[g.trait] ?? 0) + g.quantity;
    byAction[g.action_type] = (byAction[g.action_type] ?? 0) + g.quantity;
  }
  const total = d.clutches.reduce((a, c) => a + (c.initial_count ?? 0), 0);
  const deformed = byAction.Culled_Deformity ?? 0;
  return {
    lineage, parents: parse<Parent[]>(d.project.parents_json, []), traits, byAction,
    deformity: { deformed, total, rate: total > 0 ? round((deformed / total) * 100, 1) : 0 },
  };
}

export function financialReport(
  d: ProjectDetail,
  entries: { kind: string; unit_price: number; quantity: number }[],
  litres: { primary: number | null; growout: number | null },
  todayIso: string,
) {
  const expenses = cents(entries.filter((e) => e.kind === "expense").reduce((a, e) => a + e.unit_price * e.quantity, 0));
  const money = (pay: string) => cents(d.culling.filter((g) => g.payment_type === pay).reduce((a, g) => a + (g.unit_price ?? 0) * g.quantity, 0));
  const cashRevenue = money("Cash");
  const fryProduced = d.clutches.reduce((a, c) => a + (c.initial_count ?? 0), 0);
  const days = daysBetween(d.project.start_date, d.project.completed_date ?? todayIso) + 1;
  const litreDays = ((litres.primary ?? 0) + (litres.growout ?? 0)) * days;
  return {
    expenses, cashRevenue, storeCredit: money("Store_Credit"),
    traded: d.culling.filter((g) => g.action_type === "Traded").reduce((a, g) => a + g.quantity, 0),
    net: cents(cashRevenue - expenses), fryProduced, days, litreDays,
    fryPer100LitreDays: litreDays > 0 ? round((fryProduced / litreDays) * 100, 2) : 0,
  };
}

export function bapForm(d: ProjectDetail, bap: Partial<BapSubmission>, todayIso: string) {
  const first = spawningSummary(d).spawns[0];
  const hatch = first?.hatch_date ?? null;
  const foods: string[] = [];
  const order = (s: string) => FRY_STAGES.indexOf(s as (typeof FRY_STAGES)[number]);
  for (const f of [...d.feeding].sort((a, b) => order(a.stage) - order(b.stage))) {
    for (const x of parse<string[]>(f.primary_foods_json, [])) if (!foods.includes(x)) foods.push(x);
  }
  return {
    ...bap,
    species: d.project.species_name, scientificName: d.project.scientific_name ?? null, breedingType: d.project.breeding_type,
    generation: d.project.generation_tag, spawn_date: first?.date ?? null, hatch_date: hatch,
    fry_age_days: hatch ? daysBetween(hatch, todayIso) : null,
    fry_count: bap.fry_count_60d ?? d.clutches.reduce((a, c) => a + c.current_estimated_count, 0),
    water: { temp_c: first?.temp_c ?? null, ph: first?.ph ?? null, gh: first?.gh ?? null, kh: first?.kh ?? null, tds: first?.tds ?? null },
    foods, spawning_method: first?.intervention ?? null, substrate: first?.substrate ?? null,
  };
}
