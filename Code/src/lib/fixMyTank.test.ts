import { describe, it, expect } from "vitest";
import {
  SYMPTOMS,
  analyse,
  compare,
  makeSnapshot,
  causeTitle,
  type FixSnapshot,
} from "./fixMyTank";
import type { ReadingForAssessment } from "./waterGuide";

const byId = (r: ReturnType<typeof analyse>) => {
  const m: Record<string, number> = {};
  for (const c of r.causes) m[c.id] = c.score;
  return m;
};

function mkSnapshot(causes: { id: string; title: string; score: number; why?: string }[]): FixSnapshot {
  const s = causes.map((c) => ({ ...c, why: c.why ?? "x" }));
  return { symptoms: [], causes: s, plan: [], takenAt: "2026-01-01T00:00:00Z" };
}

describe("SYMPTOMS", () => {
  it("lists the eight owner symptoms with ids", () => {
    expect(SYMPTOMS.map((s) => s.id)).toEqual([
      "gasping",
      "lethargic",
      "not_eating",
      "white_spots",
      "cloudy_water",
      "green_water",
      "fin_damage",
      "deaths",
    ]);
    for (const s of SYMPTOMS) expect(s.label.trim().length).toBeGreaterThan(0);
  });
});

describe("analyse — symptom scoring", () => {
  it("ranks causes from the selected symptoms, highest first", () => {
    const r = analyse({ symptoms: ["gasping"] });
    expect(r.causes[0]!.id).toBe("ammonia_toxicity");
    expect(r.causes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "ammonia_toxicity", score: 40 }),
        expect.objectContaining({ id: "water_params", score: 15 }),
        expect.objectContaining({ id: "water_change", score: 10 }),
      ]),
    );
    for (let i = 1; i < r.causes.length; i++) {
      expect(r.causes[i - 1]!.score).toBeGreaterThanOrEqual(r.causes[i]!.score);
    }
    for (const c of r.causes) {
      expect(c.title.length).toBeGreaterThan(0);
      expect(c.why.length).toBeGreaterThan(0);
      expect(c.why).toContain("Gasping");
    }
  });

  it("an unknown symptom id is ignored, not a crash", () => {
    const r = analyse({ symptoms: ["does_not_exist"] });
    expect(r.causes).toEqual([]);
    expect(r.plan).toEqual([]);
  });

  it("combines multiple symptoms and de-duplicates the plan", () => {
    const r = analyse({ symptoms: ["deaths", "white_spots"] });
    const scores = byId(r);
    expect(scores.ammonia_toxicity).toBe(20);
    expect(scores.disease).toBe(45);
    expect(scores.overstocking).toBe(15);
    expect(r.plan[0]).toBe("Move the affected fish to a quarantine / treatment tank.");
    expect(new Set(r.plan).size).toBe(r.plan.length);
  });

  it("returns nothing for an empty checklist and no reading", () => {
    const r = analyse({ symptoms: [] });
    expect(r.causes).toEqual([]);
    expect(r.plan).toEqual([]);
  });
});

describe("analyse — reading boosts (null is never 0 or safe)", () => {
  it("a danger ammonia reading boosts ammonia_toxicity", () => {
    const r = analyse({ symptoms: ["gasping"], reading: { ammonia: 2, nitrite: 0, nitrate: 0, ph: 8.5, temperature: 25 } });
    expect(byId(r).ammonia_toxicity).toBe(70);
    expect(r.causes.find((c) => c.id === "ammonia_toxicity")?.why).toContain("toxic");
  });

  it("a danger nitrate reading boosts water_change", () => {
    const r = analyse({ symptoms: [], reading: { ammonia: null, nitrite: null, nitrate: 80, ph: null, temperature: null } });
    expect(byId(r).water_change).toBe(30);
  });

  it("a null field is never counted as 0 or as safe", () => {
    const base = analyse({ symptoms: ["gasping"], reading: null });
    const withNulls = analyse({
      symptoms: ["gasping"],
      reading: { ammonia: null, nitrite: null, nitrate: null, ph: null, temperature: null },
    });
    expect(byId(withNulls)).toEqual(byId(base));
    expect(withNulls.causes.every((c) => c.why.startsWith("Symptom:"))).toBe(true);
  });

  it("a measured 0 (safe) adds no boost, like a null would", () => {
    const r = analyse({ symptoms: ["gasping"], reading: { ammonia: 0, nitrite: 0, nitrate: 5, ph: 7, temperature: 25 } });
    expect(byId(r).ammonia_toxicity).toBe(40);
  });
});

