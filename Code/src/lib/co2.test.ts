import { describe, it, expect } from "vitest";
import {
  START_BPM_PER_L,
  GUIDE_BPM_PER_L,
  bubbleEstimate,
  co2FromPhKh,
  co2Advice,
} from "./co2";

describe("bubbleEstimate", () => {
  it("60 L gives start 30 and guide 96", () => {
    expect(bubbleEstimate(60)).toEqual({ startBpm: 30, guideBpm: 96 });
  });

  it("0 L gives null", () => {
    expect(bubbleEstimate(0)).toBeNull();
  });

  it("1 L gives start 1 and guide 2 (floored at 1 bubble)", () => {
    expect(bubbleEstimate(1)).toEqual({ startBpm: 1, guideBpm: 2 });
  });

  it("uses the exported per-litre rates", () => {
    expect(START_BPM_PER_L).toBe(0.5);
    expect(GUIDE_BPM_PER_L).toBe(1.6);
  });
});

describe("co2FromPhKh", () => {
  it("pH 6.6 with KH 4 gives 30.1", () => {
    expect(co2FromPhKh(6.6, 4)).toBe(30.1);
  });

  it("null pH gives null", () => {
    expect(co2FromPhKh(null, 4)).toBeNull();
  });

  it("KH 0 gives null", () => {
    expect(co2FromPhKh(6.6, 0)).toBeNull();
  });
});

describe("co2Advice", () => {
  it("10 is low", () => {
    expect(co2Advice(10)).toBe("low");
  });

  it("25 is target", () => {
    expect(co2Advice(25)).toBe("target");
  });

  it("35 is high", () => {
    expect(co2Advice(35)).toBe("high");
  });

  it("45 is danger", () => {
    expect(co2Advice(45)).toBe("danger");
  });

  it("null stays null", () => {
    expect(co2Advice(null)).toBeNull();
  });
});
