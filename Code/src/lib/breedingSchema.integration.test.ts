import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, __resetDb, getDb } from "./db";
import { BREEDING_PRESETS, presetById } from "./breedingPresets";
import { BREEDING_TYPES, PROJECT_STATUSES, SPAWN_TRIGGERS, INTERVENTIONS, FRY_STAGES, CULL_ACTIONS } from "./breeding";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const exec = async (sql: string, params: unknown[] = []) => (await getDb()).execute(sql, params);
const one = async (sql: string, params: unknown[] = []) => (await (await getDb()).select<Record<string, unknown>[]>(sql, params))[0];

const tank = (id: string) =>
  exec(
    `INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding, created_at, updated_at)
     VALUES ($1, $1, 'kit', '[]', 0, 0, '2026-01-01', '2026-01-01')`,
    [id],
  );
const project = (over: Record<string, unknown> = {}) => {
  const p = {
    id: "p1", title: "L046 pair", species_name: "Hypancistrus zebra", breeding_type: "Cave_Spawner",
    start_date: "2026-01-01", primary_tank_id: "t1", parents_json: "[]", ...over,
  };
  return exec(
    `INSERT INTO breeding_projects (id, title, species_name, breeding_type, start_date, primary_tank_id, parents_json${"status" in over ? ", status" : ""})
     VALUES ($1, $2, $3, $4, $5, $6, $7${"status" in over ? ", $8" : ""})`,
    [p.id, p.title, p.species_name, p.breeding_type, p.start_date, p.primary_tank_id, p.parents_json, ...("status" in over ? [over.status] : [])],
  );
};

describe("breeding tables (35-build-01 T240.1)", () => {
  it("a project defaults to Planning and P0", async () => {
    await tank("t1");
    await project();
    expect(await one("SELECT status, generation_tag FROM breeding_projects WHERE id = 'p1'")).toEqual({ status: "Planning", generation_tag: "P0" });
  });

  it("refuses an unknown breeding type or status, bad JSON, or a tank that does not exist", async () => {
    await tank("t1");
    await expect(project({ breeding_type: "Egg_Juggler" })).rejects.toThrow();
    await expect(project({ status: "Dreaming" })).rejects.toThrow();
    await expect(project({ parents_json: "not json" })).rejects.toThrow();
    await expect(project({ primary_tank_id: "nope" })).rejects.toThrow();
  });

  it("deleting a project removes its spawns, clutches and their logs; deleting its tank removes the project", async () => {
    await tank("t1");
    await project();
    await exec(
      `INSERT INTO spawning_events (id, project_id, spawn_date, triggers_json, water_params_snapshot_json, intervention_taken)
       VALUES ('s1', 'p1', '2026-02-01', '["Cool_Water_Change"]', '{"temp_c":26}', 'Left_With_Parents')`,
    );
    await expect(
      exec(
        `INSERT INTO spawning_events (id, project_id, spawn_date, triggers_json, water_params_snapshot_json, intervention_taken)
         VALUES ('s2', 'p1', '2026-02-01', '["Cool_Water_Change"]', '{}', 'Threw_Them_Out')`,
      ),
    ).rejects.toThrow();
    await exec(`INSERT INTO clutches_batches (id, spawning_event_id, batch_code, current_estimated_count) VALUES ('c1', 's1', 'L046-A', 40)`);
    await exec(
      `INSERT INTO fry_feeding_weaning_logs (id, batch_id, stage, start_date, primary_foods_json) VALUES ('f1', 'c1', 'Stage_2_Live_Micro_Foods', '2026-02-20', '["BBS"]')`,
    );
    await exec(`INSERT INTO culling_distribution_logs (id, batch_id, log_date, action_type, quantity) VALUES ('d1', 'c1', '2026-04-01', 'Sold_LFS', 10)`);
    await exec(
      `INSERT INTO conditioning_logs (id, project_id, start_date, separation_method, diet_regimen_json) VALUES ('k1', 'p1', '2026-01-02', 'None', '[]')`,
    );
    await expect(exec(`INSERT INTO clutches_batches (id, spawning_event_id, batch_code) VALUES ('c2', 's1', 'L046-A')`)).rejects.toThrow();

    await exec("DELETE FROM breeding_projects WHERE id = 'p1'");
    for (const t of ["spawning_events", "clutches_batches", "fry_feeding_weaning_logs", "culling_distribution_logs", "conditioning_logs"]) {
      expect(await one(`SELECT COUNT(*) AS n FROM ${t}`), t).toEqual({ n: 0 });
    }

    await project({ id: "p2" });
    await exec("DELETE FROM tanks WHERE id = 't1'");
    expect(await one("SELECT COUNT(*) AS n FROM breeding_projects")).toEqual({ n: 0 });
  });

  it("removing the grow-out tank only clears the link", async () => {
    await tank("t1");
    await tank("t2");
    await project();
    await exec("UPDATE breeding_projects SET growout_tank_id = 't2' WHERE id = 'p1'");
    await exec("DELETE FROM tanks WHERE id = 't2'");
    expect(await one("SELECT growout_tank_id FROM breeding_projects WHERE id = 'p1'")).toEqual({ growout_tank_id: null });
  });
});