describe("analyse — stock + insights boosts", () => {
  it("an overstocked tank boosts overstocking", () => {
    const r = analyse({ symptoms: ["lethargic"], stock: { status: "overstocked", species: [] } });
    expect(byId(r).overstocking).toBe(40);
    expect(r.causes.find((c) => c.id === "overstocking")?.why).toContain("overstocked");
  });

  it("a bad ammonia op from tankInsights boosts ammonia_toxicity", () => {
    const r = analyse({
      symptoms: [],
      insights: {
        ops: [{ level: "bad", text: "Latest reading shows ammonia 0.5 ppm — the tank may not be fully cycled; do a water change and retest." }],
      },
    });
    expect(byId(r).ammonia_toxicity).toBe(30);
    expect(r.causes[0]!.why).toContain("ammonia 0.5 ppm");
  });

  it("an overdue-care warn op boosts water_change", () => {
    const r = analyse({
      symptoms: [],
      insights: { ops: [{ level: "warn", text: "Overdue care: 2 tasks (Water change, Trim plants)." }] },
    });
    expect(byId(r).water_change).toBe(12);
  });

  it("a red bottleneck boosts overstocking", () => {
    const r = analyse({
      symptoms: [],
      insights: { bottleneck: { rag: "red", factor: "Biological waste", text: "Bioload is the binding limit, at 120% of capacity." } },
    });
    expect(byId(r).overstocking).toBe(15);
  });

  it("a green bottleneck and a clean op add nothing", () => {
    const r = analyse({
      symptoms: [],
      insights: {
        ops: [{ level: "warn", text: "Some other warning" }],
        bottleneck: { rag: "green", factor: "Biological waste", text: "Comfortable headroom." },
      },
    });
    expect(r.causes).toEqual([]);
  });
});

describe("analyse — null-safe end to end", () => {
  it("stacks symptom + reading + status weights when the reading is out of range", () => {
    const withReading: ReadingForAssessment = {
      ammonia: 0.5, nitrite: 0.5, nitrate: 80, ph: 9.2, temperature: 31,
    };
    const r = analyse({
      symptoms: ["gasping"],
      reading: withReading,
      stock: { status: "overstocked", species: [{ phMin: 6.5, phMax: 7.5, tempMinC: 24, tempMaxC: 28 }] },
    });
    expect(byId(r).ammonia_toxicity).toBe(100);
    expect(byId(r).water_change).toBe(40);
    expect(byId(r).water_params).toBe(75);
    expect(byId(r).overstocking).toBe(25);
  });

  it("skips pH / temperature when nothing is stocked (no range to judge against)", () => {
    const r = analyse({
      symptoms: ["gasping"],
      reading: { ammonia: 0.5, nitrite: 0, nitrate: 5, ph: 9.2, temperature: 31 },
      stock: { species: [] },
    });
    expect(byId(r).water_params).toBe(15);
    expect(byId(r).ammonia_toxicity).toBe(70);
  });
});

describe("makeSnapshot + compare", () => {
  it("compares cause scores across two snapshots", () => {
    const prev = mkSnapshot([
      { id: "ammonia_toxicity", title: "Ammonia / nitrite toxicity", score: 100 },
      { id: "water_change", title: "Insufficient water changes", score: 60 },
      { id: "overstocking", title: "Overstocking", score: 40 },
    ]);
    const next = mkSnapshot([
      { id: "ammonia_toxicity", title: "Ammonia / nitrite toxicity", score: 40 }, // improved
      { id: "water_change", title: "Insufficient water changes", score: 60 }, // same
      { id: "disease", title: "Disease", score: 30 }, // new → worse
    ]);
    const changes = compare(prev, next);
    const m: Record<string, string> = {};
    for (const c of changes) m[c.causeId] = c.change;
    expect(m.ammonia_toxicity).toBe("improved");
    expect(m.water_change).toBe("same");
    expect(m.disease).toBe("worse");
    expect(m.overstocking).toBe("improved");
    expect(m).toEqual({
      ammonia_toxicity: "improved",
      water_change: "same",
      disease: "worse",
      overstocking: "improved",
    });
  });

  it("sorts changes worst-first", () => {
    const prev = mkSnapshot([
      { id: "a", title: "A", score: 10 },
      { id: "b", title: "B", score: 10 },
      { id: "c", title: "C", score: 10 },
    ]);
    const next = mkSnapshot([
      { id: "a", title: "A", score: 30 }, // worse
      { id: "b", title: "B", score: 10 }, // same
      { id: "c", title: "C", score: 0 }, // improved
    ]);
    const changes = compare(prev, next);
    expect(changes.map((c) => c.change)).toEqual(["worse", "same", "improved"]);
    expect(changes[0]!.causeId).toBe("a");
  });

  it("causeTitle resolves a known id and falls back to the id", () => {
    expect(causeTitle("ammonia_toxicity")).toBe("Ammonia / nitrite toxicity");
    expect(causeTitle("nope")).toBe("nope");
  });

  it("makeSnapshot copies the result without mutating it", () => {
    const r = analyse({ symptoms: ["gasping"] });
    const snap = makeSnapshot(["gasping"], r, "2026-06-01T00:00:00Z");
    expect(snap.takenAt).toBe("2026-06-01T00:00:00Z");
    expect(snap.causes).not.toBe(r.causes);
    expect(snap.causes).toEqual(r.causes);
  });
});

describe("analyse — no double counting", () => {
  it("ignores the insights ammonia op when the same latest reading is passed", () => {
    const op = { level: "bad" as const, text: "Latest reading shows ammonia — the tank may not be fully cycled." };
    const withReading = analyse({ symptoms: [], reading: { ammonia: 2 }, insights: { ops: [op] } });
    const readingOnly = analyse({ symptoms: [], reading: { ammonia: 2 } });
    expect(withReading.causes.find((c) => c.id === "ammonia_toxicity")?.score).toBe(
      readingOnly.causes.find((c) => c.id === "ammonia_toxicity")?.score,
    );
  });
});
