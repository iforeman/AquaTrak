import { describe, it, expect } from "vitest";
import {
  L_PER_US_GAL,
  L_PER_UK_GAL,
  CM_PER_IN,
  PPM_PER_DH,
  volumeToDisplay,
  volumeFromDisplay,
  lengthToDisplay,
  lengthFromDisplay,
  tempToDisplay,
  tempFromDisplay,
  hardnessToDisplay,
  hardnessFromDisplay,
  hardnessLabel,
  formatVolume,
  formatLength,
  formatTemp,
  formatHardness,
} from "./units";

describe("constants", () => {
  it("uses the exact conversion factors", () => {
    expect(L_PER_US_GAL).toBe(3.785411784);
    expect(L_PER_UK_GAL).toBe(4.54609);
    expect(CM_PER_IN).toBe(2.54);
    expect(PPM_PER_DH).toBe(17.848);
  });
});

describe("volume (canonical: litres)", () => {
  it("'L' is identity in both directions", () => {
    expect(volumeToDisplay(25, "L")).toBe(25);
    expect(volumeFromDisplay(25, "L")).toBe(25);
  });

  it("100 L = 26.42 US gal = 22.0 UK gal", () => {
    expect(volumeToDisplay(100, "usgal")).toBeCloseTo(26.42, 1);
    expect(volumeToDisplay(100, "ukgal")).toBeCloseTo(22.0, 1);
  });

  it("round-trips through every unit", () => {
    for (const u of ["L", "usgal", "ukgal"] as const) {
      const display = volumeToDisplay(100, u);
      expect(volumeFromDisplay(display, u)).toBeCloseTo(100, 10);
    }
  });
});

describe("length (canonical: centimetres)", () => {
  it("'cm' is identity in both directions", () => {
    expect(lengthToDisplay(30, "cm")).toBe(30);
    expect(lengthFromDisplay(30, "cm")).toBe(30);
  });

  it("2.54 cm = 1 in", () => {
    expect(lengthToDisplay(2.54, "in")).toBeCloseTo(1, 6);
  });

  it("round-trips through every unit", () => {
    for (const u of ["cm", "in"] as const) {
      const display = lengthToDisplay(48, u);
      expect(lengthFromDisplay(display, u)).toBeCloseTo(48, 10);
    }
  });
});

describe("temperature (canonical: celsius)", () => {
  it("'C' is identity in both directions", () => {
    expect(tempToDisplay(25, "C")).toBe(25);
    expect(tempFromDisplay(25, "C")).toBe(25);
  });

  it("0 C = 32 F and 100 C = 212 F", () => {
    expect(tempToDisplay(0, "F")).toBe(32);
    expect(tempToDisplay(100, "F")).toBe(212);
  });

  it("round-trips through every unit", () => {
    for (const u of ["C", "F"] as const) {
      const display = tempToDisplay(24.5, u);
      expect(tempFromDisplay(display, u)).toBeCloseTo(24.5, 10);
    }
  });
});

describe("hardness (canonical: dH)", () => {
  it("'dH' is identity in both directions", () => {
    expect(hardnessToDisplay(8, "dH")).toBe(8);
    expect(hardnessFromDisplay(8, "dH")).toBe(8);
  });

  it("1 dH is 17.848 ppm", () => {
    expect(hardnessToDisplay(1, "ppm")).toBe(17.848);
  });

  it("round-trips through every unit", () => {
    for (const u of ["dH", "ppm"] as const) {
      const display = hardnessToDisplay(8, u);
      expect(hardnessFromDisplay(display, u)).toBeCloseTo(8, 10);
    }
  });
});

describe("formatters", () => {
  it("render a canonical value in its unit, trimming trailing zeros", () => {
    expect(formatVolume(100, "L")).toBe("100 L");
    expect(formatVolume(100, "usgal")).toBe("26.42 US gal");
    expect(formatVolume(100, "ukgal")).toBe("22 UK gal");
    expect(formatLength(50.8, "in")).toBe("20 in");
    expect(formatLength(1, "cm")).toBe("1 cm");
    expect(formatTemp(100, "F")).toBe("212 °F");
    expect(formatTemp(100, "C")).toBe("100 °C");
  });

  it("hardness labels by unit and kind", () => {
    expect(hardnessLabel("dH", "gh")).toBe("°dH");
    expect(hardnessLabel("dH", "kh")).toBe("°KH");
    expect(hardnessLabel("ppm", "gh")).toBe("mg/L");
    expect(hardnessLabel("ppm", "kh")).toBe("mg/L");
  });

  it("render hardness with 1 decimal in dH, 0 in ppm", () => {
    expect(formatHardness(8, "ppm", "gh")).toBe("143 mg/L");
    expect(formatHardness(8, "dH", "gh")).toBe("8 °dH");
    expect(formatHardness(8, "dH", "kh")).toBe("8 °KH");
  });
});
