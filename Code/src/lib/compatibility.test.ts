import { describe, it, expect } from "vitest";
import { aggression, overlap, checkPair, type CompatSpecies } from "./compatibility";

const fish = (o: Partial<CompatSpecies>): CompatSpecies => ({
  maxSizeCm: 5, tempMinC: 22, tempMaxC: 28, phMin: 6.0, phMax: 7.5, temperament: "Peaceful", ...o,
});

describe("aggression", () => {
  it("returns 2 for predator/aggressive/territorial", () => {
    expect(aggression({ isPredator: true })).toBe(2);
    expect(aggression({ temperament: "Aggressive" })).toBe(2);
    expect(aggression({ temperament: "Territorial" })).toBe(2);
  });
  it("returns 1 for semi-aggressive (checked before 'aggressive')", () => {
    expect(aggression({ temperament: "Semi-Aggressive" })).toBe(1);
  });
  it("returns 0 for peaceful, null for unknown", () => {
    expect(aggression({ temperament: "Peaceful" })).toBe(0);
    expect(aggression({})).toBeNull();
  });
});

describe("overlap", () => {
  it("is positive when ranges overlap, <=0 when they don't", () => {
    expect(overlap(22, 28, 24, 30)).toBeGreaterThan(0);
    expect(overlap(10, 15, 20, 25)).toBeLessThanOrEqual(0);
  });
});

describe("checkPair", () => {
  const angelfish = fish({ name: "Angelfish", maxSizeCm: 15, temperament: "Semi-Aggressive", tempMinC: 24, tempMaxC: 28, phMin: 6.8, phMax: 7.8 });

  it("bad: ratio >= 3.5 regardless of predator flag (angelfish vs neon, 3.95)", () => {
    const neon = fish({ name: "Neon Tetra", maxSizeCm: 3.8, tempMinC: 22, tempMaxC: 28, phMin: 6.0, phMax: 7.5 });
    expect(checkPair(angelfish, neon).level).toBe("bad");
  });

  it("warn: 2.0 <= ratio < 3.5, not flagged (angelfish vs rummynose, 3.33)", () => {
    const rummynose = fish({ name: "Rummy-nose Tetra", maxSizeCm: 4.5, tempMinC: 24, tempMaxC: 27, phMin: 6.0, phMax: 7.0 });
    expect(checkPair(angelfish, rummynose).level).toBe("warn");
  });

  it("ok: two peaceful similar-size fish with overlapping ranges", () => {
    const neon = fish({ name: "Neon Tetra", maxSizeCm: 3.8 });
    const cardinal = fish({ name: "Cardinal Tetra", maxSizeCm: 4.0 });
    expect(checkPair(neon, cardinal).level).toBe("ok");
  });
});
