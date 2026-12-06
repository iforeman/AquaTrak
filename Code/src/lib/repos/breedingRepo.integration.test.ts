import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb, getDb } from "../db";
import { breedingRepo } from "./breeding";
import { validateClutchDates } from "../breeding";
import { deleteTank } from "./tanks";
import { loadSampleData, clearSampleData } from "../sampleData";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const db = async () => getDb();
const tank = async (id: string) =>
  (await db()).execute(
    `INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding, created_at, updated_at)
     VALUES ($1, $1, 'kit', '[]', 0, 0, '2026-01-01', '2026-01-01')`,
    [id],
  );
const reading = async (tankId: string, date: string, temperature: number, ph: number, tds: number | null) =>
  (await db()).execute(
    `INSERT INTO water_readings (tank_id, date_iso, created_at, ammonia, nitrite, nitrate, ph, temperature, fish_count, fish_deaths, algae_level, tds)
     VALUES ($1, $2, $2, 0, 0, 10, $3, $4, 2, 0, 0, $5)`,
    [tankId, date, ph, temperature, tds],
  );

const newProject = () =>
  breedingRepo.createProject({
    title: "L046 pair", species_name: "Hypancistrus zebra", preset_template_id: "bristlenose_hypancistrus",
    breeding_type: "Cave_Spawner", start_date: "2026-01-01", primary_tank_id: "t1",
    parents: [
      { tank_id: "t1", fish_id: "hypancistrus_zebra", role: "Male", genetics_notes: "WC" },
      { tank_id: "t1", fish_id: "hypancistrus_zebra", role: "Female", genetics_notes: null },
    ],
  });

const snapshot = { temp_c: 27, ph: 6.8, gh: 4, kh: 2, tds: 120, ammonia: 0, nitrite: 0, nitrate: 10 };

describe("validateClutchDates", () => {
  it("allows spawn <= hatch <= free-swimming and blanks, refuses the rest", () => {
    expect(() => validateClutchDates("2026-02-01", "2026-02-05", "2026-02-15")).not.toThrow();
    expect(() => validateClutchDates("2026-02-01", null, null)).not.toThrow();
    expect(() => validateClutchDates("2026-02-01", "2026-02-01", "2026-02-01")).not.toThrow();
    expect(() => validateClutchDates("2026-02-01", "2026-01-31", null)).toThrow(/hatch/i);
    expect(() => validateClutchDates("2026-02-01", "2026-02-05", "2026-02-04")).toThrow(/free/i);
    expect(() => validateClutchDates("2026-02-01", null, "2026-01-30")).toThrow(/free/i);
  });
});

