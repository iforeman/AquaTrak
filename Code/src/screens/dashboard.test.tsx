import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Dashboard } from "./Dashboard";
import type { TankSummary } from "../lib/tankSummary";

const data = vi.hoisted(() => ({
  tanks: [] as { id: string; name: string }[],
  summaries: [] as unknown[],
}));

vi.mock("../hooks/useTanks", () => ({
  useTanks: () => ({ data: data.tanks, isLoading: false }),
}));
vi.mock("../hooks/useTankSummaries", () => ({
  useTankSummaries: () => ({ summaries: data.summaries, isLoading: false }),
}));
vi.mock("../hooks/useUnits", () => ({
  useUnits: () => ({ volume: "L", temp: "C", length: "cm", hardness: "dH" }),
}));
vi.mock("../state/ui", () => ({
  useUIStore: (pick: (s: { selectedTankId: string | null }) => unknown) => pick({ selectedTankId: "t1" }),
}));
vi.mock("../lib/defaultTank", () => ({
  getDefaultTankId: async () => "t2",
  setDefaultTankId: async () => {},
}));
vi.mock("@tanstack/react-query", async (orig) => {
  const actual = await orig<typeof import("@tanstack/react-query")>();
  return { ...actual, useQuery: () => ({ data: "t2", isLoading: false }) };
});

function summary(id: string, name: string, over: Partial<TankSummary>): TankSummary {
  return {
    id,
    name,
    litres: 100,
    type: "Community",
    ratio: 0.5,
    temperature: 25,
    ph: 7,
    act: 0,
    check: 0,
    info: 0,
    alerts: [],
    next: null,
    fish: 0,
    species: 0,
    dueNow: 0,
    dueDates: [],
    ...over,
  };
}

function render() {
  data.tanks = [
    { id: "t1", name: "Alpha" },
    { id: "t2", name: "Beta" },
  ];
  data.summaries = [
    summary("t1", "Alpha", {
      fish: 5,
      species: 2,
      check: 1,
      alerts: [{ rag: "warn", text: "Warn thing" }],
    }),
    summary("t2", "Beta", {
      fish: 7,
      species: 3,
      act: 1,
      alerts: [{ rag: "bad", text: "Act thing" }],
    }),
  ];
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Dashboard", () => {
  it("links each tile to its Tank Info page", () => {
    const html = render();
    expect(html).toContain('href="/tank/t1"');
    expect(html).toContain('href="/tank/t2"');
    expect(html.match(/data-tank-tile/g)).toHaveLength(2);
  });

  it("marks the default tank", () => {
    expect(render()).toContain("★ Default");
  });

  it("sums the fish across tanks", () => {
    expect(render()).toMatch(/data-stat="Livestock"[\s\S]*?>12</);
  });

  it("lists act alerts before warn alerts", () => {
    const html = render();
    expect(html.indexOf("Act thing")).toBeGreaterThan(-1);
    expect(html.indexOf("Act thing")).toBeLessThan(html.indexOf("Warn thing"));
  });

  it("shows seven cells under Care this week", () => {
    const html = render();
    expect(html).toContain("Care this week");
    expect(html.match(/data-week-cell/g)).toHaveLength(7);
  });
});
