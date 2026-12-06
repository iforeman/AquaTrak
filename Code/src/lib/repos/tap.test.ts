import { describe, it, expect } from "vitest";
import { compareTap, type TapSnapshot } from "./tap";

const tap = (o: Partial<TapSnapshot> = {}): TapSnapshot => ({
  ph: null,
  ammonia: null,
  ...o,
});

describe("compareTap (pure 24-hour test rule)", () => {
  it("is clean when pH is stable and no ammonia is present", () => {
    const notes = compareTap(tap({ ph: 7.2 }), tap({ ph: 7.25 }));
    expect(notes).toHaveLength(0);
  });

  it("does NOT warn at the exact 0.3 boundary (the rule is strictly greater)", () => {
    const notes = compareTap(tap({ ph: 7.0 }), tap({ ph: 7.3 }));
    expect(notes).toHaveLength(0);
  });

  it("warns on pH drift just over 0.3", () => {
    const notes = compareTap(tap({ ph: 7.0 }), tap({ ph: 7.31 }));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/pH drifted 0\.31/);
    expect(notes[0]).toMatch(/unstable/);
  });

  it("does not flag pH when either side is null (pH not measured)", () => {
    const notes = compareTap(tap({ ph: null }), tap({ ph: 5.0 }));
    expect(notes).toHaveLength(0);
  });

  it("does NOT warn when ammonia is exactly 0", () => {
    const notes = compareTap(tap({ ammonia: 0 }), tap({ ammonia: 0 }));
    expect(notes).toHaveLength(0);
  });

  it("warns when ammonia is present after ageing", () => {
    const notes = compareTap(tap({ ammonia: 0 }), tap({ ammonia: 0.02 }));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/Ammonia 0\.02/);
    expect(notes[0]).toMatch(/appeared after 24 h/);
  });

  it("reports both a pH drift and an ammonia note", () => {
    const notes = compareTap(tap({ ph: 7.0, ammonia: 0 }), tap({ ph: 7.9, ammonia: 0.05 }));
    expect(notes).toHaveLength(2);
    expect(notes.some((n) => /pH drifted/.test(n))).toBe(true);
    expect(notes.some((n) => /Ammonia 0\.05/.test(n))).toBe(true);
  });
});

describe("compareTap — where the ammonia came from", () => {
  const base = { ph: 7.2, ammonia: null as number | null };
  it("ammonia in the fresh sample points at chloramine", () => {
    const n = compareTap({ ...base, ammonia: 0.5 }, { ...base, ammonia: 0.5 });
    expect(n).toHaveLength(1);
    expect(n[0]).toMatch(/straight from the tap.*chloramine/);
  });
  it("ammonia only after 24 h gives the container advice", () => {
    const n = compareTap({ ...base, ammonia: 0 }, { ...base, ammonia: 0.25 });
    expect(n).toHaveLength(1);
    expect(n[0]).toMatch(/appeared after 24 h/);
  });
});
