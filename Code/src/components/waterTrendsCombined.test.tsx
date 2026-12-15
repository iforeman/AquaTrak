import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  displayValue,
  periodAverages,
  PeriodAverages,
  TREND_COLORS,
  TREND_LABELS,
  TREND_PARAMS,
} from "./WaterTrends";
import dashboardSrc from "../screens/TankDashboard.tsx?raw";

const rows = [
  { date_iso: "2026-11-03", ph: 7.4, conductivity: 420, ammonia: null },
  { date_iso: "2026-11-01", ph: 7.0, conductivity: 380, ammonia: 0.25 },
  { date_iso: "2026-11-02", ph: 7.2, conductivity: 400, ammonia: 0.25 },
];

describe("displayValue", () => {
  it("shows temperature and hardness in the user's units", () => {
    expect(displayValue("temperature", 25, { temp: "F", hardness: "dH" })).toBe(77);
    expect(displayValue("temperature", 25, { temp: "C", hardness: "dH" })).toBe(25);
    expect(displayValue("ph", 7.1, { temp: "F", hardness: "ppm" })).toBe(7.1);
  });
});

describe("names and colours", () => {
  it("names every measurement and gives each its own colour", () => {
    for (const p of TREND_PARAMS) expect(TREND_LABELS[p]).toBeTruthy();
    expect(new Set(TREND_PARAMS.map((p) => TREND_COLORS[p])).size).toBe(TREND_PARAMS.length);
  });
});

describe("Period averages card", () => {
  it("averages only the readings in the chosen period", () => {
    const now = new Date("2026-11-03T12:00:00Z");
    const all = periodAverages(rows, "all", now);
    expect(all.find((a) => a.p === "ph")?.v).toBe(7.2);
    const week = periodAverages([...rows, { date_iso: "2026-09-01", ph: 9, conductivity: null, ammonia: null }], "week", now);
    expect(week.find((a) => a.p === "ph")?.v).toBe(7.2);
  });

  it("is its own card titled Period averages", () => {
    const client = new QueryClient();
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PeriodAverages tankId="" range="week" />
      </QueryClientProvider>,
    );
    expect(html).toContain("Period averages");
    expect(html).toContain("Last 7 days");
    expect(html).toContain("No values in this period.");
  });

  it("the dashboard shares one period between the chart and the averages", () => {
    expect(dashboardSrc).toContain("<OverviewTrends tankId={tankId} range={trendRange} onRange={setTrendRange} />");
    expect(dashboardSrc).toContain("<PeriodAverages wide tankId={tankId} range={trendRange} />");
  });
});
