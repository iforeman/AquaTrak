import { describe, it, expect } from "vitest";
import {
  WATER_RANGES,
  rangeFor,
  rangeLevel,
  trendOf,
  salinityToSg,
  type RangeParam,
} from "./waterRanges";

const ALL_PARAMS: RangeParam[] = [
  "nitrite",
  "nitrate",
  "conductivity",
  "co2",
  "ph",
  "gh",
  "kh",
  "iron",
  "oxygen",
];

describe("WATER_RANGES", () => {
  it("has all nine parameters in order", () => {
    expect(WATER_RANGES).toHaveLength(9);
    expect(WATER_RANGES.map((r) => r.param)).toEqual(ALL_PARAMS);
  });

  it("every param resolves via rangeFor", () => {
    for (const p of ALL_PARAMS) {
      expect(rangeFor(p)?.param).toBe(p);
    }
  });
});

describe("rangeLevel", () => {
  it("nitrite limits: 0 safe, 0.25 caution, 0.3 danger", () => {
    expect(rangeLevel("nitrite", 0)).toBe("safe");
    expect(rangeLevel("nitrite", 0.25)).toBe("caution");
    expect(rangeLevel("nitrite", 0.3)).toBe("danger");
  });

  it("pH limits: 6.5 safe, 6.2 caution, 5.9 danger", () => {
    expect(rangeLevel("ph", 6.5)).toBe("safe");
    expect(rangeLevel("ph", 6.2)).toBe("caution");
    expect(rangeLevel("ph", 5.9)).toBe("danger");
  });

  it("conductivity below the caution floor is danger", () => {
    expect(rangeLevel("conductivity", 90)).toBe("danger");
  });

  it("iron limits: 0.1 safe, 0.3 caution, 0.6 danger", () => {
    expect(rangeLevel("iron", 0.1)).toBe("safe");
    expect(rangeLevel("iron", 0.3)).toBe("caution");
    expect(rangeLevel("iron", 0.6)).toBe("danger");
  });

  it("oxygen limits: 7 safe, 5 caution, 3 danger", () => {
    expect(rangeLevel("oxygen", 7)).toBe("safe");
    expect(rangeLevel("oxygen", 5)).toBe("caution");
    expect(rangeLevel("oxygen", 3)).toBe("danger");
  });
});

describe("salinityToSg", () => {
  it("turns 35 ppt into specific gravity 1.026", () => {
    expect(salinityToSg(35)).toBe(1.026);
  });
});

describe("trendOf", () => {
  it("rises when the newer half exceeds the older half", () => {
    expect(trendOf([1, 1, 5, 5])).toBe("rising");
  });

  it("falls when the newer half is below the older half", () => {
    expect(trendOf([5, 5, 1, 1])).toBe("falling");
  });

  it("is steady when the halves do not differ meaningfully", () => {
    expect(trendOf([5, 5, 5, 5])).toBe("steady");
  });

  it("is null when fewer than four values remain after dropping nulls", () => {
    expect(trendOf([1, null, 2])).toBeNull();
  });
});
