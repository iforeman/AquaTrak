import type { FishSpecies } from "./catalog";
import { stockRepo } from "./repos/stock";
import { DIVISORS as BIO_DIVISORS, LOW_BIOLOAD_FACTOR, RAG_GREEN } from "./bioload";

export const DIVISORS: Record<string, number> = BIO_DIVISORS;

export const LOW = LOW_BIOLOAD_FACTOR;
export const GREEN = RAG_GREEN;
export const L_TO_GAL = 0.2641720524;

export const EXP_ORDER = ["beginner", "intermediate", "advanced"] as const;
export const MNT_ORDER = ["low", "medium", "high"] as const;

export const EXP_LABEL: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Confident",
};
export const MNT_LABEL: Record<string, string> = {
  low: "Low upkeep",
  medium: "Medium upkeep",
  high: "High upkeep",
};
export const STYLE_LABEL: Record<string, string> = {
  community: "Community",
  centerpiece: "Centrepiece",
  species: "Shrimp / low-key",
};

export interface Setup {
  id: string;
  name: string;
  blurb: string;
  litres: number;
  weeklyMins: number;
  co2: boolean;
  plants: string;
  experience: string;
  cost: string;
  costBand: string;
  maintenance: string;
  style: string;
  stock: [string, number][];
  plantPicks: string[];
}

export interface Answers {
  litres: number;
  experience: string; // "beginner" | "intermediate" | "advanced"
  maintenance: string; // "low" | "medium" | "high"
  budget: string; // "budget" | "premium"
  style: string; // "community" | "centerpiece" | "species"
}

export interface Bio {
  bioPoints: number;
  minGroupSize: number | null;
  maxGroupSize: number | null;
  isShoaling?: boolean;
  body?: string;
  min?: number;
  max?: number;
}

export type Fbn = Record<string, Bio>;

export interface RankResult {
  setup: Setup;
  score: number;
  scaled: [string, number][];
  ratio: number;
  kit: string[];
}

export function isSchooler(f: Bio | undefined): boolean {
  return !!(f && (f.isShoaling || (f.minGroupSize || 1) >= 6));
}

export function buildFbn(species: FishSpecies[]): Fbn {
  const fbn: Fbn = {};
  for (const f of species) {
    const key = (f.species || f.name || "").toLowerCase();
    if (!key) continue;
    const s: any = (f as any).spec;
    const bio: Bio = {
      bioPoints: (f.bioPoints as number) || 0,
      minGroupSize: f.minGroupSize,
      maxGroupSize: f.maxGroupSize,
      isShoaling: f.isShoaling,
    };
    if (s) {
      bio.body = s.body;
      const min = s.min ?? f.minGroupSize ?? 0;
      const max = s.max ?? f.maxGroupSize ?? 0;
      bio.min = min;
      bio.max = max < min ? min : max;
    }
    fbn[key] = bio;
  }
  return fbn;
}

export function capacity(litres: number, plants: string): number {
  return litres / (DIVISORS[plants] ?? 5.0);
}

export function bioOf(fp: number, qty: number): number {
  const lf = fp <= 2 ? LOW : 1;
  return lf * fp * qty;
}

export function minBioOf(setup: Setup, fbn: Fbn): number {
  let s = 0;
  for (const [name, q] of setup.stock) {
    const f = fbn[name.toLowerCase()];
    if (!f) continue;
    const qty = /betta/i.test(name) ? 1 : isSchooler(f) ? (f.minGroupSize || 6) : q;
    s += bioOf(f.bioPoints, qty);
  }
  return s;
}

export function sizeScore(a: number, max: number): number {
  const dist = Math.abs(Math.log2(Math.max(0.001, a) / max));
  return dist <= 0.3 ? 5 : dist <= 0.7 ? 3 : dist <= 1.2 ? 1 : dist <= 2 ? -2 : -5;
}

export interface ScaledStock {
  scaled: [string, number][];
  ratio: number;
}

export function scaleStock(setup: Setup, litres: number, fbn: Fbn): ScaledStock {
  const cap = capacity(litres, setup.plants);
  const factor = litres / setup.litres;
  const items = setup.stock.map((p) => {
    const f = fbn[p[0].toLowerCase()];
    return {
      n: p[0],
      q: p[1],
      base: p[1],
      school: isSchooler(f),
      fp: f?.bioPoints ?? 0,
      minGs: f?.minGroupSize ?? 0,
      maxGs: f?.maxGroupSize ?? 0,
    };
  });

  items.forEach((it) => {
    if (/betta/i.test(it.n)) {
      it.q = 1;
      return;
    }
    if (it.school) {
      let nq = Math.round(it.base * factor);
      nq = Math.max(it.minGs || 6, nq);
      if (it.maxGs) nq = Math.min(nq, it.maxGs * 3);
      it.q = Math.min(nq, 60);
    } else {
      const extra = Math.max(0, Math.floor((litres - setup.litres) / 150));
      let nq2 = it.base + Math.min(extra, it.base);
      if (it.maxGs) nq2 = Math.min(nq2, it.maxGs);
      it.q = nq2;
    }
  });

  const need = () => {
    let n = 0;
    for (const it of items) n += bioOf(it.fp, it.q);
    return n / cap;
  };

  let g = 0;
  while (need() > GREEN && g++ < 300) {
    const over = items.filter((it) => it.school && it.q > (it.minGs || 6))
      .sort((a, b) => b.q - a.q)[0] ||
      items.filter((it) => !it.school && it.q > it.base)
        .sort((a, b) => b.q - a.q)[0];
    if (!over) break;
    over.q -= 1;
  }
  while (need() < 0.7 && g++ < 600) {
    const room = items.filter(
      (it) => it.school && it.q < 60 && it.q < (it.maxGs ? it.maxGs * 3 : 40),
    ).sort((a, b) => a.q - b.q)[0];
    if (!room) break;
    room.q += 1;
    if (need() > GREEN) {
      room.q -= 1;
      break;
    }
  }

  return { scaled: items.map((it) => [it.n, it.q] as [string, number]), ratio: need() };
}

