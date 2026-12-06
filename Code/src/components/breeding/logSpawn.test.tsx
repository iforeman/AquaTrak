// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const m = vi.hoisted(() => ({ readings: vi.fn(), log: vi.fn() }));
vi.mock("../../lib/repos/readings", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/readings")>();
  return { ...o, readingsRepo: { ...o.readingsRepo, listByTank: m.readings } };
});
vi.mock("../../lib/repos/breeding", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/breeding")>();
  return { ...o, breedingRepo: { ...o.breedingRepo, logSpawningEvent: m.log } };
});

import LogSpawnModal from "./LogSpawnModal";
import { spawnChartData } from "../../lib/breeding";
import chartSrc from "./SpawnParameterChart.tsx?raw";
import detailSrc from "./ProjectDetailView.tsx?raw";

const reading = (date_iso: string, temperature: number, ph: number, extra: Record<string, number | null> = {}) => ({
  id: 1, tank_id: "t1", date_iso, created_at: date_iso, ammonia: 0, nitrite: 0, nitrate: 10, ph, temperature,
  fish_count: 0, fish_deaths: 0, algae_level: 0, gh: null, kh: null, tds: null, phosphate: null, chlorine: null, ...extra,
});

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const value = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value;

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
});
afterEach(cleanup);

describe("Log spawn (35-build-01 T240.5)", () => {
  it("pre-fills the latest water test, toggles triggers and saves the spawn", async () => {
    m.readings.mockResolvedValue([
      reading("2026-01-20T09:00:00.000Z", 28, 7.0, { gh: 6, kh: 3, tds: 180 }),
      reading("2026-01-31T09:00:00.000Z", 24.5, 6.6, { gh: 4, kh: 2, tds: 90 }),
      reading("2026-01-10T09:00:00.000Z", 29, 7.2, { gh: 8, kh: 4, tds: 200 }),
    ]);
    m.log.mockResolvedValue({ id: "s9" });
    const onOpenChange = vi.fn();
    render(
      <QueryClientProvider client={qc()}>
        <LogSpawnModal projectId="p1" tankId="t1" open onOpenChange={onOpenChange} />
      </QueryClientProvider>,
    );
    await screen.findByRole("dialog");
    expect(m.readings).toHaveBeenCalledWith("t1");
    await waitFor(() => expect(value(/^Temp/)).toBe("24.5"));
    expect(value(/^pH/)).toBe("6.6");
    expect(value(/^GH/)).toBe("4");
    expect(value(/^KH/)).toBe("2");
    expect(value(/^TDS/)).toBe("90");

    const cool = screen.getByRole("button", { name: /Cool water change/i });
    expect(cool.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(cool);
    expect(cool.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Cave added/i }));
    fireEvent.change(screen.getByLabelText(/^Spawn date/), { target: { value: "2026-02-01" } });
    fireEvent.change(screen.getByLabelText(/egg or fry count/i), { target: { value: "25" } });
    fireEvent.change(screen.getByLabelText(/^Intervention/), { target: { value: "Pulled_Eggs_To_Tumbler" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save/ }));
    await waitFor(() => expect(m.log).toHaveBeenCalled());
    expect(m.log).toHaveBeenCalledWith(expect.objectContaining({
      project_id: "p1", spawn_date: "2026-02-01", estimated_egg_or_fry_count: 25, intervention_taken: "Pulled_Eggs_To_Tumbler",
      triggers: ["Cool_Water_Change", "Cave_Added"],
      water_params: expect.objectContaining({ temp_c: 24.5, ph: 6.6, gh: 4, kh: 2, tds: 90, nitrate: 10 }),
    }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("a tank with no water tests leaves the fields blank", async () => {
    m.readings.mockResolvedValue([]);
    render(
      <QueryClientProvider client={qc()}>
        <LogSpawnModal projectId="p1" tankId="t1" open onOpenChange={() => {}} />
      </QueryClientProvider>,
    );
    await screen.findByRole("dialog");
    await waitFor(() => expect(m.readings).toHaveBeenCalled());
    expect(value(/^Temp/)).toBe("");
  });
});

describe("Spawn parameter chart (35-build-01 T240.5)", () => {
  it("merges the readings and the spawn days into one dated series", () => {
    expect(
      spawnChartData(
        [
          { date_iso: "2026-01-31T09:00:00.000Z", temperature: 24.5, ph: 6.6, tds: 90 },
          { date_iso: "2026-01-20T09:00:00.000Z", temperature: 28, ph: 7, tds: null },
        ],
        [{ id: "s1", spawn_date: "2026-02-01" }, { id: "s0", spawn_date: "2026-01-20" }],
      ),
    ).toEqual([
      { date: "2026-01-20", temperature: 28, ph: 7, tds: null, spawn: true },
      { date: "2026-01-31", temperature: 24.5, ph: 6.6, tds: 90, spawn: false },
      { date: "2026-02-01", temperature: null, ph: null, tds: null, spawn: true },
    ]);
  });

  it("draws temperature, TDS and pH with a marker on each spawn date, inside the project page", () => {
    expect(chartSrc).toMatch(/ComposedChart/);
    expect(chartSrc).toMatch(/ReferenceLine/);
    expect(chartSrc).toMatch(/ReferenceDot/);
    for (const key of ["temperature", "tds", "ph"]) expect(chartSrc).toMatch(new RegExp(`dataKey=["']${key}["']`));
    expect(detailSrc).toMatch(/<SpawnParameterChart\b/);
    expect(detailSrc).toMatch(/<LogSpawnModal\b/);
  });
});
