import {
  assessReading,
  type ReadingForAssessment,
  type ReadingLevel,
  type StockSpeciesLike,
} from "./waterGuide";

export interface Symptom {
  id: string;
  label: string;
  blurb: string;
}

export const SYMPTOMS: Symptom[] = [
  { id: "gasping", label: "Gasping / at the surface", blurb: "Rapid gill movement, gulping air at the top." },
  { id: "lethargic", label: "Lethargic / hiding", blurb: "Sluggish, hiding, far less active than usual." },
  { id: "not_eating", label: "Not eating", blurb: "Refusing food it would normally take." },
  { id: "white_spots", label: "White spots / fuzz", blurb: "Freckles, clumps, or a grey coating (ich / fungus)." },
  { id: "cloudy_water", label: "Cloudy / milky water", blurb: "Hazy green-brown water — often a bacterial bloom." },
  { id: "green_water", label: "Green / pea-soup water", blurb: "An even emerald tint — an algae bloom." },
  { id: "fin_damage", label: "Frayed / tattered fins", blurb: "Torn, ragged, or red-spotted fins (fin rot)." },
  { id: "deaths", label: "Losses / deaths", blurb: "One or more fish have died recently." },
];

export interface Cause {
  id: string;
  title: string;
  score: number;
  why: string;
}

export type { StockStatus } from "./bioload";
import type { StockStatus } from "./bioload";

const CAUSE_META: Record<string, { title: string; plan: string[] }> = {
  ammonia_toxicity: {
    title: "Ammonia / nitrite toxicity",
    plan: [
      "Do a 30–50% water change now to dilute the toxins.",
      "Dose an ammonia-removing conditioner if you have one, and cut feeding.",
      "Retest ammonia and nitrite every day; both must read 0 before the tank is safe.",
    ],
  },
  overstocking: {
    title: "Overstocking",
    plan: [
      "Cut the bioload: remove the messiest or largest fish first.",
      "Increase water-change frequency or volume until the bioload fits the filtration.",
      "Consider a bigger tank or stronger filtration to keep the current stock.",
    ],
  },
  water_change: {
    title: "Insufficient water changes",
    plan: [
      "Do a partial water change today to bring nitrate and solids down.",
      "Set a regular water-change schedule (most tanks need one per week).",
      "Vacuum the substrate and rinse the mechanical media with dechlorinated water.",
    ],
  },
  water_params: {
    title: "pH / temperature stress",
    plan: [
      "Ease pH and temperature gradually back into your fish's preferred range.",
      "Never shift more than ~1–2 units of pH or 2 °C between water changes.",
      "Stabilise the heating and re-check the parameters in 24 hours.",
    ],
  },
  disease: {
    title: "Disease (ich, fin rot or fungus)",
    plan: [
      "Move the affected fish to a quarantine / treatment tank.",
      "Raise the temperature slowly (1–2 °C per day) to throw the ich lifecycle off the fish.",
      "Treat per the product label and finish the full course even if they recover.",
    ],
  },
  algae: {
    title: "Algae / green water",
    plan: [
      "Shorten the light period and add a UV clarifier for green water.",
      "Improve filtration and add live plants or algae-eaters where you can.",
      "Stabilise the nutrients (ammonia, nitrate) that feed the bloom.",
    ],
  },
  poor_water: {
    title: "Poor water quality / stress",
    plan: [
      "Test the full nitrogen cycle and fix the worst parameter first.",
      "Increase the water-change frequency and improve the filtration.",
      "Feed a little less and retest over the next few days.",
    ],
  },
};

const WEIGHTS: Record<string, Record<string, number>> = {
  gasping: { ammonia_toxicity: 40, water_params: 15, water_change: 10 },
  lethargic: { poor_water: 25, overstocking: 15, water_params: 10 },
  not_eating: { poor_water: 20, water_params: 15, disease: 10 },
  white_spots: { disease: 45, water_params: 15 },
  cloudy_water: { water_change: 25, overstocking: 20, ammonia_toxicity: 10 },
  green_water: { algae: 45, overstocking: 10 },
  fin_damage: { disease: 35, water_params: 15, overstocking: 10 },
  deaths: { ammonia_toxicity: 20, overstocking: 15, water_change: 15 },
};

const PARAM_CAUSE: Partial<Record<string, string>> = {
  Ammonia: "ammonia_toxicity",
  Nitrite: "ammonia_toxicity",
  Nitrate: "water_change",
  pH: "water_params",
  Temperature: "water_params",
};
const PARAM_BOOST: Partial<Record<ReadingLevel, number>> = {
  danger: 30,
  caution: 12,
};

