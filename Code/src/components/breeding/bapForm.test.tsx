// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor, within, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const m = vi.hoisted(() => ({ get: vi.fn(), money: vi.fn(), bap: vi.fn(), saveBap: vi.fn(), projects: vi.fn(), batches: vi.fn(), setting: vi.fn(), setSetting: vi.fn() }));
vi.mock("../../lib/repos/breeding", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/breeding")>();
  return { ...o, breedingRepo: { ...o.breedingRepo, getProject: m.get, getProjectMoney: m.money, getBap: m.bap, saveBap: m.saveBap, getProjects: m.projects, getBatches: m.batches } };
});
vi.mock("../../lib/repos/settings", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/settings")>();
  return { ...o, settingsRepo: { ...o.settingsRepo, get: m.setting, set: m.setSetting } };
});
vi.mock("../../hooks/useTanks", () => ({ useTanks: () => ({ data: [{ id: "t1", name: "Breeder 60" }], isLoading: false }) }));

import ProjectReport from "./ProjectReport";
import BreedingDashboard from "./BreedingDashboard";
import { useBreedingStore } from "../../state/breeding";

const project = {
  id: "p1", title: "Bronze cories", species_name: "Bronze Corydoras", species_slug: "bronze-corydoras", preset_template_id: null,
  breeding_type: "Egg_Depositor", status: "Fry_Rearing", generation_tag: "F1", start_date: "2026-01-01", primary_tank_id: "t1",
  growout_tank_id: null, parents_json: "[]", target_goals: null, created_at: "", archived_at: null, completed_date: null,
};
const detail = {
  project, conditioning: [], feeding: [], culling: [], growth: [],
  spawns: [{ id: "s1", project_id: "p1", spawn_date: "2026-02-01", triggers_json: "[]", water_params_snapshot_json: '{"temp_c":24,"ph":6.8}',
    spawning_substrate: "Glass", estimated_egg_or_fry_count: 40, egg_viability_notes: null, intervention_taken: "Parents_Removed",
    antifungal_treatment: null, parent_recovery_days: null, parent_recovery_notes: null }],
  clutches: [{ id: "c1", spawning_event_id: "s1", batch_code: "BC-1", initial_count: 40, current_estimated_count: 22,
    hatch_date: "2026-02-05", free_swimming_date: null, mortality_log_json: "[]", water_change_schedule: null }],
};

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.get.mockResolvedValue(detail);
  m.money.mockResolvedValue([]);
  m.batches.mockResolvedValue([]);
  m.setting.mockImplementation(async (key: string, dflt?: string) =>
    ({ "bap:club": "Leeds AS", "bap:member_name": "Ian", "bap:member_number": "042" } as Record<string, string>)[key] ?? dflt ?? "");
  m.setSetting.mockResolvedValue(undefined);
  m.saveBap.mockResolvedValue({ project_id: "p1", status: "Draft" });
  act(() => useBreedingStore.setState({ timers: {}, statusFilter: "All", modal: null }));
});
afterEach(cleanup);

const value = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value;

describe("BAP submission form (36-breed-01 T245.2)", () => {
  it("is filled from the project and the club details remembered in settings, and saves", async () => {
    m.bap.mockResolvedValue(undefined);
    render(
      <QueryClientProvider client={qc()}>
        <MemoryRouter initialEntries={["/breeding/p1/reports/bap"]}>
          <Routes><Route path="/breeding/:id/reports/:kind" element={<ProjectReport />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/Breeders Award Program/);
    await waitFor(() => expect(value(/^Club/)).toBe("Leeds AS"));
    expect(value(/^Member name/)).toBe("Ian");
    expect(value(/^Member number/)).toBe("042");
    const form = screen.getByRole("form", { name: /BAP/ });
    expect(form.textContent).toMatch(/Bronze Corydoras/);
    expect(form.textContent).toMatch(/Egg depositor/i);
    expect(form.textContent).toMatch(/Parents removed/i);
    expect(value(/^Spawn date/)).toBe("2026-02-01");
    expect(value(/^Fry count/)).toBe("22");
    for (const l of [/^Class/, /^Points claimed/, /^Witness$/, /^Witness date/, /^Submitted/, /^Status/]) screen.getByLabelText(l);
    fireEvent.change(screen.getByLabelText(/^Points claimed/), { target: { value: "15" } });
    fireEvent.change(screen.getByLabelText(/^Witness$/), { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save/ }));
    await waitFor(() => expect(m.saveBap).toHaveBeenCalledWith("p1", expect.objectContaining({
      club_name: "Leeds AS", member_name: "Ian", member_number: "042", points_claimed: 15, witness_name: "Sam", fry_count_60d: 22,
    })));
    expect(m.setSetting).toHaveBeenCalledWith("bap:club", "Leeds AS");
    screen.getByRole("button", { name: /Print/ });
  });
});

describe("Breeding reports tab (36-breed-01 T245.2)", () => {
  it("lists every project, put-away ones too, with links to each report", async () => {
    m.projects.mockResolvedValue([
      { ...project, spawn_count: 1, batch_count: 1, initial_count: 40, current_count: 22, successful: true },
      { ...project, id: "p3", title: "Old pleco line", archived_at: "2026-01-01", spawn_count: 2, batch_count: 2, initial_count: 30, current_count: 25, successful: true },
    ]);
    render(<QueryClientProvider client={qc()}><MemoryRouter><BreedingDashboard /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("tab", { name: "Reports" }));
    const row = (await screen.findByText("Old pleco line")).closest("tr") as HTMLElement;
    const hrefs = within(row).getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual([
      "/breeding/p3/reports/spawning", "/breeding/p3/reports/survival", "/breeding/p3/reports/genetics",
      "/breeding/p3/reports/finance", "/breeding/p3/reports/bap",
    ]);
    expect(row.textContent).toMatch(/Put away/);
    screen.getByText("Bronze cories");
  });
});
