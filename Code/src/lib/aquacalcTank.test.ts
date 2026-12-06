import { describe, it, expect } from "vitest";
import type { AquaCalcApplyPayload, CalcResults } from "../vendor/aquacalc-pro";
import { calculateVolume, type Dimensions, type Shape } from "../vendor/aquacalc-pro/engine";
import {
  DISPLACEMENT_KEYS,
  boxCm,
  dimsFromCm,
  dimsToCm,
  parseStoredDims,
  tankFields,
} from "./aquacalcTank";

const RESULTS: CalcResults = {
  volumeL: 123,
  realL: 100,
  usefulL: 95,
  netWaterL: 90,
  volumeGal: 10,
  weightEmptyKg: 50,
  weightEmptyLbs: 110,
  weightFullKg: 130,
  weightFullLbs: 286,
  glassThicknessMm: 6,
  glassThicknessIn: 0.25,
  substrateKg: 5,
  substrateLbs: 11,
  heaterWatts: 100,
  heaterRecommendation: "100 W",
  flowLph: 300,
  flowGph: 79,
  filterMediaKg: 2,
  filterMediaLbs: 4.4,
  lumens: 1000,
  airPumpLph: 2,
  alerts: [],
};

describe("DISPLACEMENT_KEYS", () => {
  it("name the three litres-only displacement fields", () => {
    expect(DISPLACEMENT_KEYS).toEqual([
      "hardware_displacement",
      "decor_displacement",
      "livestock_displacement",
    ]);
  });
});

describe("dimsToCm / dimsFromCm", () => {
  it("converts inches to cm (round-tripped)", () => {
    const cm = dimsToCm({ length: 10 }, "inch");
    expect(cm).toEqual({ length: 25.4 });
    expect(dimsFromCm(cm, "inch")).toEqual({ length: "10" });
  });

  it("never converts the displacement keys", () => {
    const dims = {
      length: 10,
      hardware_displacement: 3,
      decor_displacement: 1.5,
      livestock_displacement: 0.5,
    };
    const cm = dimsToCm(dims, "inch");
    expect(cm).toEqual({
      length: 25.4,
      hardware_displacement: 3,
      decor_displacement: 1.5,
      livestock_displacement: 0.5,
    });
    expect(dimsFromCm(cm, "inch")).toEqual({
      length: "10",
      hardware_displacement: "3",
      decor_displacement: "1.5",
      livestock_displacement: "0.5",
    });
  });

  it("leaves cm values untouched when lenUnit is cm", () => {
    expect(dimsToCm({ length: 10 }, "cm")).toEqual({ length: 10 });
  });
});

describe("boxCm", () => {
  it("a Cylinder { radius: 20, height: 50 } is 40 x 40 x 50", () => {
    expect(boxCm("Cylinder", { radius: 20, height: 50 })).toEqual({
      width_cm: 40,
      depth_cm: 40,
      height_cm: 50,
    });
  });

  it("a Cube { side: 30 } is 30 x 30 x 30", () => {
    expect(boxCm("Cube", { side: 30 })).toEqual({
      width_cm: 30,
      depth_cm: 30,
      height_cm: 30,
    });
  });

  it.each<[Shape, Dimensions, number, number]>([
    ["Rectangle", { length: 60, width: 30, height: 40 }, 60, 30],
    ["Hexagon", { side: 30, height: 40 }, 60, 52],
    ["Octagon", { side: 20, height: 40 }, 48.3, 48.3],
    ["Flat-Back-Cylinder", { radius: 30, straight_depth: 10, height: 40 }, 60, 40],
    ["Corner-Cylinder", { radius: 50, height: 40 }, 50, 50],
    ["Corner-Pentagon", { l_side: 70, s_side: 30, height: 40 }, 70, 70],
    ["L-Shaped", { length: 120, width: 40, length2: 50, width2: 90, height: 50 }, 120, 90],
    ["Bow-Front", { length: 90, e_width: 35, c_width: 45, height: 50 }, 90, 45],
  ])("a %s box is %d x %d and holds its footprint", (shape, dims, w, d) => {
    const box = boxCm(shape, dims);
    expect([box.width_cm, box.depth_cm]).toEqual([w, d]);
    expect(box.height_cm).toBe(dims.height);
    const footprintCm2 = (calculateVolume(shape, dims) / (dims.height ?? 1));
    expect(footprintCm2).toBeGreaterThan(0);
    expect(footprintCm2).toBeLessThanOrEqual(box.width_cm * box.depth_cm + 1);
  });
});

describe("tankFields", () => {
  const payload: AquaCalcApplyPayload = {
    shape: "Rectangle",
    dims: { length: 100, width: 50, height: 50, substrate_depth: 5 },
    waterType: "freshwater",
    stockingLevel: "medium",
    roomTemp: "normal",
    results: RESULTS,
    notes: "a note",
  };

  it("keeps volumeL as vol_total_litres", () => {
    const fields = tankFields(payload, "cm");
    expect(fields.vol_total_litres).toBe(payload.results.volumeL);
    expect(fields.vol_real_litres).toBe(payload.results.realL);
    expect(fields.vol_useful_litres).toBe(payload.results.usefulL);
    expect(fields.shape).toBe("Rectangle");
    expect(fields.notes).toBe("a note");
    expect(JSON.parse(fields.dims_json)).toEqual({
      length: 100,
      width: 50,
      height: 50,
      substrate_depth: 5,
    });
    expect(fields.substrate_height_cm).toBe(5);
  });
});

describe("parseStoredDims", () => {
  it("returns {} on bad JSON", () => {
    expect(parseStoredDims("oops")).toEqual({});
  });

  it("returns {} on null", () => {
    expect(parseStoredDims(null)).toEqual({});
  });

  it("parses valid JSON back into Dimensions", () => {
    expect(parseStoredDims('{"length":25.4}')).toEqual({ length: 25.4 });
  });
});
