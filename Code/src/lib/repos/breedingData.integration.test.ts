import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb, getDb } from "../db";
import { breedingRepo } from "./breeding";
import { sexingRepo } from "./sexing";
import { budgetRepo } from "./budget";
import { isSuccessfulBreeding } from "../breeding";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

type Row = Record<string, unknown>;
const db = async () => getDb();
const tank = async (id: string) =>
  (await db()).execute(
    `INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding, created_at, updated_at)
     VALUES ($1, $1, 'kit', '[]', 0, 0, '2026-01-01', '2026-01-01')`,
    [id],
  );
const snapshot = { temp_c: 26, ph: 6.8, gh: 4, kh: 2, tds: 120, ammonia: 0, nitrite: 0, nitrate: 10 };

const project = async () => {
  await tank("t1");
  await tank("t2");
  return breedingRepo.createProject({
    title: "Bronze cories", species_name: "Bronze Corydoras", species_slug: "bronze-corydoras", breeding_type: "Egg_Depositor",
    start_date: "2026-01-01", primary_tank_id: "t1", growout_tank_id: "t2", parents: [],
  });
};
const spawnAndClutch = async (projectId: string, count = 30) => {
  const s = await breedingRepo.logSpawningEvent({
    project_id: projectId, spawn_date: "2026-02-01", triggers: ["Cool_Water_Change"], water_params: snapshot,
    estimated_egg_or_fry_count: count, intervention_taken: "Parents_Removed",
    parent_recovery_days: 10, parent_recovery_notes: "Female thin, fed heavily",
  });
  const c = await breedingRepo.createClutch({ spawning_event_id: s.id, batch_code: "BC-1", initial_count: count, current_estimated_count: count });
  return { s, c };
};

describe("project fields (36-breed-01 T241)", () => {
  it("keeps the Aquadex slug and the parent recovery", async () => {
    const p = await project();
    expect(p.species_slug).toBe("bronze-corydoras");
    const { s } = await spawnAndClutch(p.id);
    expect(s).toMatchObject({ parent_recovery_days: 10, parent_recovery_notes: "Female thin, fed heavily" });
    const again = await breedingRepo.updateSpawnRecovery(s.id, { parent_recovery_days: 14, parent_recovery_notes: null });
    expect(again).toMatchObject({ parent_recovery_days: 14, parent_recovery_notes: null });
  });

  it("logs fry growth and returns it with the project", async () => {
    const p = await project();
    const { c } = await spawnAndClutch(p.id);
    await breedingRepo.logGrowth({ batch_id: c.id, log_date: "2026-03-01", avg_length_mm: 8.5, sample_size: 10, count_estimate: 28 });
    const d = (await breedingRepo.getProject(p.id))!;
    expect(d.growth).toEqual([expect.objectContaining({ batch_id: c.id, log_date: "2026-03-01", avg_length_mm: 8.5, sample_size: 10, count_estimate: 28 })]);
  });

  it("a cash sale books an income for the project; store credit and culls book nothing", async () => {
    const p = await project();
    const { c } = await spawnAndClutch(p.id);
    await breedingRepo.logCullingDistribution({ batch_id: c.id, log_date: "2026-04-01", action_type: "Sold_LFS", quantity: 10, unit_price: 1.5, payment_type: "Store_Credit", recipient: "Local shop" });
    await breedingRepo.logCullingDistribution({ batch_id: c.id, log_date: "2026-04-02", action_type: "Sold_Hobbyist", quantity: 4, unit_price: 3, payment_type: "Cash" });
    await breedingRepo.logCullingDistribution({ batch_id: c.id, log_date: "2026-04-03", action_type: "Culled_Deformity", quantity: 2, trait: "Bent spine" });
    const d = (await breedingRepo.getProject(p.id))!;
    expect(d.culling.map((x) => [x.action_type, x.payment_type, x.unit_price, x.trait])).toEqual([
      ["Sold_LFS", "Store_Credit", 1.5, null],
      ["Sold_Hobbyist", "Cash", 3, null],
      ["Culled_Deformity", null, null, "Bent spine"],
    ]);
    const money = await breedingRepo.getProjectMoney(p.id);
    expect(money).toHaveLength(1);
    expect(money[0]).toMatchObject({ kind: "income", unit_price: 3, quantity: 4, date_iso: "2026-04-02", breeding_project_id: p.id });
    await expect(
      breedingRepo.logCullingDistribution({ batch_id: c.id, log_date: "2026-04-04", action_type: "Traded", quantity: 1, payment_type: "IOU" as never }),
    ).rejects.toThrow();
  });

  it("project expenses are budget entries linked to the project", async () => {
    const p = await project();
    await breedingRepo.addProjectExpense(p.id, { label: "Spawning mops", unit_price: 6, quantity: 2, date_iso: "2026-01-05" });
    const money = await breedingRepo.getProjectMoney(p.id);
    expect(money).toEqual([expect.objectContaining({ kind: "expense", label: "Spawning mops", unit_price: 6, quantity: 2, breeding_project_id: p.id })]);
    expect((await budgetRepo.listEntries()).some((e) => e.label === "Spawning mops")).toBe(true);
  });
});

