export interface CycleReading {
  date_iso: string;
  ammonia: number | null;
  nitrite: number | null;
  nitrate: number | null;
  created_at?: string;
}

export const CYCLE_STAGES = [
  "not_started",
  "ammonia",
  "nitrite",
  "nearly",
  "cycled",
] as const;

export type CycleStage = (typeof CYCLE_STAGES)[number];

export interface CycleStep {
  title: string;
  detail: string;
  tips: string[];
}

const isClean = (r: CycleReading): boolean => r.ammonia === 0 && r.nitrite === 0;

const day = (r: CycleReading): string => (r.date_iso ?? "").slice(0, 10);

export function cycleStage(readings: CycleReading[]): CycleStage {
  const relevant = readings.filter((r) => !(r.ammonia === null && r.nitrite === null));
  const sorted = [...relevant].sort(
    (a, b) => day(a).localeCompare(day(b)) || (a.created_at ?? "").localeCompare(b.created_at ?? ""),
  );
  if (sorted.length === 0) return "not_started";
  if (!sorted.some((r) => (r.ammonia ?? 0) > 0 || (r.nitrite ?? 0) > 0 || (r.nitrate ?? 0) > 0)) return "not_started";

  const latest = sorted[sorted.length - 1];
  if (!latest) return "not_started";
  const prev = sorted.length > 1 ? sorted[sorted.length - 2] : undefined;

  if (prev && isClean(prev) && isClean(latest) && (latest.nitrate ?? 0) > 0) {
    return "cycled";
  }

  if ((latest.nitrite ?? 0) > 0) return "nitrite";
  if ((latest.ammonia ?? 0) > 0) return "ammonia";

  return "nearly";
}

export function stageIndex(stage: CycleStage): number {
  return CYCLE_STAGES.indexOf(stage);
}

const STEPS: Record<CycleStage, CycleStep> = {
  not_started: {
    title: "Start the cycle",
    detail:
      "A brand-new tank has no live bacteria yet. Add an ammonia source and keep the filter and heater running before you add fish.",
    tips: [
      "Dose an ammonia-only source to 2–4 ppm, and seed it with used filter media if you have some. Don't add fish to cycle it.",
      "Keep the filter and heater on 24/7 — the cycle stalls without constant flow and warmth.",
      "Test every few days and record each result so the coach can track your progress.",
    ],
  },
  ammonia: {
    title: "Ammonia stage",
    detail:
      "Your first bacteria are busy converting ammonia. Ammonia is being consumed faster than nitrite builds — keep feeding and testing.",
    tips: [
      "Keep the ammonia dose topped up; a falling ammonia reading means the bacteria are eating.",
      "Do not do a fish-in cycle now — the ammonia and the nitrite spike ahead are lethal to fish.",
      "Expect the next reading to show nitrite rising as ammonia drops toward zero.",
    ],
  },
  nitrite: {
    title: "Nitrite stage",
    detail:
      "The second set of bacteria is now growing. This is the hardest peak — nitrite is highly toxic, so hold steady through it.",
    tips: [
      "Keep the ammonia topped up so the nitrite-oxidisers keep multiplying.",
      "Do a 20–30% water change if the nitrite climbs into the toxic range.",
      "Resist restocking; most cycles finish within a couple of weeks.",
    ],
  },
  nearly: {
    title: "Almost there",
    detail:
      "Ammonia and nitrite have both dropped to zero. Take one more reading in a few days to confirm two clean tests in a row.",
    tips: [
      "Run your normal ammonia dose and test again in 3–5 days.",
      "A second clean reading, with nitrate climbing, confirms the cycle is done.",
      "Once confirmed you can begin stocking fish in small groups.",
    ],
  },
  cycled: {
    title: "Cycle complete",
    detail:
      "Two consecutive clean readings with nitrate building mean the tank can handle waste. You can now stock fish.",
    tips: [
      "Introduce fish a few at a time over a week so the bacteria can ramp up to demand.",
      "Test weekly for the first month, then every two weeks.",
      "Keep up regular partial water changes to hold nitrate in check.",
    ],
  },
};

export function nextStep(stage: CycleStage): CycleStep {
  return STEPS[stage];
}
