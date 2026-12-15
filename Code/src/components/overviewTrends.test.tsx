import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { OVERVIEW_PARAMS, normalise } from "./OverviewTrends";
import { PeriodAverages } from "./WaterTrends";

describe("normalise", () => {
  it("scales each series to 0..100 and keeps the raw value", () => {
    const rows = [
      { date_iso: "2026-11-01", temperature: 24 },
      { date_iso: "2026-11-02", temperature: 26 },
      { date_iso: "2026-11-03", temperature: 28 },
    ];
    const out = normalise(rows, ["temperature"]);
    expect(out.map((r) => r.temperature)).toEqual([0, 50, 100]);
    expect(out.map((r) => r.temperatureRaw)).toEqual([24, 26, 28]);
    expect(out[0]!.date).toBe("2026-11-01");
  });

  it("puts a flat series at 50 and keeps null", () => {
    const rows = [
      { date_iso: "2026-11-01", ph: 7, kh: null },
      { date_iso: "2026-11-02", ph: 7, kh: 4 },
    ];
    const out = normalise(rows, ["ph", "kh"]);
    expect(out.map((r) => r.ph)).toEqual([50, 50]);
    expect(out[0]!.kh).toBeNull();
    expect(out[1]!.kh).toBe(50);
  });
});

describe("OVERVIEW_PARAMS", () => {
  it("covers the nitrogen cycle and hardness", () => {
    for (const p of ["ammonia", "nitrite", "kh", "gh"]) expect(OVERVIEW_PARAMS).toContain(p);
  });
});

describe("PeriodAverages wide", () => {
  it("renders the cell grid", () => {
    const client = new QueryClient();
    client.setQueryData(["reading-series", "t1", "0000-01-01"], [
      { date_iso: "2026-11-01", ph: 7.0, ammonia: 0.25 },
      { date_iso: "2026-11-02", ph: 7.4, ammonia: 0.25 },
    ]);
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PeriodAverages tankId="t1" range="all" wide />
      </QueryClientProvider>,
    );
    expect(html).toContain("Period averages");
    expect(html).toContain("lg:grid-cols-7");
    expect(html).toContain("neu-inset");
    expect(html).toContain("All time");
  });
});
