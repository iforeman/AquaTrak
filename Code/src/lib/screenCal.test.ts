import { describe, it, expect } from "vitest";
import {
  CM_PER_IN,
  CSS_PX_PER_MM,
  MM_PER_CM,
  CARD_W_MM,
  CARD_H_MM,
  PX_PER_MM_MIN,
  PX_PER_MM_MAX,
  DEFAULT_PX_PER_MM,
  clampPxPerMm,
  readPxPerMm,
  calibrate,
  mmToPx,
  pxToMm,
  cardOutlinePx,
  fitMmScale,
} from "./screenCal";

describe("screenCal constants", () => {
  it("uses physical / CSS inch constants", () => {
    expect(CM_PER_IN).toBeCloseTo(2.54, 6);
    expect(MM_PER_CM).toBe(10);
    expect(CARD_W_MM).toBe(85.6);
    expect(CARD_H_MM).toBeCloseTo(53.98, 2);
  });

  it("default px/mm is CSS pixels per millimetre (96/25.4)", () => {
    expect(DEFAULT_PX_PER_MM).toBeCloseTo(96 / 25.4, 6);
    expect(CSS_PX_PER_MM).toBeCloseTo(DEFAULT_PX_PER_MM, 6);
  });

  it("valid pxPerMm band is (0.5, 20)", () => {
    expect(PX_PER_MM_MIN).toBe(0.5);
    expect(PX_PER_MM_MAX).toBe(20);
  });
});

describe("clampPxPerMm", () => {
  it("clamps high values to the max", () => {
    expect(clampPxPerMm(50)).toBe(20);
    expect(clampPxPerMm(20)).toBe(20);
  });

  it("clamps tiny values to the min", () => {
    expect(clampPxPerMm(0.1)).toBe(0.5);
    expect(clampPxPerMm(0.5)).toBe(0.5);
  });

  it("passes a sensible value through unchanged", () => {
    expect(clampPxPerMm(3.78)).toBeCloseTo(3.78, 6);
  });

  it("falls back to default for NaN / non-positive / non-finite", () => {
    expect(clampPxPerMm(NaN)).toBeCloseTo(DEFAULT_PX_PER_MM, 6);
    expect(clampPxPerMm(0)).toBeCloseTo(DEFAULT_PX_PER_MM, 6);
    expect(clampPxPerMm(-5)).toBeCloseTo(DEFAULT_PX_PER_MM, 6);
    expect(clampPxPerMm(Infinity)).toBe(20);
  });
});

describe("readPxPerMm", () => {
  it("marks an in-band stored value calibrated", () => {
    const r = readPxPerMm(3.78);
    expect(r.calibrated).toBe(true);
    expect(r.pxPerMm).toBeCloseTo(3.78, 6);
  });

  it("clamps an out-of-band stored value and marks it not calibrated", () => {
    expect(readPxPerMm(50)).toEqual({ pxPerMm: 20, calibrated: false });
    expect(readPxPerMm(0.1)).toEqual({ pxPerMm: 0.5, calibrated: false });
  });

  it("treats a non-numeric stored value as uncalibrated default", () => {
    const r = readPxPerMm("not-a-number");
    expect(r.calibrated).toBe(false);
    expect(r.pxPerMm).toBeCloseTo(DEFAULT_PX_PER_MM, 6);
  });
});

describe("calibrate", () => {
  it("keeps an in-band measurement", () => {
    expect(calibrate(3.2)).toBeCloseTo(3.2, 6);
  });

  it("returns null when the measured value is outside the valid band", () => {
    expect(calibrate(50)).toBeNull();
    expect(calibrate(0.1)).toBeNull();
    expect(calibrate(0)).toBeNull();
    expect(calibrate(NaN)).toBeNull();
  });
});

describe("unit round-trips", () => {
  it("mm->px->mm recovers the millimetre", () => {
    const px = mmToPx(50, 3.78);
    expect(px).toBeCloseTo(189, 3);
    expect(pxToMm(px, 3.78)).toBeCloseTo(50, 3);
  });

  it("cardOutlinePx scales by pxPerMm", () => {
    const o = cardOutlinePx(3.78);
    expect(o.wPx).toBeCloseTo(85.6 * 3.78, 3);
    expect(o.hPx).toBeCloseTo(53.98 * 3.78, 3);
  });
});

describe("fitMmScale", () => {
  it("returns exactly 1 when nothing is present", () => {
    expect(fitMmScale(0, 3.78, 360, 8)).toBe(1);
    expect(fitMmScale(10, 0, 360, 8)).toBe(1);
  });

  it("shrinks the scale so the longest fish fits the card width minus padding", () => {
    const longestMm = 400; // 40 cm
    const pxPerMm = 3.78;
    const clientWidth = 360;
    const pad = 8;
    const s = fitMmScale(longestMm, pxPerMm, clientWidth, pad);
    expect(s).toBeLessThan(1);
    const wPx = longestMm * pxPerMm * s;
    expect(wPx).toBeLessThanOrEqual(clientWidth - 2 * pad);
  });

  it("never enlarges beyond natural size", () => {
    const s = fitMmScale(20, 3.78, 2000, 8);
    expect(s).toBe(1);
  });
});
