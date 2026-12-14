import { describe, it, expect } from "vitest";
import tankDashboard from "./TankDashboard.tsx?raw";

function block(marker: string): string {
  const start = tankDashboard.indexOf(marker);
  expect(start, marker).toBeGreaterThan(-1);
  const end = tankDashboard.indexOf("\n      </div>\n", start);
  expect(end, marker).toBeGreaterThan(start);
  return tankDashboard.slice(start, end);
}

function titles(src: string): string[] {
  return [...src.matchAll(/<CardTitle>([^<]+)<\/CardTitle>|<(PeriodAverages|Co2EstimatorView)\b/g)].map(
    (m) => (m[1] ?? m[2])!,
  );
}

describe("TankDashboard blocks (T163)", () => {
  it("Period averages, CO₂ estimator and Water health share one 3-column block", () => {
    const b = block("{/* T163: Period averages");
    expect(b).toContain('className="grid grid-cols-1 gap-3 md:grid-cols-3 items-start"');
    expect(titles(b)).toEqual(["PeriodAverages", "Co2EstimatorView", "Water health"]);
  });

  it("Fish Stock, Tank Info and Equipment share one 3-column block", () => {
    const b = block("{/* T163: Fish Stock");
    expect(b).toContain('className="grid grid-cols-1 gap-3 md:grid-cols-3 items-start"');
    expect(titles(b)).toEqual(["Fish Stock", "Tank Info", "Equipment"]);
  });

  it("Swim Zone Balance, Care Estimate, Cleanup Crew and Pantry share one 4-column block", () => {
    const b = block("{/* T163: Swim Zone Balance");
    expect(b).toContain('className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4 items-start"');
    expect(titles(b)).toEqual(["Swim Zone Balance", "Care Estimate", "Cleanup Crew", "Pantry"]);
  });

  it("keeps every card exactly once", () => {
    for (const t of ["Stock Status", "Tank Layout", "Water fit", "Alerts", "Water health", "Fish Stock",
      "Tank Info", "Equipment", "Swim Zone Balance", "Care Estimate", "Cleanup Crew", "Pantry"]) {
      expect(tankDashboard.split(`<CardTitle>${t}</CardTitle>`).length - 1, t).toBe(1);
    }
    expect(tankDashboard.split("<WaterTrends ").length - 1).toBe(1);
    expect(tankDashboard.split("<PeriodAverages ").length - 1).toBe(1);
    expect(tankDashboard.split("<Co2EstimatorView").length - 1).toBe(1);
  });

  it("the Tank Layout card renders a TankStage", () => {
    const start = tankDashboard.indexOf("<CardTitle>Tank Layout</CardTitle>");
    expect(tankDashboard.slice(start, tankDashboard.indexOf("</Card>", start))).toContain("<TankStage");
  });

  it("orders the page: Tank Layout, Stock Status and Alerts, Water trends, the three blocks, then Water fit", () => {
    const at = (s: string) => tankDashboard.indexOf(s);
    const order = [
      at("<CardTitle>Tank Layout</CardTitle>"),
      at("<CardTitle>Stock Status</CardTitle>"),
      at("<CardTitle>Alerts</CardTitle>"),
      at("<WaterTrends "),
      at("{/* T163: Period averages"),
      at("{/* T163: Fish Stock"),
      at("{/* T163: Swim Zone Balance"),
      at("<CardTitle>Water fit</CardTitle>"),
    ];
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("the page is a stack of blocks, not the old single page-wide grid", () => {
    expect(tankDashboard).toContain("<FluidContainer"); // 37-dense-01: the shared page stack
    expect(tankDashboard).not.toContain("col-span");
  });

  it("the narrow Equipment and Pantry cards let their button wrap", () => {
    expect(tankDashboard.split('className="flex flex-wrap items-center justify-between gap-3"').length - 1).toBe(2);
  });
});
