// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const m = vi.hoisted(() => ({ projects: vi.fn(), batches: vi.fn(), create: vi.fn(), tanks: vi.fn() }));
vi.mock("../../lib/repos/breeding", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/breeding")>();
  return { ...o, breedingRepo: { ...o.breedingRepo, getProjects: m.projects, getBatches: m.batches, createProject: m.create } };
});
vi.mock("../../lib/aquadex/catalog", async (orig) => ({
  ...(await orig<typeof import("../../lib/aquadex/catalog")>()),
  aquadexIndex: async () => [{ slug: "corydoras-sterbai", category: "fish", origin: "catalogue", commonName: "Corydoras sterbai", scientificName: "Corydoras sterbai", otherNames: [] }],
}));
vi.mock("../../hooks/useTanks", () => ({ useTanks: () => ({ data: m.tanks(), isLoading: false }) }));

import BreedingDashboard from "./BreedingDashboard";
import FryFeedingTimerWidget from "./FryFeedingTimerWidget";
import { useBreedingStore } from "../../state/breeding";
import { survivalRate, formatCountdown } from "../../lib/breeding";
import { MODULES, activeModule } from "../ModuleBar";

const project = (p: Record<string, unknown>) => ({
  id: "p1", title: "L046 pair", species_name: "Hypancistrus zebra", preset_template_id: null, breeding_type: "Cave_Spawner",
  status: "Incubating", generation_tag: "P0", start_date: "2026-01-01", primary_tank_id: "t1", growout_tank_id: null,
  parents_json: "[]", target_goals: null, created_at: "", spawn_count: 1, batch_count: 1, initial_count: 20, current_count: 12, ...p,
});

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const show = () =>
  render(<QueryClientProvider client={qc()}><MemoryRouter><BreedingDashboard /></MemoryRouter></QueryClientProvider>);

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.tanks.mockReturnValue([{ id: "t1", name: "Breeder 60" }]);
  m.projects.mockResolvedValue([
    project({}),
    project({ id: "p2", title: "Blue dream colony", species_name: "Neocaridina davidi", status: "Planning", breeding_type: "Invertebrate_Berried" }),
  ]);
  m.batches.mockResolvedValue([
    { id: "c1", batch_code: "L046-A", project_id: "p1", project_title: "L046 pair", initial_count: 20, current_estimated_count: 12, stage: "Stage_2_Live_Micro_Foods", hatch_date: "2026-02-06", free_swimming_date: null },
  ]);
  act(() => useBreedingStore.setState({ timers: {}, statusFilter: "All", modal: null }));
});
afterEach(cleanup);

describe("breeding helpers", () => {
  it("survival rate is current / initial as a whole percent", () => {
    expect(survivalRate(12, 20)).toBe(60);
    expect(survivalRate(1, 3)).toBe(33);
    expect(survivalRate(5, 0)).toBe(0);
    expect(survivalRate(30, 20)).toBe(100);
  });
  it("a countdown reads in hours and minutes, rounded up", () => {
    expect(formatCountdown(105 * 60_000)).toBe("1h 45m");
    expect(formatCountdown(105 * 60_000 - 500)).toBe("1h 45m");
    expect(formatCountdown(59 * 60_000)).toBe("59m");
    expect(formatCountdown(120 * 60_000)).toBe("2h 0m");
    expect(formatCountdown(0)).toBe("now");
    expect(formatCountdown(-5000)).toBe("now");
  });
});

describe("Breeding dashboard (35-build-01 T240.3)", () => {
  it("has its own sidebar item", () => {
    expect(MODULES.filter((x) => x.to === "/breeding")).toEqual([expect.objectContaining({ label: "Breeding" })]);
    expect(activeModule("/breeding/p1")).toBe("/breeding");
  });

  it("shows projects as cards with a status badge, filtered by status", async () => {
    show();
    expect(screen.getByRole("tab", { name: "Projects" }).getAttribute("aria-selected")).toBe("true");
    const card = (await screen.findByText("L046 pair")).closest("a") as HTMLAnchorElement;
    expect(card.getAttribute("href")).toBe("/breeding/p1");
    within(card).getByText("Incubating");
    screen.getByText("Blue dream colony");
    fireEvent.change(screen.getByLabelText(/^Status/), { target: { value: "Planning" } });
    await waitFor(() => expect(screen.queryByText("L046 pair")).toBeNull());
    screen.getByText("Blue dream colony");
  });

  it("the Active batches tab shows each batch's survival", async () => {
    show();
    fireEvent.click(screen.getByRole("tab", { name: "Active batches" }));
    const row = (await screen.findByText("L046-A")).closest("tr") as HTMLElement;
    const bar = within(row).getByRole("progressbar");
    expect(bar.getAttribute("aria-valuenow")).toBe("60");
    expect(row.textContent).toMatch(/12/);
  });

  it("a new project from a preset fills the breeding type and saves the preset id", async () => {
    m.create.mockResolvedValue(project({ id: "p9" }));
    show();
    await screen.findByText("L046 pair");
    fireEvent.click(screen.getByRole("button", { name: /New project from preset/ }));
    const dialog = await screen.findByRole("dialog");
    const preset = within(dialog).getByLabelText(/^Preset/) as HTMLSelectElement;
    expect(within(preset).getAllByRole("option").length).toBeGreaterThanOrEqual(7);
    fireEvent.change(preset, { target: { value: "corydoras" } });
    expect((within(dialog).getByLabelText(/^Breeding type/) as HTMLSelectElement).value).toBe("Egg_Depositor");
    fireEvent.change(within(dialog).getByLabelText(/^Title/), { target: { value: "Sterbai group" } });
    fireEvent.change(within(dialog).getByLabelText(/^Species/), { target: { value: "Corydoras sterbai" } });
    fireEvent.click(await within(dialog).findByRole("option", { name: /Corydoras sterbai/ })); // 36-breed-01: pick from the Aquadex
    fireEvent.change(within(dialog).getByLabelText(/^Breeding tank/), { target: { value: "t1" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /^(Create|Save)/ }));
    await waitFor(() => expect(m.create).toHaveBeenCalled());
    expect(m.create).toHaveBeenCalledWith(expect.objectContaining({
      title: "Sterbai group", species_name: "Corydoras sterbai", preset_template_id: "corydoras",
      breeding_type: "Egg_Depositor", primary_tank_id: "t1",
    }));
  });

  it("the header widget counts down to the next micro-feeding and reminds about water changes", () => {
    act(() => {
      useBreedingStore.getState().startTimer("c1", "BBS", 120, "Stage_2_Live_Micro_Foods");
      useBreedingStore.setState((s) => ({ timers: { ...s.timers, c1: { ...s.timers.c1!, lastFedAt: Date.now() - 15 * 60_000 } } }));
    });
    render(<FryFeedingTimerWidget />);
    expect(screen.getByText(/Next BBS feeding in 1h 45m/)).toBeTruthy();
    expect(screen.getByText(/water change/i)).toBeTruthy();
    act(() => useBreedingStore.getState().markFed("c1"));
    expect(screen.getByText(/Next BBS feeding in 2h 0m/)).toBeTruthy();
  });

  it("the widget stays quiet with no timers", () => {
    const { container } = render(<FryFeedingTimerWidget />);
    expect(container.textContent ?? "").not.toMatch(/feeding in/);
  });
});
