import { describe, it, expect } from "vitest";
import trendsSrc from "./WaterTrends.tsx?raw";
import dashboardSrc from "../screens/TankDashboard.tsx?raw";

describe("21-issues-02 review: looks", () => {
  it("25-issues-06: no more scaled 0-100 lines on one chart (small multiples with real values instead)", () => {
    expect(trendsSrc).not.toContain("<LineChart");
    expect(trendsSrc).toContain("<TrendCard");
  });

  it("Care Estimate stacks its two figures in the narrow 4-column block", () => {
    const care = dashboardSrc.slice(dashboardSrc.indexOf("<CardTitle>Care Estimate</CardTitle>"));
    expect(care.indexOf('className="grid grid-cols-1 gap-3"')).toBeGreaterThan(-1);
    expect(care.indexOf('className="grid grid-cols-1 gap-3"')).toBeLessThan(care.indexOf("</Card>"));
  });
});
