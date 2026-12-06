import { describe, it, expect } from "vitest";
import {
  trendText,
  TREND_PARAMS,
  TREND_COLORS,
  trendParams,
} from "./WaterTrends";

describe("trendText", () => {
  it("maps rising to 'Rising'", () => {
    expect(trendText("rising")).toBe("Rising");
  });

  it("maps falling to 'Falling'", () => {
    expect(trendText("falling")).toBe("Falling");
  });

  it("maps steady to 'Steady'", () => {
    expect(trendText("steady")).toBe("Steady");
  });

  it("maps null to ''", () => {
    expect(trendText(null)).toBe("");
  });
});

describe("TREND_COLORS", () => {
  it("has a value for every TREND_PARAMS entry", () => {
    for (const p of TREND_PARAMS) {
      expect(typeof TREND_COLORS[p]).toBe("string");
      expect(TREND_COLORS[p]!.length).toBeGreaterThan(0);
    }
  });

  it("gives every parameter a distinct colour", () => {
    const values = TREND_PARAMS.map((p) => TREND_COLORS[p]);
    expect(new Set(values)).toHaveLength(values.length);
  });
});

describe("trendParams", () => {
  it("returns the params that have a value, in TREND_PARAMS order", () => {
    const rows = [
      { date_iso: "2026-01-01", ph: 7.2, nitrate: 12 },
      { date_iso: "2026-01-05", ph: null, nitrate: null },
    ];
    expect(trendParams(rows)).toEqual(["ph", "nitrate"]);
  });
});