export interface AnalyseInput {
  symptoms: string[];
  reading?: ReadingForAssessment | null;
  stock?: {
    status?: StockStatus;
    species?: StockSpeciesLike[];
  };
  insights?: {
    ops?: { level: "warn" | "bad"; text: string }[];
    bottleneck?: { rag: "red" | "amber" | "green"; factor: string; text: string };
  };
}

export interface AnalyseResult {
  causes: Cause[];
  plan: string[];
}

export function analyse(input: AnalyseInput): AnalyseResult {
  const scores = new Map<string, number>();
  const reasons = new Map<string, Set<string>>();
  const add = (cause: string, weight: number, reason: string) => {
    if (weight <= 0) return;
    scores.set(cause, (scores.get(cause) ?? 0) + weight);
    let set = reasons.get(cause);
    if (!set) {
      set = new Set();
      reasons.set(cause, set);
    }
    set.add(reason);
  };

  const counted = new Set<string>();
  for (const id of input.symptoms) {
    if (counted.has(id)) continue;
    counted.add(id);
    const w = WEIGHTS[id];
    if (!w) continue;
    const label = SYMPTOMS.find((s) => s.id === id)?.label ?? id;
    for (const [cause, weight] of Object.entries(w)) {
      add(cause, weight, `Symptom: ${label}.`);
    }
  }

  if (input.reading) {
    for (const a of assessReading(input.reading, input.stock?.species)) {
      const cause = PARAM_CAUSE[a.param];
      const boost = PARAM_BOOST[a.level];
      if (cause && boost) add(cause, boost, a.text);
    }
  }

  if (input.stock?.status === "overstocked") {
    add("overstocking", 25, "Your tank is overstocked for its filtration.");
  }

  if (input.insights) {
    for (const op of input.insights.ops ?? []) {
      const t = op.text.toLowerCase();
      if (op.level === "bad" && /ammonia|nitrite/.test(t)) {
        if (!input.reading) add("ammonia_toxicity", 30, op.text);
      } else if (op.level === "warn" && /overdue care/.test(t)) {
        add("water_change", 12, op.text);
      } else if (op.level === "warn" && /no water test/.test(t)) {
        add("water_change", 6, op.text);
      }
    }
    if (input.insights.bottleneck?.rag === "red") {
      add("overstocking", 15, input.insights.bottleneck.text);
    }
  }

  const causes: Cause[] = [];
  for (const [id, score] of scores) {
    if (score <= 0) continue;
    const meta = CAUSE_META[id];
    if (!meta) continue;
    const reasonList = reasons.get(id);
    const why =
      reasonList && reasonList.size
        ? Array.from(reasonList, (r) => r.trim()).join("  ")
        : meta.title;
    causes.push({ id, title: meta.title, score, why });
  }
  causes.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  const plan: string[] = [];
  const usedSteps = new Set<string>();
  for (const c of causes) {
    for (const step of CAUSE_META[c.id]?.plan ?? []) {
      if (usedSteps.has(step)) continue;
      usedSteps.add(step);
      plan.push(step);
    }
  }

  return { causes, plan };
}

export function causeTitle(id: string): string {
  return CAUSE_META[id]?.title ?? id;
}

export interface FixSnapshot {
  symptoms: string[];
  causes: Cause[];
  plan: string[];
  takenAt: string; // ISO 8601
}

export type SnapshotChange = "improved" | "same" | "worse";
export interface CauseChange {
  causeId: string;
  change: SnapshotChange;
}

export function makeSnapshot(
  symptoms: string[],
  result: AnalyseResult,
  takenAt = new Date().toISOString(),
): FixSnapshot {
  return { symptoms: [...symptoms], causes: [...result.causes], plan: [...result.plan], takenAt };
}

function scoreMap(causes: Cause[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of causes) m.set(c.id, c.score);
  return m;
}

export function compare(prev: FixSnapshot, next: FixSnapshot): CauseChange[] {
  const before = scoreMap(prev.causes);
  const after = scoreMap(next.causes);
  const ids = new Set<string>([...before.keys(), ...after.keys()]);

  const out: CauseChange[] = [];
  for (const id of ids) {
    const delta = (after.get(id) ?? 0) - (before.get(id) ?? 0);
    out.push({
      causeId: id,
      change: delta < 0 ? "improved" : delta > 0 ? "worse" : "same",
    });
  }

  const rank: Record<SnapshotChange, number> = { worse: 0, same: 1, improved: 2 };
  out.sort((a, b) => rank[a.change] - rank[b.change] || a.causeId.localeCompare(b.causeId));
  return out;
}

export default analyse;
