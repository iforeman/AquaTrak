import { describe, it, expect } from "vitest";
import { plantSuits, type Plant, type LightLevel } from "./plantFit";

const plant = (lighting: string | undefined, co2?: boolean): Plant => ({
  name: "Test",
  lighting,
  co2,
});
const env = (light: LightLevel, co2: boolean) => ({ light, co2 });

describe("plantSuits", () => {
  describe("light ranking (Low < Medium < High)", () => {
    it("suits when the tank light meets the plant's requirement", () => {
      const p = plant("Low", false);
      expect(plantSuits(p, env("Low", false))).toBe(true);
      expect(plantSuits(p, env("Medium", false))).toBe(true);
      expect(plantSuits(p, env("High", false))).toBe(true);
    });

    it("fails when the tank falls short of the plant's required light", () => {
      const p = plant("High", false);
      expect(plantSuits(p, env("Low", false))).toBe(false);
      expect(plantSuits(p, env("Medium", false))).toBe(false);
      expect(plantSuits(p, env("High", false))).toBe(true);
    });

    it("treats a Medium plant as needing at least Medium", () => {
      expect(plantSuits(plant("Medium", false), env("Low", false))).toBe(false);
      expect(plantSuits(plant("Medium", false), env("Medium", false))).toBe(true);
      expect(plantSuits(plant("Medium", false), env("High", false))).toBe(true);
    });
  });

  describe("co2 requirement", () => {
    it("a co2-requiring plant suits only a co2 tank", () => {
      const p = plant("Low", true);
      expect(plantSuits(p, env("Low", true))).toBe(true);
      expect(plantSuits(p, env("Low", false))).toBe(false);
    });

    it("a non-co2 plant suits a tank either way", () => {
      const p = plant("Low", false);
      expect(plantSuits(p, env("Low", false))).toBe(true);
      expect(plantSuits(p, env("Low", true))).toBe(true);
    });
  });

  it("combines light and co2 — both must hold", () => {
    const p = plant("High", true);
    expect(plantSuits(p, env("Medium", true))).toBe(false);  // light short
    expect(plantSuits(p, env("High", false))).toBe(false);   // co2 short
    expect(plantSuits(p, env("High", true))).toBe(true);
  });

  it("defaults an absent light requirement to Low", () => {
    expect(plantSuits(plant(undefined, false), env("Low", false))).toBe(true);
    expect(plantSuits(plant(undefined, false), env("Low", true))).toBe(true);
  });

  it("defaults an absent co2 flag to 'not required'", () => {
    expect(plantSuits(plant("Low"), env("Low", false))).toBe(true);
  });
});
