import { describe, it, expect } from "vitest";
import { baseBioload, currentBioload, stockStatus } from "./bioload";

describe("bioload functions", () => {
  describe("baseBioload", () => {
    it("should return 40 for baseBioload(200, 'none')", () => {
      expect(baseBioload(200, 'none')).toBe(40);
    });

    it("should return ~46.51 for baseBioload(200, 'heavily')", () => {
      expect(baseBioload(200, 'heavily')).toBeCloseTo(46.51, 2);
    });
  });

  describe("empty and zero input", () => {
    it("returns 0 for no stock and for a 0 L tank", () => {
      expect(currentBioload([])).toBe(0);
      expect(baseBioload(0, 'none')).toBe(0);
    });
  });

  describe("currentBioload", () => {
    it("should return 4.5 for currentBioload([{ bioPoints: 2, qty: 3 }])", () => {
      expect(currentBioload([{ bioPoints: 2, qty: 3 }])).toBe(4.5);
    });

    it("should return 6 for currentBioload([{ bioPoints: 10, qty: 1, juvenile: true }])", () => {
      expect(currentBioload([{ bioPoints: 10, qty: 1, juvenile: true }])).toBe(6);
    });
  });

  describe("stockStatus", () => {
    it("should return 'lightly' for stockStatus(0.4)", () => {
      expect(stockStatus(0.4)).toBe('lightly');
    });

    it("should return 'fully' for stockStatus(0.9)", () => {
      expect(stockStatus(0.9)).toBe('fully');
    });

    it("should return 'overstocked' for stockStatus(1.2)", () => {
      expect(stockStatus(1.2)).toBe('overstocked');
    });

    it("switches band exactly at the thresholds", () => {
      expect(stockStatus(0.44)).toBe('lightly');
      expect(stockStatus(0.45)).toBe('ok');
      expect(stockStatus(0.85)).toBe('ok');
      expect(stockStatus(0.86)).toBe('fully');
      expect(stockStatus(1.0)).toBe('fully');
      expect(stockStatus(1.01)).toBe('overstocked');
    });
  });
});