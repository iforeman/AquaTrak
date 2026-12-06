import { describe, it, expect } from "vitest";
import {
  cycleStage,
  nextStep,
  stageIndex,
  CYCLE_STAGES,
  type CycleReading,
} from "./cycle";

function mkReading(over: Partial<CycleReading> = {}): CycleReading {
  return {
    date_iso: "2026-06-15",
    ammonia: 0,
    nitrite: 0,
    nitrate: 10,
    ...over,
  };
}

describe("cycleStage — empty history", () => {
  it("is not_started when there are no readings", () => {
    expect(cycleStage([])).toBe("not_started");
  });
});

describe("cycleStage — ammonia stage", () => {
  it("is ammonia when the latest test shows ammonia and nitrite is zero", () => {
    expect(cycleStage([mkReading({ ammonia: 0.5 })])).toBe("ammonia");
  });

  it("prefers the latest test: an older clean test does not mask a new ammonia spike", () => {
    const readings = [
      mkReading({ date_iso: "2026-06-12", ammonia: 0.5 }), // latest: ammonia
      mkReading({ date_iso: "2026-06-01", ammonia: 0, nitrite: 0, nitrate: 5 }), // older: clean
    ];
    expect(cycleStage(readings)).toBe("ammonia");
  });
});

describe("cycleStage — nitrite stage supersedes ammonia", () => {
  it("is nitrite when the latest test shows nitrite, even with ammonia present", () => {
    expect(cycleStage([mkReading({ ammonia: 0.5, nitrite: 0.5 })])).toBe("nitrite");
  });

  it("is nitrite on a nitrite-only spike", () => {
    expect(cycleStage([mkReading({ ammonia: 0, nitrite: 0.25 })])).toBe("nitrite");
  });
});

describe("cycleStage — nearly", () => {
  it("is nearly for a single clean test, even with nitrate climbing", () => {
    expect(cycleStage([mkReading({ ammonia: 0, nitrite: 0, nitrate: 40 })])).toBe("nearly");
  });

  it("stays nearly when two clean tests have nitrate at zero (cycle unconfirmed)", () => {
    const readings = [
      mkReading({ date_iso: "2026-05-20", ammonia: 2, nitrite: 0, nitrate: 0 }), // cycle under way
      mkReading({ date_iso: "2026-06-01", ammonia: 0, nitrite: 0, nitrate: 0 }),
      mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0, nitrate: 0 }),
    ];
    expect(cycleStage(readings)).toBe("nearly");
  });

  it("is nearly (not cycled) when the two consecutive tests are clean but the newest is first", () => {
    const readings = [
      mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0, nitrate: 0 }),
      mkReading({ date_iso: "2026-06-01", ammonia: 0, nitrite: 0, nitrate: 0 }),
      mkReading({ date_iso: "2026-05-20", ammonia: 2, nitrite: 0, nitrate: 0 }), // cycle under way
    ];
    expect(cycleStage(readings)).toBe("nearly");
  });
});

describe("cycleStage — cycled", () => {
  it("is cycled for two consecutive clean tests with nitrate climbing in the latest", () => {
    const readings = [
      mkReading({ date_iso: "2026-06-01", ammonia: 0, nitrite: 0, nitrate: 5 }),
      mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0, nitrate: 20 }),
    ];
    expect(cycleStage(readings)).toBe("cycled");
  });

  it("confirms cycled even when delivered DESC (newest test first)", () => {
    const readings = [
      mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0, nitrate: 20 }),
      mkReading({ date_iso: "2026-06-08", ammonia: 0, nitrite: 0, nitrate: 10 }),
    ];
    expect(cycleStage(readings)).toBe("cycled");
  });

  it("does not reach cycled when an intervening test was not clean", () => {
    const readings = [
      mkReading({ date_iso: "2026-06-01", ammonia: 0, nitrite: 0, nitrate: 5 }),
      mkReading({ date_iso: "2026-06-08", ammonia: 0, nitrite: 0, nitrate: 10 }),
      mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0, nitrate: 20 }),
    ];
    expect(cycleStage(readings)).toBe("cycled");

    const broken: CycleReading[] = [
      mkReading({ date_iso: "2026-06-01", ammonia: 0, nitrite: 0, nitrate: 5 }),
      mkReading({ date_iso: "2026-06-08", ammonia: 0.5, nitrite: 0, nitrate: 10 }), // toxic
      mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0, nitrate: 20 }),
    ];
    expect(cycleStage(broken)).toBe("nearly");
  });
});

describe("cycleStage — sorts by date, ignoring call order (DESC regression)", () => {
  it("uses the most recent test when an older toxic test is delivered after it", () => {
    const readings = [
      mkReading({ date_iso: "2026-06-12", ammonia: 1.0, nitrite: 0 }), // latest: ammonia
      mkReading({ date_iso: "2026-06-01", ammonia: 0, nitrite: 0, nitrate: 5 }), // older: clean
    ];
    expect(cycleStage(readings)).toBe("ammonia");
  });

  it("reads nitrite from the latest test, not an earlier one", () => {
    const readings = [
      mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0, nitrate: 30 }), // latest: clean
      mkReading({ date_iso: "2026-06-08", ammonia: 0, nitrite: 0.5 }), // earlier: nitrite
    ];
    expect(cycleStage(readings)).toBe("nearly");
  });
});

