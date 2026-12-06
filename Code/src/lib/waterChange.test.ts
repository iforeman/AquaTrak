import { describe, it, expect } from "vitest";
import {
  afterChange,
  fractionForTarget,
  planWaterChange,
  MAX_FRACTION,
  SPLIT_THRESHOLD,
} from "./waterChange";

describe("afterChange — new = current*(1-f) + tap*f", () => {
  it("leaves the tank unchanged at fraction 0", () => {
    expect(afterChange(80, 5, 0)).toBe(80);
  });

  it("matches tap water at fraction 1", () => {
    expect(afterChange(80, 5, 1)).toBe(5);
  });

  it("blends half and half", () => {
    expect(afterChange(80, 0, 0.5)).toBe(40);
    expect(afterChange(30, 10, 0.5)).toBe(20);
  });
});

describe("fractionForTarget(current, target, tap) — spec T38", () => {
  it("solves the exact fraction", () => {
    expect(fractionForTarget(40, 10, 0)).toBeCloseTo(0.75, 6);
    expect(afterChange(40, 0, fractionForTarget(40, 10, 0)!)).toBeCloseTo(10, 6);
  });
  it("returns 0 when the tank is already at or below the target (even if tap is dirtier)", () => {
    expect(fractionForTarget(20, 20, 5)).toBe(0);
    expect(fractionForTarget(20, 40, 5)).toBe(0);
    expect(fractionForTarget(10, 15, 20)).toBe(0);
  });
  it("returns null when the target is at or below tap nitrate (unreachable)", () => {
    expect(fractionForTarget(40, 10, 15)).toBeNull();
    expect(fractionForTarget(40, 15, 15)).toBeNull();
  });
  it("clamps to MAX_FRACTION when the target needs more than 90%", () => {
    expect(fractionForTarget(100, 6, 5)).toBe(MAX_FRACTION);
  });
});

describe("planWaterChange — litres, post-nitrate, split", () => {
  it("computes litres and post-nitrate for a normal change", () => {
    const p = planWaterChange({ current: 40, tap: 5, target: 25, litres: 100 });
    expect(p).not.toBeNull();
    expect(p!.fraction).toBeCloseTo(0.4286, 3);
    expect(p!.litres).toBeCloseTo(42.86, 2);
    expect(p!.postNitrate).toBeCloseTo(25, 6);
    expect(p!.split).toBe(false); // 0.43 <= SPLIT_THRESHOLD
  });

  it("flags a split above SPLIT_THRESHOLD and gives the per-pass fraction", () => {
    const p = planWaterChange({ current: 80, tap: 5, target: 10, litres: 100 });
    expect(p!.fraction).toBe(MAX_FRACTION);
    expect(p!.split).toBe(true);
    expect(p!.splitFraction).toBeCloseTo(0.68377, 4);
  });

  it("does not flag a split at or under the threshold", () => {
    const p = planWaterChange({ current: 50, tap: 0, target: 25, litres: 100 });
    expect(p!.fraction).toBeCloseTo(SPLIT_THRESHOLD, 6);
    expect(p!.split).toBe(false);
    expect(p!.splitFraction).toBeNull();
  });

  it("returns null when the tap can't lower the tank", () => {
    expect(planWaterChange({ current: 5, tap: 10, target: 3, litres: 100 })).toBeNull();
  });
});
