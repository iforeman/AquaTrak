import { describe, it, expect } from "vitest";
import source from "./WaterTest.tsx?raw";
import table from "../components/water/WaterTestTable.tsx?raw";
import { hardnessInputToDh, stripHardnessDisplay } from "./WaterTest";

describe("WaterTest hardness units", () => {
  it("stores typed GH/KH as the canonical dH (180 ppm -> 180/17.848 dH)", () => {
    expect(Number(hardnessInputToDh("180", "ppm"))).toBeCloseTo(180 / 17.848, 2);
    expect(hardnessInputToDh("8", "dH")).toBe("8");
    expect(hardnessInputToDh("", "ppm")).toBe("");
    expect(hardnessInputToDh("abc", "ppm")).toBe("abc");
  });
  it("shows test-strip scans in the user's unit", () => {
    expect(Number(stripHardnessDisplay(10, "ppm"))).toBeCloseTo(178.48, 2);
    expect(stripHardnessDisplay(10, "dH")).toBe("10");
  });
  it("carries the conductivity and CO₂ inputs", () => {
    expect(source).toContain("<WaterTestTable");
    expect(table).toContain("id={r.name}");
    expect(table).toContain("l.conductivity.label");
    expect(table).toContain("ppm('co2', 'CO₂'");
  });
});