export function score(setup: Setup, a: Answers, fbn: Fbn): number {
  const cap = capacity(a.litres, setup.plants);
  const minBio = minBioOf(setup, fbn);
  if (minBio > GREEN * cap) return -1000 - (minBio - GREEN * cap);

  let s = sizeScore(a.litres, setup.litres);

  const ed = EXP_ORDER.indexOf(setup.experience as any) -
    EXP_ORDER.indexOf(a.experience as any);
  s += ed <= 0 ? (ed === 0 ? 3 : 1) : ed === 1 ? -2 : -5;

  const md = MNT_ORDER.indexOf(setup.maintenance as any) -
    MNT_ORDER.indexOf(a.maintenance as any);
  s += md === 0 ? 3 : Math.abs(md) === 1 ? (md > 0 ? -1 : 1) : md > 0 ? -4 : -1;

  if (a.budget === setup.cost) s += 3;
  else if (a.budget === "budget" && setup.cost === "premium") s -= 4;
  else s += 1;

  if (setup.style === a.style) s += 4;
  else if (a.style === "species") s -= 2;

  return s;
}

export function rank(setups: Setup[], fbn: Fbn, a: Answers, userLitres: number): RankResult[] {
  return setups
    .map((st) => {
      const sc = score(st, a, fbn);
      const { scaled, ratio } = scaleStock(st, userLitres, fbn);
      return { setup: st, score: sc, scaled, ratio, kit: kitFor(st, userLitres) };
    })
    .sort(
      (r, r2) =>
        r2.score - r.score ||
        Math.abs(r.setup.litres - userLitres) - Math.abs(r2.setup.litres - userLitres),
    );
}

export function kitFor(setup: Setup, userLitres: number): string[] {
  const litres = Math.round(userLitres);
  const k: string[] = [`${litres} L aquarium`];
  if (userLitres <= 45) k.push("Sponge or small internal filter");
  else if (userLitres <= 180) k.push("Internal or hang-on-back filter");
  else k.push("External canister filter");
  k.push(
    setup.id === "goldfish-coldwater" ? "No heater needed (coldwater)" : "Heater, sized to the tank",
  );
  if (setup.co2) k.push("High-output LED + CO₂ kit");
  else if (setup.plants === "heavily" || setup.plants === "mid") k.push("Planted-spec LED light");
  else k.push("Standard LED light");
  k.push(setup.plants === "heavily" || setup.co2 ? "Nutrient substrate (aqua soil)" : "Inert gravel or sand");
  k.push("Liquid test kit (ammonia, nitrite, nitrate, pH)");
  k.push("Dechlorinator / water conditioner");
  if (setup.plants === "heavily" || setup.plants === "mid") k.push("Liquid plant fertiliser");
  return k;
}

export const TIMELINE: [string, string][] = [
  ["Week 0", "Set up the tank, add substrate, plants and dechlorinated water, and start a fishless cycle."],
  ["Weeks 1–4", "Let it cycle. Test until ammonia and nitrite both read 0 and nitrate appears — never add fish before this."],
  ["Around week 4", "Add the first small group (the hardiest fish on the list), then test the water every day or two."],
  ["Week 6 onward", "Once readings stay stable, add the rest of the stock gradually over a few weeks, not all at once."],
];

export function gaugeColor(ratio: number): string {
  return ratio > 1 ? "#fca5a5" : ratio > GREEN ? "#fcd34d" : "#5eead4";
}

export function fitWord(ratio: number): string {
  return ratio < 0.55
    ? "with plenty of room to add more later"
    : ratio < 0.78
      ? "healthy, with a little room to grow"
      : "comfortably full";
}

export function whyBits(a: Answers): string[] {
  return [
    MNT_LABEL[a.maintenance] ?? a.maintenance,
    a.budget === "budget" ? "budget-friendly" : "happy to spend",
    STYLE_LABEL[a.style] ?? a.style,
    `${Math.round(a.litres)} L tank`,
  ];
}

export const LITRE_CHIPS = [30, 60, 125, 200, 350, 450] as const;

export const EXPERIENCE_OPTIONS = [
  { value: "beginner" as const, label: EXP_LABEL.beginner },
  { value: "intermediate" as const, label: EXP_LABEL.intermediate },
  { value: "advanced" as const, label: EXP_LABEL.advanced },
];

export const MAINTENANCE_OPTIONS = [
  { value: "low" as const, label: MNT_LABEL.low },
  { value: "medium" as const, label: MNT_LABEL.medium },
  { value: "high" as const, label: MNT_LABEL.high },
];

export const BUDGET_OPTIONS = [
  { value: "budget" as const, label: "Budget" },
  { value: "premium" as const, label: "Premium" },
];

export const STYLE_OPTIONS = [
  { value: "community" as const, label: STYLE_LABEL.community },
  { value: "centerpiece" as const, label: STYLE_LABEL.centerpiece },
  { value: "species" as const, label: STYLE_LABEL.species },
];

export async function applySetup(tankId: string, scaled: [string, number][]): Promise<void> {
  for (const [name, qty] of scaled) if (qty >= 1) await stockRepo.add(tankId, name, Math.round(qty));
}
