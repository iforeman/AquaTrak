import { describe, it, expect } from "vitest";
import {
  WALL,
  STAND,
  heaterWatts,
  flowSpeed,
  co2From,
  phFrom,
  khFrom,
  CONVERT,
  convert,
  convertTemp,
} from "./calculators";

const round = (x: number, dp: number) => {
  const f = 10 ** dp;
  return Math.round(x * f) / f;
};

describe("heater coefficients", () => {
  it("exposes the WALL and STAND heat-loss tables", () => {
    expect(WALL).toEqual({ glass: 0.0025, acrylic: 0.0004 });
    expect(STAND).toEqual({
      wood: 0.0002,
      felt: 0.00009,
      rubber: 0.00005,
      open: 0.025,
    });
  });
});

describe("heaterWatts", () => {
  it("60 × 30 × 35 cm glass tank on a wooden stand, 5 °C rise", () => {
    const r = heaterWatts({
      widthCm: 60,
      depthCm: 30,
      waterCm: 35,
      wallCm: 0.6,
      deltaC: 5,
      wall: "glass",
      stand: "wood",
    });
    expect(r).toEqual({ maintain: 41, reach: 64.3 });
  });

  it("returns null when a size is not positive", () => {
    expect(
      heaterWatts({
        widthCm: 0,
        depthCm: 30,
        waterCm: 35,
        wallCm: 0.6,
        deltaC: 5,
        wall: "glass",
        stand: "wood",
      }),
    ).toBeNull();
  });
});

describe("flowSpeed", () => {
  it("1000 L/h through 2 cm² = 138.9 cm/s", () => {
    expect(flowSpeed(1000, 2)).toBe(138.9);
  });

  it("returns null when the section is not positive", () => {
    expect(flowSpeed(1000, 0)).toBeNull();
  });
});

describe("pH · KH · CO2 trio", () => {
  it("co2From(7, 4) = 12", () => {
    expect(co2From(7, 4)).toBe(12);
  });

  it("phFrom(4, 12) = 7", () => {
    expect(phFrom(4, 12)).toBe(7);
  });

  it("khFrom(7, 12) = 4", () => {
    expect(khFrom(7, 12)).toBe(4);
  });
});

describe("converters", () => {
  it("exposes the length, volume and mass tables", () => {
    expect(CONVERT.length).toEqual({ cm: 1, in: 2.54, ft: 30.48 });
    expect(CONVERT.mass).toEqual({
      mg: 0.001,
      g: 1,
      kg: 1000,
      oz: 28.349523125,
      lb: 453.59237,
    });
  });

  it("1 oz = 28.35 g", () => {
    expect(round(convert("mass", 1, "oz", "g"), 2)).toBe(28.35);
  });

  it("1 kg = 2.2046 lb", () => {
    expect(round(convert("mass", 1, "kg", "lb"), 4)).toBe(2.2046);
  });

  it("1 tsp = 4.93 ml", () => {
    expect(round(convert("volume", 1, "tsp", "ml"), 2)).toBe(4.93);
  });
});

describe("convertTemp", () => {
  it("100 °C = 212 °F", () => {
    expect(convertTemp(100, "C", "F")).toBe(212);
  });

  it("0 K = −273.15 °C", () => {
    expect(convertTemp(0, "K", "C")).toBe(-273.15);
  });
});
