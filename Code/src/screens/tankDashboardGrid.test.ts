import { describe, it, expect } from "vitest";
import tankDashboard from "./TankDashboard.tsx?raw";

const ORDER = [
  "<TankCards",
  "<AlertSummary",
  "<CardTitle>Tank Layout</CardTitle>",
  "<OverviewTrends",
  "<AdhocTests",
  "<WaterParamsCard",
  "<CardTitle>Water health</CardTitle>",
  "<Co2EstimatorView",
  "<StockingCard",
  "<CardTitle>Fish Stock</CardTitle>",
  "<CardTitle>Cleanup Crew</CardTitle>",
  "<TempWeekCard",
  "<CardTitle>Tank Info</CardTitle>",
  "<CardTitle>Swim Zone Balance</CardTitle>",
  "<CardTitle>Stock Status</CardTitle>",
  "<CardTitle>Care Estimate</CardTitle>",
  "<PeriodAverages wide",
];

describe("TankDashboard Overview grid (44-dash-01)", () => {
  it("orders the page from the tank cards down to the period averages", () => {
    const at = ORDER.map((s) => tankDashboard.indexOf(s));
    expect(at.every((i) => i > -1)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("shows each piece once", () => {
    for (const s of ORDER) {
      expect(tankDashboard.split(s).length - 1, s).toBeGreaterThanOrEqual(1);
    }
    for (const s of ["<TankCards", "<AlertSummary", "<OverviewTrends", "<AdhocTests", "<WaterParamsCard",
      "<Co2EstimatorView", "<StockingCard", "<TempWeekCard", "<PeriodAverages",
      "<CardTitle>Tank Layout</CardTitle>", "<CardTitle>Water health</CardTitle>", "<CardTitle>Fish Stock</CardTitle>",
      "<CardTitle>Tank Info</CardTitle>", "<CardTitle>Stock Status</CardTitle>"]) {
      expect(tankDashboard.split(s).length - 1, s).toBe(1);
    }
  });

  it("no longer has the Water fit, Pantry, Equipment or Alerts cards", () => {
    for (const t of ["Water fit", "Pantry", "Equipment", "Alerts"]) {
      expect(tankDashboard).not.toContain(`<CardTitle>${t}</CardTitle>`);
    }
    expect(tankDashboard).not.toContain("<WaterTrends ");
    expect(tankDashboard).not.toContain("WaterFitChart");
  });

  it("the lower grid is six columns wide", () => {
    expect(tankDashboard).toContain('className="grid grid-cols-1 gap-3 md:grid-cols-6 items-stretch"');
    expect(tankDashboard).toContain("md:col-span-4");
    expect(tankDashboard).toContain("md:col-span-3");
    expect(tankDashboard).toContain("md:col-span-6");
  });

  it("the Tank Layout card renders a TankStage", () => {
    const start = tankDashboard.indexOf("<CardTitle>Tank Layout</CardTitle>");
    expect(tankDashboard.slice(start, tankDashboard.indexOf("</Card>", start))).toContain("<TankStage");
  });

  it("cards that wait for data keep their place with a Computing card", () => {
    expect(tankDashboard).toContain('computingCard("Cleanup Crew")');
    expect(tankDashboard).toContain('computingCard("Swim Zone Balance")');
    expect(tankDashboard).toContain('computingCard("Care Estimate")');
  });
});