describe("nextStep — locked titles", () => {
  it("returns the exact title for every stage", () => {
    expect(nextStep("not_started").title).toBe("Start the cycle");
    expect(nextStep("ammonia").title).toBe("Ammonia stage");
    expect(nextStep("nitrite").title).toBe("Nitrite stage");
    expect(nextStep("nearly").title).toBe("Almost there");
    expect(nextStep("cycled").title).toBe("Cycle complete");
  });

  it("returns a non-empty detail and tips for every stage", () => {
    for (const stage of CYCLE_STAGES) {
      const step = nextStep(stage);
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.detail.length).toBeGreaterThan(0);
      expect(step.tips.length).toBeGreaterThan(0);
    }
  });

  it("stays consistent with cycleStage (cycled history yields the cycled advice)", () => {
    const readings = [
      mkReading({ date_iso: "2026-06-01", ammonia: 0, nitrite: 0, nitrate: 5 }),
      mkReading({ date_iso: "2026-06-15", ammonia: 0, nitrite: 0, nitrate: 20 }),
    ];
    expect(nextStep(cycleStage(readings)).title).toBe("Cycle complete");
  });
});

describe("CYCLE_STAGES + stageIndex", () => {
  it("lists the five stages in order", () => {
    expect(CYCLE_STAGES).toEqual([
      "not_started",
      "ammonia",
      "nitrite",
      "nearly",
      "cycled",
    ]);
  });

  it("round-trips every stage through stageIndex", () => {
    for (const [i, stage] of CYCLE_STAGES.entries()) {
      expect(stageIndex(stage)).toBe(i);
      expect(CYCLE_STAGES[stageIndex(stage)]).toBe(stage);
    }
  });
});

describe("cycleStage — review fixes", () => {
  const r = (date_iso: string, ammonia: number, nitrite: number, nitrate: number, created_at?: string) =>
    ({ date_iso, ammonia, nitrite, nitrate, created_at });

  it("all-zero tests on a brand-new tank are not_started, not 'nearly'", () => {
    expect(cycleStage([r("2026-01-01", 0, 0, 0)])).toBe("not_started");
    expect(cycleStage([r("2026-01-01", 0, 0, 0), r("2026-01-03", 0, 0, 0)])).toBe("not_started");
  });

  it("still 'nearly' once the cycle has shown ammonia and then cleared", () => {
    expect(cycleStage([r("2026-01-01", 2, 0, 0), r("2026-01-08", 0, 0, 0)])).toBe("nearly");
  });

  it("two tests on the same day: the later created_at is the latest, whatever the input order", () => {
    const morning = r("2026-01-10", 0, 0.5, 10, "2026-01-10T08:00:00Z");
    const evening = r("2026-01-10", 0, 0, 15, "2026-01-10T20:00:00Z");
    const before = r("2026-01-05", 0, 0, 5, "2026-01-05T08:00:00Z");
    expect(cycleStage([evening, morning, before])).toBe("nearly");
    expect(cycleStage([before, morning, evening])).toBe("nearly");
    const m2 = { ...morning, created_at: "2026-01-10T21:00:00Z" };
    expect(cycleStage([m2, evening, before])).toBe("nitrite");
    expect(cycleStage([before, evening, m2])).toBe("nitrite");
  });
});

describe("cycleStage — null ('not measured') readings", () => {
  it("never reaches 'cycled' from two nitrate-only tests (blank ammonia & nitrite)", () => {
    const readings: CycleReading[] = [
      { date_iso: "2026-06-01", ammonia: null, nitrite: null, nitrate: 10 },
      { date_iso: "2026-06-15", ammonia: null, nitrite: null, nitrate: 20 },
    ];
    expect(cycleStage(readings)).not.toBe("cycled");
    expect(cycleStage(readings)).toBe("not_started");
  });

  it("treats a null ammonia as not clean, not zero", () => {
    const readings: CycleReading[] = [
      { date_iso: "2026-06-01", ammonia: 0, nitrite: null, nitrate: 10 },
      { date_iso: "2026-06-15", ammonia: 0, nitrite: null, nitrate: 20 },
    ];
    expect(cycleStage(readings)).not.toBe("cycled");
    const mixed: CycleReading[] = [
      { date_iso: "2026-06-01", ammonia: 0, nitrite: 0, nitrate: 5 },
      { date_iso: "2026-06-15", ammonia: null, nitrite: 0, nitrate: 20 },
    ];
    expect(cycleStage(mixed)).not.toBe("cycled");
  });
});
