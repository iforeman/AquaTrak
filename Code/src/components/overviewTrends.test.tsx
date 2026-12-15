import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { OVERVIEW_PARAMS, normalise } from "./OverviewTrends";
import { PeriodAverages } from "./WaterTrends";

describe("normalise", () => {
  it("scales each value on its fixed range and clamps", () => {
    const rows = [18, 25, 32, 40].map((temperature, i) => ({ date_iso: `2026-11-0${i + 1}`, temperature }));
    const out = normalise(rows, ["temperature"]);
    expect(out.map((r) => r.temperature)).toEqual([0, 50, 100, 100]);
    expect(out.map((r) => r.temperatureRaw)).toEqual([18, 25, 32, 40]);
    expect(out[0]!.date).toBe("2026-11-01");
  });

  it("scales nitrate and keeps null", () => {
    const rows = [
      { date_iso: "2026-11-01", nitrate: 40, kh: null },
      { date_iso: "2026-11-02", nitrate: null, kh: 7.5 },
    ];
    const out = normalise(rows, ["nitrate", "kh"]);
    expect(out[0]!.nitrate).toBe(50);
    expect(out[1]!.nitrate).toBeNull();
    expect(out[0]!.kh).toBeNull();
    expect(out[1]!.kh).toBe(50);
  });

  it("source has no reverse call", () => {
    const src = readFileSync(new URL("./OverviewTrends.tsx", import.meta.url), "utf8");
    expect(src).not.toContain(".reverse()");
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
