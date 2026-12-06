// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const m = vi.hoisted(() => ({ projects: vi.fn(), batches: vi.fn(), get: vi.fn(), del: vi.fn(), archive: vi.fn(), unarchive: vi.fn(), confirm: vi.fn() }));
vi.mock("../../lib/repos/breeding", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/breeding")>();
  return {
    ...o,
    breedingRepo: { ...o.breedingRepo, getProjects: m.projects, getBatches: m.batches, getProject: m.get, deleteProject: m.del, archiveProject: m.archive, unarchiveProject: m.unarchive },
  };
});
vi.mock("../../hooks/useTanks", () => ({ useTanks: () => ({ data: [{ id: "t1", name: "Breeder 60" }, { id: "t2", name: "Fry 40" }], isLoading: false }) }));
vi.mock("../../hooks/useTankSummary", () => ({ useTankSummary: () => null }));
vi.mock("../../lib/confirm", async (orig) => ({ ...(await orig<typeof import("../../lib/confirm")>()), askConfirm: m.confirm }));

import { showsTankRail, showsStatusBar, breedingProjectId } from "../Shell";
import shellSrc from "../Shell.tsx?raw";
import BreedingTankRail, { BreedingStatusBar } from "./BreedingTankRail";
import BreedingDashboard from "./BreedingDashboard";
import { useBreedingStore } from "../../state/breeding";

const summary = (p: Record<string, unknown>) => ({
  id: "p1", title: "Bronze cories", species_name: "Bronze Corydoras", species_slug: "bronze-corydoras", preset_template_id: null,
  breeding_type: "Egg_Depositor", status: "Fry_Rearing", generation_tag: "P0", start_date: "2026-01-01", primary_tank_id: "t1",
  growout_tank_id: "t2", parents_json: "[]", target_goals: null, created_at: "", archived_at: null, completed_date: null,
  spawn_count: 1, batch_count: 1, initial_count: 40, current_count: 20, successful: true, ...p,
});
const detail = (p: Record<string, unknown> = {}) => ({ project: summary(p), conditioning: [], spawns: [], clutches: [], feeding: [], culling: [], growth: [] });

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (el: ReactNode) => render(<QueryClientProvider client={qc()}><MemoryRouter>{el}</MemoryRouter></QueryClientProvider>);

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.batches.mockResolvedValue([]);
  act(() => useBreedingStore.setState({ timers: {}, statusFilter: "All", modal: null }));
});
afterEach(cleanup);

describe("panel and status bar on Breeding (36-breed-01 T244)", () => {
  it("are blank on the dashboard (where projects are created) and follow the project on its pages", () => {
    expect(showsTankRail("/breeding")).toBe(false);
    expect(showsStatusBar("/breeding")).toBe(false);
    expect(showsStatusBar("/")).toBe(true);
    expect(showsStatusBar("/tank/t1")).toBe(true);
    expect(breedingProjectId("/breeding")).toBeNull();
    expect(breedingProjectId("/breeding/p1")).toBe("p1");
    expect(breedingProjectId("/breeding/p1/reports/bap")).toBe("p1");
    expect(breedingProjectId("/tank/t1")).toBeNull();
    expect(shellSrc).toMatch(/<BreedingTankRail\b/);
    expect(shellSrc).toMatch(/<BreedingStatusBar\b/);
    expect(shellSrc).toMatch(/showsStatusBar\(location\.pathname\)/);
  });

  it("a project's panel shows its breeding and grow-out tanks", async () => {
    m.get.mockResolvedValue(detail());
    wrap(<BreedingTankRail projectId="p1" />);
    const rail = await screen.findByRole("complementary", { name: "Breeding tanks" });
    await waitFor(() => expect(within(rail).getAllByRole("region")).toHaveLength(2));
    const [a, b] = within(rail).getAllByRole("region");
    expect(a!.getAttribute("aria-label")).toMatch(/Breeding tank: Breeder 60/);
    expect(b!.getAttribute("aria-label")).toMatch(/Grow-out tank: Fry 40/);
  });

  it("without a grow-out tank the panel says so", async () => {
    m.get.mockResolvedValue(detail({ growout_tank_id: null }));
    wrap(<BreedingTankRail projectId="p1" />);
    const rail = await screen.findByRole("complementary", { name: "Breeding tanks" });
    await waitFor(() => expect(within(rail).getAllByRole("region")).toHaveLength(1));
    expect(rail.textContent).toMatch(/No grow-out tank/);
  });

  it("the project's status bar names both tanks", async () => {
    m.get.mockResolvedValue(detail());
    wrap(<BreedingStatusBar projectId="p1" />);
    expect((await screen.findByRole("status")).textContent).toMatch(/Breeding: Breeder 60 · Grow-out: Fry 40/);
  });
});

describe("delete and put away on the projects page (36-breed-01 T244)", () => {
  it("Delete asks first, then deletes", async () => {
    m.projects.mockResolvedValue([summary({})]);
    m.confirm.mockResolvedValue(true);
    m.del.mockResolvedValue(undefined);
    wrap(<BreedingDashboard />);
    fireEvent.click(await screen.findByRole("button", { name: "Delete Bronze cories" }));
    await waitFor(() => expect(m.del).toHaveBeenCalledWith("p1"));
    expect(m.confirm).toHaveBeenCalledWith(expect.stringMatching(/Delete .*Bronze cories.*cannot be undone/));
  });

  it("a cancelled question deletes nothing", async () => {
    m.projects.mockResolvedValue([summary({})]);
    m.confirm.mockResolvedValue(false);
    wrap(<BreedingDashboard />);
    fireEvent.click(await screen.findByRole("button", { name: "Delete Bronze cories" }));
    await waitFor(() => expect(m.confirm).toHaveBeenCalled());
    expect(m.del).not.toHaveBeenCalled();
  });

  it("Put away only for a successful project; put-away projects have their own tab", async () => {
    m.projects.mockResolvedValue([
      summary({}),
      summary({ id: "p2", title: "Failed bettas", successful: false }),
      summary({ id: "p3", title: "Old pleco line", archived_at: "2026-01-01", successful: true }),
    ]);
    m.archive.mockResolvedValue(summary({ archived_at: "2026-05-01" }));
    wrap(<BreedingDashboard />);
    await screen.findByText("Bronze cories");
    expect(screen.queryByText("Old pleco line")).toBeNull();
    expect(screen.queryByRole("button", { name: "Put away Failed bettas" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Put away Bronze cories" }));
    await waitFor(() => expect(m.archive).toHaveBeenCalledWith("p1", expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)));
    fireEvent.click(screen.getByRole("tab", { name: "Put away" }));
    await screen.findByText("Old pleco line");
    expect(m.projects).toHaveBeenCalledWith({ includeArchived: true });
  });
});