describe("breeding enums and presets (35-build-01 T240.1)", () => {
  it("the enums match the spec", () => {
    expect(BREEDING_TYPES).toEqual(["Egg_Scatterer", "Egg_Depositor", "Mouthbrooder", "Bubble_Nester", "Livebearer", "Cave_Spawner", "Invertebrate_Berried"]);
    expect(PROJECT_STATUSES).toEqual(["Planning", "Conditioning", "Spawning_Attempt", "Incubating", "Fry_Rearing", "Completed", "Paused"]);
    expect(INTERVENTIONS).toEqual(["Left_With_Parents", "Pulled_Eggs_To_Tumbler", "Pulled_Eggs_To_Breeder_Box", "Stripped_Mouthbrooder", "Parents_Removed"]);
    expect(FRY_STAGES).toEqual(["Yolk_Sac_Absorption", "Stage_1_Infusoria_Liquid", "Stage_2_Live_Micro_Foods", "Stage_3_Weaning_To_Crushed_Dry", "Stage_4_Juvenile_Standard_Diet"]);
    expect(CULL_ACTIONS).toEqual(["Culled_Deformity", "Culled_Trait_Selection", "Sold_LFS", "Sold_Hobbyist", "Traded", "Retained_For_Colony"]);
    for (const t of ["Cool_Water_Change", "Warm_Water_Change", "TDS_Drop_RO_Water", "Barometric_Pressure_Drop", "Flow_Increase",
      "Cave_Added", "Live_Food_Spike", "Almond_Leaves_Tannins", "Photoperiod_Change", "Spawning_Mop_Added"]) {
      expect(SPAWN_TRIGGERS).toContain(t);
    }
  });

  it("seven presets, each with a valid type, triggers, timeline and feeding stages", () => {
    expect(BREEDING_PRESETS).toHaveLength(7);
    expect(new Set(BREEDING_PRESETS.map((p) => p.id)).size).toBe(7);
    for (const p of BREEDING_PRESETS) {
      expect(BREEDING_TYPES).toContain(p.breedingType);
      expect(p.label.length).toBeGreaterThan(3);
      expect(p.conditioning.length).toBeGreaterThan(10);
      expect(p.triggers.length).toBeGreaterThan(0);
      for (const t of p.triggers) expect(SPAWN_TRIGGERS).toContain(t);
      expect(p.feedingStages.length).toBeGreaterThan(0);
      for (const s of p.feedingStages) {
        expect(FRY_STAGES).toContain(s.stage);
        expect(s.foods.length).toBeGreaterThan(0);
      }
      const span = p.hatch ?? p.gestation;
      expect(span, p.id).toBeTruthy();
      expect(span!.min).toBeLessThanOrEqual(span!.max);
      expect(["hours", "days"]).toContain(span!.unit);
      if (p.defaultIntervention) expect(INTERVENTIONS).toContain(p.defaultIntervention);
    }
  });

  it("the presets carry the spec's numbers", () => {
    const pleco = presetById("bristlenose_hypancistrus")!;
    expect(pleco.breedingType).toBe("Cave_Spawner");
    expect(pleco.triggers).toEqual(expect.arrayContaining(["Cool_Water_Change", "TDS_Drop_RO_Water", "Barometric_Pressure_Drop", "Flow_Increase", "Cave_Added"]));
    expect(pleco.hatch).toMatchObject({ min: 4, max: 6, unit: "days" });
    expect(pleco.freeSwimming).toMatchObject({ min: 10, max: 14, unit: "days" });

    const shrimp = presetById("dwarf_shrimp")!;
    expect(shrimp.breedingType).toBe("Invertebrate_Berried");
    expect(shrimp.gestation).toMatchObject({ min: 25, max: 32, unit: "days" });

    const cory = presetById("corydoras")!;
    expect(cory.defaultIntervention).toBe("Pulled_Eggs_To_Breeder_Box");
    expect(cory.defaultAntifungal).toBe("Methylene Blue");
    expect(cory.hatch).toMatchObject({ min: 3, max: 5, unit: "days" });

    const betta = presetById("betta_splendens")!;
    expect(betta.breedingType).toBe("Bubble_Nester");
    expect(betta.hatch).toMatchObject({ min: 24, max: 36, unit: "hours" });

    const mbuna = presetById("african_mouthbrooder")!;
    expect(mbuna.defaultIntervention).toBe("Stripped_Mouthbrooder");
    expect(mbuna.gestation).toMatchObject({ min: 18, max: 24, unit: "days" });

    const guppy = presetById("livebearer")!;
    expect(guppy.gestation).toMatchObject({ min: 24, max: 30, unit: "days" });
    expect(guppy.triggers).toContain("Spawning_Mop_Added");

    const danio = presetById("egg_scatterer")!;
    expect(danio.defaultIntervention).toBe("Parents_Removed");
    expect(danio.hatch).toMatchObject({ min: 24, max: 48, unit: "hours" });
    expect(presetById("nope")).toBeUndefined();
  });
});