describe("breedingRepo (35-build-01 T240.2)", () => {
  it("creates a project, marks its tank as a breeding tank and lists it", async () => {
    await tank("t1");
    const p = await newProject();
    expect(p).toMatchObject({ title: "L046 pair", status: "Planning", generation_tag: "P0", primary_tank_id: "t1" });
    expect(typeof p.id).toBe("string");
    expect(JSON.parse(p.parents_json)).toHaveLength(2);
    const [t] = await (await db()).select<{ is_breeding: number }[]>("SELECT is_breeding FROM tanks WHERE id = 't1'");
    expect(t!.is_breeding).toBe(1);
    await breedingRepo.updateProjectStatus(p.id, "Conditioning");
    const list = await breedingRepo.getProjects();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: p.id, status: "Conditioning", spawn_count: 0, batch_count: 0 });
    await expect(breedingRepo.updateProjectStatus(p.id, "Sleeping" as never)).rejects.toThrow();
  });

  it("logs conditioning, a spawn, a clutch, feeding stages and culling, and reads it all back", async () => {
    await tank("t1");
    const p = await newProject();
    await breedingRepo.logConditioning({
      project_id: p.id, start_date: "2026-01-02", separation_method: "Separate_Tanks",
      diet_regimen: [{ food_type: "Frozen", food_name: "Bloodworm", frequency_per_day: 2 }], conditioning_notes: "Plump",
    });
    const s = await breedingRepo.logSpawningEvent({
      project_id: p.id, spawn_date: "2026-02-01", triggers: ["Cool_Water_Change", "Cave_Added"], water_params: snapshot,
      spawning_substrate: "Slate cave", estimated_egg_or_fry_count: 20, intervention_taken: "Left_With_Parents",
    });
    expect(JSON.parse(s.triggers_json)).toEqual(["Cool_Water_Change", "Cave_Added"]);
    expect(JSON.parse(s.water_params_snapshot_json)).toEqual(snapshot);

    await expect(
      breedingRepo.createClutch({ spawning_event_id: s.id, batch_code: "L046-A", hatch_date: "2026-01-20", current_estimated_count: 20 }),
    ).rejects.toThrow(/hatch/i);
    const c = await breedingRepo.createClutch({ spawning_event_id: s.id, batch_code: "L046-A", hatch_date: "2026-02-06", current_estimated_count: 20 });
    await expect(breedingRepo.updateClutchMetrics(c.id, { free_swimming_date: "2026-02-03" })).rejects.toThrow(/free/i);

    const after = await breedingRepo.updateClutchMetrics(c.id, {
      free_swimming_date: "2026-02-16", mortality: { date: "2026-02-10", count_lost: 3, suspected_cause: "Fungus" },
    });
    expect(after.current_estimated_count).toBe(17);
    expect(JSON.parse(after.mortality_log_json)).toEqual([{ date: "2026-02-10", count_lost: 3, suspected_cause: "Fungus" }]);

    await breedingRepo.logFryFeedingStage({ batch_id: c.id, stage: "Stage_2_Live_Micro_Foods", start_date: "2026-02-16", primary_foods: ["BBS", "Repashy Soilent Green"], feedings_per_day: 4 });
    await breedingRepo.logCullingDistribution({ batch_id: c.id, log_date: "2026-04-01", action_type: "Sold_LFS", quantity: 5 });
    await breedingRepo.logCullingDistribution({ batch_id: c.id, log_date: "2026-04-02", action_type: "Retained_For_Colony", quantity: 4 });

    const d = (await breedingRepo.getProject(p.id))!;
    expect(d.project.id).toBe(p.id);
    expect(d.conditioning).toHaveLength(1);
    expect(d.spawns.map((x) => x.id)).toEqual([s.id]);
    expect(d.clutches).toHaveLength(1);
    expect(d.clutches[0]!.current_estimated_count).toBe(12);
    expect(d.feeding.map((f) => f.stage)).toEqual(["Stage_2_Live_Micro_Foods"]);
    expect(d.culling.map((x) => x.action_type)).toEqual(["Sold_LFS", "Retained_For_Colony"]);

    const [sum] = await breedingRepo.getProjects();
    expect(sum).toMatchObject({ spawn_count: 1, batch_count: 1, initial_count: 20, current_count: 12 });
    expect(await breedingRepo.getProject("missing")).toBeUndefined();
  });

  it("the parameter correlation gives the tank's readings oldest first and the spawn dates", async () => {
    await tank("t1");
    await tank("t2");
    const p = await newProject();
    await reading("t1", "2026-01-20T09:00:00.000Z", 28, 7.0, 180);
    await reading("t1", "2026-01-31T09:00:00.000Z", 24.5, 6.6, 90);
    await reading("t1", "2026-01-10T09:00:00.000Z", 28, 7.1, null);
    await reading("t2", "2026-01-15T09:00:00.000Z", 30, 8, 400);
    await breedingRepo.logSpawningEvent({
      project_id: p.id, spawn_date: "2026-02-01", triggers: ["Cool_Water_Change"], water_params: snapshot,
      estimated_egg_or_fry_count: 12, intervention_taken: "Left_With_Parents",
    });
    const c = await breedingRepo.getSpawnParameterCorrelation(p.id);
    expect(c.readings.map((r) => r.temperature)).toEqual([28, 28, 24.5]);
    expect(c.readings[0]).toMatchObject({ ph: 7.1, tds: null });
    expect(c.spawns.map((s) => s.spawn_date)).toEqual(["2026-02-01"]);
  });

  it("removing the tank removes its projects", async () => {
    await tank("t1");
    await newProject();
    await deleteTank("t1");
    expect(await breedingRepo.getProjects()).toEqual([]);
  });

  it("the sample data has a Hypancistrus pleco project and a Caridina shrimp colony, and clearing removes them", async () => {
    await loadSampleData();
    const list = await breedingRepo.getProjects();
    expect(list).toHaveLength(2);
    expect(list.map((p) => p.species_name).join(" ")).toMatch(/Hypancistrus/);
    expect(list.map((p) => p.species_name).join(" ")).toMatch(/Caridina/);
    for (const p of list) {
      expect(p.id.startsWith("seed-")).toBe(true);
      expect(p.spawn_count).toBeGreaterThan(0);
      expect(p.batch_count).toBeGreaterThan(0);
    }
    await clearSampleData();
    expect(await breedingRepo.getProjects()).toEqual([]);
  }, 60_000);
});
