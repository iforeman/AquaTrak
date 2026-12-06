import { describe, it, expect } from "vitest";
import { spawningSummary, fryReport, geneticsReport, financialReport, bapForm } from "./breedingReports";
import type { ProjectDetail } from "./breeding";

const detail = (): ProjectDetail =>
  ({
    project: {
      id: "p1", title: "Bronze cories", species_name: "Bronze Corydoras", species_slug: "bronze-corydoras",
      preset_template_id: "corydoras", breeding_type: "Egg_Depositor", status: "Fry_Rearing", generation_tag: "F1",
      start_date: "2026-01-01", primary_tank_id: "t1", growout_tank_id: "t2",
      parents_json: JSON.stringify([
        { tank_id: "t1", fish_id: "Bronze Corydoras", role: "Male", genetics_notes: "Albino carrier", from_batch_code: null },
        { tank_id: "t1", fish_id: "Bronze Corydoras", role: "Female", genetics_notes: null, from_batch_code: null },
      ]),
      target_goals: null, created_at: "", archived_at: null, completed_date: "2026-03-31",
    },
    conditioning: [],
    spawns: [
      { id: "s1", project_id: "p1", spawn_date: "2026-02-01", triggers_json: '["Cool_Water_Change","Flow_Increase"]',
        water_params_snapshot_json: '{"temp_c":24,"ph":6.8,"gh":4,"kh":2,"tds":110,"ammonia":0,"nitrite":0,"nitrate":10}',
        spawning_substrate: "Glass", estimated_egg_or_fry_count: 40, egg_viability_notes: null, intervention_taken: "Parents_Removed",
        antifungal_treatment: "Methylene Blue", parent_recovery_days: 12, parent_recovery_notes: "Female thin" },
      { id: "s2", project_id: "p1", spawn_date: "2026-03-01", triggers_json: '["Cool_Water_Change"]',
        water_params_snapshot_json: '{"temp_c":23,"ph":6.9,"gh":4,"kh":2,"tds":100,"ammonia":0,"nitrite":0,"nitrate":5}',
        spawning_substrate: null, estimated_egg_or_fry_count: 20, egg_viability_notes: null, intervention_taken: "Left_With_Parents",
        antifungal_treatment: null, parent_recovery_days: null, parent_recovery_notes: null },
    ],
    clutches: [
      { id: "c1", spawning_event_id: "s1", batch_code: "BC-1", initial_count: 40, current_estimated_count: 20, hatch_date: "2026-02-05",
        free_swimming_date: "2026-02-08", mortality_log_json: '[{"date":"2026-02-10","count_lost":6,"suspected_cause":"Fungus"},{"date":"2026-02-20","count_lost":4,"suspected_cause":"Ammonia"}]',
        water_change_schedule: null },
    ],
    feeding: [
      { id: "f1", batch_id: "c1", stage: "Stage_1_Infusoria_Liquid", start_date: "2026-02-08", primary_foods_json: '["Infusoria"]', feedings_per_day: 4, weaning_success_status: "Fully_Weaned", notes: null },
      { id: "f2", batch_id: "c1", stage: "Stage_2_Live_Micro_Foods", start_date: "2026-02-15", primary_foods_json: '["BBS","Microworms"]', feedings_per_day: 3, weaning_success_status: "In_Progress", notes: null },
    ],
    culling: [
      { id: "d1", batch_id: "c1", log_date: "2026-03-20", action_type: "Culled_Deformity", quantity: 2, recipient: null, notes: null, trait: "Bent spine", unit_price: null, payment_type: null },
      { id: "d2", batch_id: "c1", log_date: "2026-03-21", action_type: "Culled_Trait_Selection", quantity: 3, recipient: null, notes: null, trait: "Poor colour", unit_price: null, payment_type: null },
      { id: "d3", batch_id: "c1", log_date: "2026-03-25", action_type: "Sold_LFS", quantity: 5, recipient: "Shop", notes: null, trait: null, unit_price: 2, payment_type: "Store_Credit" },
      { id: "d4", batch_id: "c1", log_date: "2026-03-26", action_type: "Sold_Hobbyist", quantity: 4, recipient: "Club", notes: null, trait: null, unit_price: 2.5, payment_type: "Cash" },
    ],
    growth: [
      { id: "g1", batch_id: "c1", log_date: "2026-03-01", avg_length_mm: 6, sample_size: 5, count_estimate: 28, notes: null },
      { id: "g2", batch_id: "c1", log_date: "2026-03-15", avg_length_mm: 11, sample_size: 5, count_estimate: 26, notes: null },
    ],
  }) as unknown as ProjectDetail;

