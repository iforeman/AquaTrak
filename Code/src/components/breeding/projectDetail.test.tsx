// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const m = vi.hoisted(() => ({ get: vi.fn(), status: vi.fn(), corr: vi.fn() }));
vi.mock("../../lib/repos/breeding", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/breeding")>();
  return {
    ...o,
    breedingRepo: { ...o.breedingRepo, getProject: m.get, updateProjectStatus: m.status, getSpawnParameterCorrelation: m.corr },
  };
});
vi.mock("../../hooks/useTanks", () => ({ useTanks: () => ({ data: [{ id: "t1", name: "Breeder 60" }], isLoading: false }) }));

import ProjectDetailView from "./ProjectDetailView";
import { projectTimeline, siblingPairing, nextGeneration, currentStage, type ProjectDetail } from "../../lib/breeding";

const detail = (over: Partial<ProjectDetail["project"]> = {}, parents: unknown[] = []): ProjectDetail =>
  ({
    project: {
      id: "p1", title: "L046 line", species_name: "Hypancistrus zebra", preset_template_id: "bristlenose_hypancistrus",
      breeding_type: "Cave_Spawner", status: "Fry_Rearing", generation_tag: "F1", start_date: "2026-01-01",
      primary_tank_id: "t1", growout_tank_id: null, parents_json: JSON.stringify(parents), target_goals: null, created_at: "", ...over,
    },
    conditioning: [{ id: "k1", project_id: "p1", start_date: "2026-01-03", separation_method: "None", diet_regimen_json: "[]", conditioning_notes: null }],
    spawns: [{
      id: "s1", project_id: "p1", spawn_date: "2026-02-01", triggers_json: '["Cool_Water_Change"]',
      water_params_snapshot_json: '{"temp_c":26}', spawning_substrate: null, estimated_egg_or_fry_count: 20,
      egg_viability_notes: null, intervention_taken: "Left_With_Parents", antifungal_treatment: null,
    }],
    clutches: [{
      id: "c1", spawning_event_id: "s1", batch_code: "L046-A", hatch_date: "2026-02-06", free_swimming_date: "2026-02-16",
      current_estimated_count: 17, mortality_log_json: '[{"date":"2026-02-10","count_lost":3,"suspected_cause":"Fungus"}]', water_change_schedule: null,
    }],
    feeding: [
      { id: "f1", batch_id: "c1", stage: "Stage_2_Live_Micro_Foods", start_date: "2026-02-16", primary_foods_json: '["BBS"]', feedings_per_day: 4, weaning_success_status: "In_Progress", notes: null },
      { id: "f0", batch_id: "c1", stage: "Yolk_Sac_Absorption", start_date: "2026-02-06", primary_foods_json: '["None"]', feedings_per_day: 0, weaning_success_status: "Not_Started", notes: null },
    ],
    culling: [{ id: "d1", batch_id: "c1", log_date: "2026-04-01", action_type: "Sold_LFS", quantity: 5, notes: null }],
  }) as unknown as ProjectDetail;

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const show = () =>
  render(
    <QueryClientProvider client={qc()}>
      <MemoryRouter initialEntries={["/breeding/p1"]}>
        <Routes><Route path="/breeding/:id" element={<ProjectDetailView />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.corr.mockResolvedValue({ readings: [], spawns: [] });
});
afterEach(cleanup);

describe("breeding detail helpers", () => {
  it("the timeline is every dated event, oldest first", () => {
    const t = projectTimeline(detail());
    const dates = t.map((e) => e.date);
    expect(dates).toEqual([...dates].sort());
    expect(t.map((e) => e.kind)).toEqual([
      "start", "conditioning", "spawn", "hatch", "feeding", "mortality", "free_swimming", "feeding", "culling",
    ]);
  });
  it("siblings are parents from the same batch", () => {
    expect(siblingPairing([{ from_batch_code: "A" }, { from_batch_code: "A" }] as never)).toBe(true);
    expect(siblingPairing([{ from_batch_code: "A" }, { from_batch_code: "B" }] as never)).toBe(false);
    expect(siblingPairing([{ from_batch_code: null }, { from_batch_code: null }] as never)).toBe(false);
    expect(siblingPairing([] as never)).toBe(false);
  });
  it("generations step P0 -> F1 -> F2 -> F3 -> Line_Bred", () => {
    expect(["P0", "F1", "F2", "F3", "Line_Bred"].map((g) => nextGeneration(g as never))).toEqual(["F1", "F2", "F3", "Line_Bred", "Line_Bred"]);
  });
  it("the current stage is the latest one started", () => {
    expect(currentStage(detail().feeding)).toBe("Stage_2_Live_Micro_Foods");
    expect(currentStage([])).toBeNull();
  });
});

describe("Project detail view (35-build-01 T240.4)", () => {
  it("shows the timeline, the feeding stepper and the lineage", async () => {
    m.get.mockResolvedValue(detail());
    show();
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/L046 line/);
    const timeline = await screen.findByRole("list", { name: "Timeline" });
    expect(within(timeline).getAllByRole("listitem").length).toBe(9);
    const steps = screen.getByRole("list", { name: "Fry feeding stages" });
    const items = within(steps).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(items.findIndex((li) => li.getAttribute("aria-current") === "step")).toBe(2);
    const lineage = screen.getByLabelText("Lineage");
    expect(lineage.textContent).toMatch(/P0[\s\S]*F1/);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("warns when the parents are siblings", async () => {
    m.get.mockResolvedValue(detail({ generation_tag: "F2" }, [
      { tank_id: "t1", fish_id: "x", role: "Male", genetics_notes: null, from_batch_code: "L046-A" },
      { tank_id: "t1", fish_id: "x", role: "Female", genetics_notes: null, from_batch_code: "L046-A" },
    ]));
    show();
    expect((await screen.findByRole("alert")).textContent).toMatch(/sibling/i);
    expect(screen.getByLabelText("Lineage").textContent).toMatch(/P0[\s\S]*F1[\s\S]*F2/);
  });

  it("changes the project's status", async () => {
    m.get.mockResolvedValue(detail());
    m.status.mockResolvedValue(undefined);
    show();
    const sel = (await screen.findByLabelText(/^Status/)) as HTMLSelectElement;
    expect(sel.value).toBe("Fry_Rearing");
    fireEvent.change(sel, { target: { value: "Completed" } });
    await waitFor(() => expect(m.status).toHaveBeenCalledWith("p1", "Completed"));
  });

  it("an unknown project says so", async () => {
    m.get.mockResolvedValue(undefined);
    show();
    expect(await screen.findByText(/not found/i)).toBeTruthy();
  });
});
