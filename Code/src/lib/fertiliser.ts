// Pure fertiliser (nutrient) dose math, ported from Nyagua 5.2.2's

import {
  COMPOUNDS,
  METHOD_PARAMS,
  PARAM_ELEMENTS,
  ELEMENTS,
  CU_TOXIC_PPM,
  M_TARGET,
  M_RESULT,
  M_PPS,
  M_PMDD,
  type Compound,
  type Element,
} from "./fertiliserData";

export function compound(formula: string): Compound {
  const found = COMPOUNDS.find((c) => c.formula === formula);
  if (!found) throw new Error(`Unknown formula: ${formula}`);
  return found;
}

export interface Setup {
  formula: string;
  litres: number;
  form: "powder" | "solution";
  solutionMl: number;
  doseMl: number;
}

export function ratio(s: Setup): number {
  if (s.form === "powder") return 1;
  return s.doseMl > 0 ? s.solutionMl / s.doseMl : NaN;
}

export function methodTarget(formula: string, method: number): number | null {
  if (method === M_TARGET || method === M_RESULT) return null;
  return METHOD_PARAMS[compound(formula).target]?.[method]?.[0] ?? null;
}

export function amountToDissolve(s: Setup, targetPpm: number): number {
  const c = compound(s.formula);
  return (targetPpm / c.k[c.target]!) * s.litres * ratio(s);
}

export function elementsAdded(s: Setup, mg: number): Record<Element, number> {
  const c = compound(s.formula);
  const dil = s.litres * ratio(s);
  const out = {} as Record<Element, number>;
  for (const e of ELEMENTS) out[e] = (mg * (c.k[e] ?? 0)) / dil;
  return out;
}

export function isSoluble(s: Setup, mg: number): boolean {
  if (s.form === "powder") return true;
  return mg / s.solutionMl < compound(s.formula).solubility;
}

export function formatMg(mg: number): string {
  if (mg < 1000) return `${mg.toFixed(2)} mg`;
  return `${(mg / 1000).toFixed(2)} g`;
}

export function hints(formula: string, added: Record<Element, number>): string[] {
  const out: string[] = [];
  const cu = added.Cu;
  if (cu > CU_TOXIC_PPM) {
    out.push(
      `Warning: toxic copper concentration. Overdosed ${Math.trunc((cu / CU_TOXIC_PPM) * 100)}%`,
    );
  }
  if (formula.includes("EDDHA")) out.push("EDDHA will tint the water red at even moderate doses.");
  if (formula.includes("K3PO4")) out.push("K3PO4 in solution tends to raise pH.");
  return out;
}

export type Range = "low" | "ok" | "high";

export function rangeOf(element: Element, value: number, method: number): Range {
  if (!PARAM_ELEMENTS.includes(element)) return "ok";
  const band = METHOD_PARAMS[element]?.[method];
  if (!band) return "ok";
  if (value < band[1]) return "low";
  if (value > band[2]) return "high";
  return "ok";
}

export interface PlanInput {
  setup: Setup;
  targetPpm: number;
  method: number;
  doseEveryDays: number;
  delayDays: number;
  waterChangeDays: number;
}

function dosesBetween(plan: Omit<PlanInput, "setup" | "targetPpm">): number {
  if (plan.method === M_PPS) return 1;
  if (plan.method === M_PMDD) {
    return Math.max(1, (plan.waterChangeDays - plan.delayDays) / (plan.doseEveryDays * 7));
  }
  return Math.max(1, (plan.waterChangeDays - plan.delayDays) / plan.doseEveryDays);
}

export function planTotals(plans: PlanInput[]): Record<Element, number> {
  const out = {} as Record<Element, number>;
  for (const e of ELEMENTS) out[e] = 0;
  for (const plan of plans) {
    const mg = amountToDissolve(plan.setup, plan.targetPpm);
    const added = elementsAdded(plan.setup, mg);
    const n = dosesBetween(plan);
    for (const e of ELEMENTS) out[e] += added[e] * n;
  }
  return out;
}

export function planError(every: number, delay: number, wc: number): string | null {
  if (every < 1) return "Dose interval can't be zero.";
  if (wc < every) return "Water change interval should be greater than dose interval.";
  if (delay > wc - every) return "Delay is too big for these intervals.";
  return null;
}
