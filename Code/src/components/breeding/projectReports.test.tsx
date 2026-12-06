// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const m = vi.hoisted(() => ({ get: vi.fn(), money: vi.fn(), readings: vi.fn() }));
vi.mock("../../lib/repos/breeding", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/breeding")>();
  return { ...o, breedingRepo: { ...o.breedingRepo, getProject: m.get, getProjectMoney: m.money } };
});
vi.mock("../../lib/repos/readings", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/readings")>();
  return { ...o, readingsRepo: { ...o.readingsRepo, listByTank: m.readings } };
});
vi.mock("../../hooks/useTanks", () => ({
  useTanks: () => ({ data: [{ id: "t1", name: "Breeder 60", vol_real_litres: 60 }, { id: "t2", name: "Fry 40", vol_real_litres: 40 }], isLoading: false }),
}));

import ProjectReport from "./ProjectReport";
import detailSrc from "./ProjectDetailView.tsx?raw";
import formsSrc from "./LogForms.tsx?raw";
import appSrc from "../../App.tsx?raw";

const detail = {
  project: {
    id: "p1", title: "Bronze cories", species_name: "Bronze Corydoras", species_slug: "bronze-corydoras", preset_template_id: null,
    breeding_type: "Egg_Depositor", status: "Fry_Rearing", generation_tag: "F1", start_date: "2026-01-01", primary_tank_id: "t1",
    growout_tank_id: "t2", parents_json: "[]", target_goals: null, created_at: "", archived_at: null, completed_date: "2026-03-31",
  },
  conditioning: [],
  spawns: [{ id: "s1", project_id: "p1", spawn_date: "2026-02-01", triggers_json: '["Cool_Water_Change"]',
    water_params_snapshot_json: '{"temp_c":24,"ph":6.8,"gh":4,"kh":2,"tds":110}', spawning_substrate: null,
    estimated_egg_or_fry_count: 40, egg_viability_notes: null, intervention_taken: "Parents_Removed", antifungal_treatment: null,
    parent_recovery_days: 12, parent_recovery_notes: null }],
  clutches: [{ id: "c1", spawning_event_id: "s1", batch_code: "BC-1", initial_count: 40, current_estimated_count: 20,
    hatch_date: "2026-02-05", free_swimming_date: "2026-02-08", mortality_log_json: "[]", water_change_schedule: null }],
  feeding: [],
  culling: [{ id: "d1", batch_id: "c1", log_date: "2026-03-20", action_type: "Culled_Deformity", quantity: 2, recipient: null,
    notes: null, trait: "Bent spine", unit_price: null, payment_type: null }],
  growth: [],
};

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const show = (kind: string) =>
  render(
    <QueryClientProvider client={qc()}>
      <MemoryRouter initialEntries={[`/breeding/p1/reports/${kind}`]}>
        <Routes><Route path="/breeding/:id/reports/:kind" element={<ProjectReport />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const figure = async (name: string) => {
  await waitFor(() => expect(document.querySelector(`[data-figure="${name}"]`)).not.toBeNull());
  return document.querySelector(`[data-figure="${name}"]`)!.textContent ?? "";
};

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.get.mockResolvedValue(detail);
  m.money.mockResolvedValue([{ kind: "expense", unit_price: 6, quantity: 2, label: "Mops", date_iso: "2026-01-05" }]);
  m.readings.mockResolvedValue([]);
});
afterEach(cleanup);

describe("project reports (36-breed-01 T245.1)", () => {
  it("Spawning & Trigger Summary", async () => {
    show("spawning");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/Spawning & Trigger Summary/);
    expect(await figure("avg-incubation")).toMatch(/4/);
    expect(await figure("avg-recovery")).toMatch(/12/);
    expect(screen.getAllByText(/Cool water change/i).length).toBeGreaterThan(0);
    screen.getByRole("button", { name: /Print/ });
  });

  it("Fry Survival & Growth", async () => {
    show("survival");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/Fry Survival & Growth/);
    expect(await figure("survival")).toMatch(/50/);
    expect(m.readings).toHaveBeenCalledWith("t2");
  });

  it("Genetic & Culling Log", async () => {
    show("genetics");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/Genetic & Culling Log/);
    expect(await figure("deformity-rate")).toMatch(/5/);
    screen.getByText(/Bent spine/);
  });

  it("Financial & Resource Breakdown", async () => {
    show("finance");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/Financial & Resource Breakdown/);
    expect(await figure("expenses")).toMatch(/12\.00/);
    expect(await figure("cash")).toMatch(/0\.00/);
    expect(await figure("store-credit")).toMatch(/0\.00/);
    expect(await figure("fry-per-100-litre-days")).toMatch(/0\.44/);
  });

  it("an unknown report kind says so", async () => {
    show("horoscope");
    expect(await screen.findByText(/no such report/i)).toBeTruthy();
  });

  it("the project page links every report, the routes exist, and the forms ask for the new fields", () => {
    for (const k of ["spawning", "survival", "genetics", "finance", "bap"]) expect(detailSrc).toContain(`reports/${k}`);
    expect(appSrc).toMatch(/path="\/breeding\/:id\/reports\/:kind"/);
    for (const field of ["parent_recovery_days", "unit_price", "payment_type", "trait", "avg_length_mm", "addProjectExpense"]) {
      expect(formsSrc + detailSrc).toContain(field);
    }
  });
});