describe("put away and delete (36-breed-01 T241)", () => {
  it("only a successful project can be put away; it then leaves the active list but stays in the full one", async () => {
    const p = await project();
    await expect(breedingRepo.archiveProject(p.id, "2026-05-01")).rejects.toThrow(/successful/i);
    const { c } = await spawnAndClutch(p.id);
    await breedingRepo.updateClutchMetrics(c.id, { hatch_date: "2026-02-05" });
    expect(isSuccessfulBreeding((await breedingRepo.getProject(p.id))!)).toBe(true);
    const done = await breedingRepo.archiveProject(p.id, "2026-05-01");
    expect(done).toMatchObject({ archived_at: "2026-05-01", completed_date: "2026-05-01", status: "Completed" });
    expect(await breedingRepo.getProjects()).toEqual([]);
    const all = await breedingRepo.getProjects({ includeArchived: true });
    expect(all.map((x) => x.id)).toEqual([p.id]);
    expect(all[0]!.successful).toBe(true);
    await breedingRepo.unarchiveProject(p.id);
    expect((await breedingRepo.getProjects()).map((x) => x.id)).toEqual([p.id]);
  });

  it("deleting a project removes its logs but keeps its money entries, unlinked", async () => {
    const p = await project();
    await spawnAndClutch(p.id);
    await breedingRepo.addProjectExpense(p.id, { label: "Tumbler", unit_price: 12, date_iso: "2026-01-02" });
    await breedingRepo.deleteProject(p.id);
    expect(await breedingRepo.getProject(p.id)).toBeUndefined();
    const left = await (await db()).select<Row[]>("SELECT * FROM spawning_events");
    expect(left).toHaveLength(0);
    const entries = await (await db()).select<Row[]>("SELECT label, breeding_project_id FROM budget_entries");
    expect(entries).toEqual([{ label: "Tumbler", breeding_project_id: null }]);
  });

  it("success means fry hatched and alive, or fish sold, traded or kept", () => {
    const base = { project: {}, conditioning: [], spawns: [], clutches: [], feeding: [], culling: [], growth: [] };
    expect(isSuccessfulBreeding(base as never)).toBe(false);
    expect(isSuccessfulBreeding({ ...base, clutches: [{ hatch_date: null, current_estimated_count: 20 }] } as never)).toBe(false);
    expect(isSuccessfulBreeding({ ...base, clutches: [{ hatch_date: "2026-01-01", current_estimated_count: 0 }] } as never)).toBe(false);
    expect(isSuccessfulBreeding({ ...base, clutches: [{ hatch_date: "2026-01-01", current_estimated_count: 3 }] } as never)).toBe(true);
    expect(isSuccessfulBreeding({ ...base, culling: [{ action_type: "Culled_Deformity", quantity: 5 }] } as never)).toBe(false);
    expect(isSuccessfulBreeding({ ...base, culling: [{ action_type: "Retained_For_Colony", quantity: 2 }] } as never)).toBe(true);
  });
});

describe("BAP submission (36-breed-01 T241)", () => {
  it("saves and reads one submission per project, Draft by default", async () => {
    const p = await project();
    expect(await breedingRepo.getBap(p.id)).toBeUndefined();
    const b = await breedingRepo.saveBap(p.id, { club_name: "Leeds AS", member_name: "Ian", member_number: "042", class_category: "Catfish", points_claimed: 10, fry_count_60d: 25 });
    expect(b).toMatchObject({ project_id: p.id, club_name: "Leeds AS", status: "Draft", points_claimed: 10, fry_count_60d: 25 });
    const b2 = await breedingRepo.saveBap(p.id, { status: "Submitted", submitted_date: "2026-05-10", witness_name: "Sam" });
    expect(b2).toMatchObject({ club_name: "Leeds AS", status: "Submitted", submitted_date: "2026-05-10", witness_name: "Sam" });
    await expect(breedingRepo.saveBap(p.id, { status: "Lost" as never })).rejects.toThrow();
  });
});

describe("sexing notes and per-sex photos (36-breed-01 T241)", () => {
  it("keeps male and female features per species and splits its photos by sex", async () => {
    expect(await sexingRepo.get("bronze-corydoras")).toBeUndefined();
    await sexingRepo.save("bronze-corydoras", { male_traits: "Slimmer, pointed ventral fins", female_traits: "Rounder, fan-shaped ventral fins", notes: "View from above" });
    expect(await sexingRepo.get("bronze-corydoras")).toMatchObject({ male_traits: "Slimmer, pointed ventral fins", female_traits: "Rounder, fan-shaped ventral fins", notes: "View from above" });
    await sexingRepo.save("bronze-corydoras", { male_traits: "Slimmer" });
    expect((await sexingRepo.get("bronze-corydoras"))?.male_traits).toBe("Slimmer");
    expect((await sexingRepo.get("bronze-corydoras"))?.female_traits).toBe("Rounder, fan-shaped ventral fins");

    const d = await db();
    for (const [path, sex] of [["images/a.webp", "male"], ["images/b.webp", "female"], ["images/c.webp", null], ["images/d.webp", "male"]] as const) {
      await d.execute("INSERT INTO specimen_photos (slug, photo_path, caption, created_at, sex) VALUES ('bronze-corydoras', $1, NULL, '2026-01-01', $2)", [path, sex]);
    }
    await expect(d.execute("INSERT INTO specimen_photos (slug, photo_path, created_at, sex) VALUES ('x', 'p', '2026', 'both')")).rejects.toThrow();
    const photos = await sexingRepo.photos("bronze-corydoras");
    expect(photos.male.map((p) => p.photo_path)).toEqual(["images/a.webp", "images/d.webp"]);
    expect(photos.female.map((p) => p.photo_path)).toEqual(["images/b.webp"]);
  });
});