describe("spawningSummary", () => {
  it("lists each spawn with its triggers, water, incubation and parent recovery, and counts the triggers", () => {
    const r = spawningSummary(detail());
    expect(r.spawns).toHaveLength(2);
    expect(r.spawns[0]).toMatchObject({
      date: "2026-02-01", triggers: ["Cool_Water_Change", "Flow_Increase"], temp_c: 24, tds: 110, ph: 6.8,
      intervention: "Parents_Removed", eggs: 40, hatch_date: "2026-02-05", free_swimming_date: "2026-02-08",
      incubation_days: 4, free_swim_days: 3, parent_recovery_days: 12, parent_recovery_notes: "Female thin",
    });
    expect(r.spawns[1]).toMatchObject({ hatch_date: null, incubation_days: null, parent_recovery_days: null });
    expect(r.triggerCounts).toEqual({ Cool_Water_Change: 2, Flow_Increase: 1 });
    expect(r.avgIncubationDays).toBe(4);
    expect(r.avgParentRecoveryDays).toBe(12);
  });
});

describe("fryReport", () => {
  it("attrition milestones, feeding stages and losses beside the grow-out water tests", () => {
    const readings = [
      { date_iso: "2026-02-09T08:00:00.000Z", ammonia: 0.25, nitrite: 0, nitrate: 5, temperature: 25 },
      { date_iso: "2026-02-19T08:00:00.000Z", ammonia: 1, nitrite: 0.5, nitrate: 20, temperature: 26 },
    ];
    const [b] = fryReport(detail(), readings);
    expect(b).toMatchObject({ batch_code: "BC-1", initial: 40, current: 20, survival: 50 });
    expect(b!.milestones.map((m) => [m.date, m.remaining])).toEqual([
      ["2026-02-01", 40], ["2026-02-10", 34], ["2026-02-20", 30],
      ["2026-03-20", 28], ["2026-03-21", 25], ["2026-03-25", 20], ["2026-03-26", 16],
    ]);
    expect(b!.stages).toEqual([
      expect.objectContaining({ stage: "Stage_1_Infusoria_Liquid", start: "2026-02-08", days: 7, foods: ["Infusoria"], feedings_per_day: 4, weaning: "Fully_Weaned" }),
      expect.objectContaining({ stage: "Stage_2_Live_Micro_Foods", start: "2026-02-15", days: null, foods: ["BBS", "Microworms"] }),
    ]);
    expect(b!.growth.map((g) => [g.date, g.avg_length_mm, g.mm_per_week])).toEqual([["2026-03-01", 6, null], ["2026-03-15", 11, 2.5]]);
    expect(b!.losses).toEqual([
      { date: "2026-02-10", count_lost: 6, cause: "Fungus", ammonia: 0.25, nitrite: 0, nitrate: 5, temperature: 25 },
      { date: "2026-02-20", count_lost: 4, cause: "Ammonia", ammonia: 1, nitrite: 0.5, nitrate: 20, temperature: 26 },
    ]);
  });
});

describe("geneticsReport", () => {
  it("lineage, traits and the deformity rate", () => {
    const r = geneticsReport(detail());
    expect(r.lineage).toEqual(["P0", "F1"]);
    expect(r.parents.map((p) => p.role)).toEqual(["Male", "Female"]);
    expect(r.traits).toEqual({ "Bent spine": 2, "Poor colour": 3 });
    expect(r.byAction).toMatchObject({ Culled_Deformity: 2, Culled_Trait_Selection: 3, Sold_LFS: 5, Sold_Hobbyist: 4 });
    expect(r.deformity).toEqual({ deformed: 2, total: 40, rate: 5 });
  });
});

describe("financialReport", () => {
  it("expenses, cash against store credit, and fry per tank space", () => {
    const entries = [
      { kind: "expense", unit_price: 6, quantity: 2 },
      { kind: "expense", unit_price: 3.5, quantity: 1 },
      { kind: "income", unit_price: 2.5, quantity: 4 },
    ];
    const r = financialReport(detail(), entries, { primary: 60, growout: 40 }, "2026-12-31");
    expect(r).toMatchObject({
      expenses: 15.5, cashRevenue: 10, storeCredit: 10, traded: 0, net: -5.5,
      fryProduced: 40, days: 90, litreDays: 9000, fryPer100LitreDays: 0.44,
    });
  });
});

describe("bapForm", () => {
  it("fills the club form from the project, its first spawn and the saved submission", () => {
    const f = bapForm(detail(), { club_name: "Leeds AS", member_name: "Ian", member_number: "042", points_claimed: 10, fry_count_60d: null }, "2026-04-02");
    expect(f).toMatchObject({
      species: "Bronze Corydoras", breedingType: "Egg_Depositor", generation: "F1", club_name: "Leeds AS",
      member_name: "Ian", member_number: "042", points_claimed: 10, spawn_date: "2026-02-01", hatch_date: "2026-02-05",
      fry_age_days: 56, fry_count: 20, water: { temp_c: 24, ph: 6.8, gh: 4, kh: 2, tds: 110 },
      foods: ["Infusoria", "BBS", "Microworms"], spawning_method: "Parents_Removed", substrate: "Glass",
    });
    expect(bapForm(detail(), { fry_count_60d: 18 }, "2026-04-02").fry_count).toBe(18);
  });
});
