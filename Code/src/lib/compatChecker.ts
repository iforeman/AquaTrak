import { evaluate as engineEvaluate, type CompatSpecies } from "./compatibility";

export interface CheckerNote { sev: number; title: string; detail: string }
export interface CheckerResult { level: number; notes: CheckerNote[]; litres: number | null; unsure: boolean }

type CheckerFish = CompatSpecies & { minGroupSize?: number | null; maxGroupSize?: number | null; tankMinL?: number | null; warn?: string };

const LEVEL: Record<string, number> = { ok: 0, warn: 1, bad: 2 };

export const isSolitary = (f: CheckerFish): boolean => f.minGroupSize === 1 && f.maxGroupSize === 1;

export function checkerVerdict(a: CheckerFish, b: CheckerFish): CheckerResult {
  const v = engineEvaluate(a, b);
  const level = LEVEL[v.level] ?? 1;
  const notes: CheckerNote[] = [];

  (v.notes || []).forEach((n) => {
    notes.push({ sev: n.sev === 3 ? 2 : n.sev, title: n.title, detail: n.detail as string });
  });
  if (!notes.length) notes.push({ sev: level, title: v.reason, detail: v.fix || "" });

  const same = a.species === b.species;

  [a, b].forEach((f, i) => {
    if (same && i === 1) return;
    if (!same && isSolitary(f)) {
      notes.push({ sev: 1, title: f.species + " is a solitary fish",
        detail: "Keep one " + f.species + " to a tank - it will not share with its own kind." });
    } else if ((f.minGroupSize ?? 0) > 1) {
      notes.push({ sev: 0, title: f.species + " needs a group of " + f.minGroupSize + "+",
        detail: "Kept in smaller numbers they hide, lose colour and nip more - and the group " +
                "size is what drives the tank volume." });
    }
  });
  let litres: number | null = null;
  if (a.tankMinL != null && b.tankMinL != null) {
    litres = same ? Math.ceil(a.tankMinL / 5) * 5
                  : Math.ceil((Math.max(a.tankMinL, b.tankMinL) +
                               Math.min(a.tankMinL, b.tankMinL) * 0.45) / 5) * 5;
    notes.push({ sev: 0, title: "Plan for about " + litres + " litres",
      detail: same ? "That is the floor for " + a.species + "; add volume for every extra fish."
                   : a.species + " alone needs " + a.tankMinL + " L and " + b.species +
                     " needs " + b.tankMinL + " L. Together, allow roughly " + litres + " L." });
  }

  [a, b].forEach((f, i) => {
    if (same && i === 1) return;
    if (f.warn) notes.push({ sev: 3, title: "Note on " + f.species, detail: f.warn });
  });

  const ORDER: Record<number, number> = { 2: 0, 1: 1, 0: 2, 3: 3 };
  notes.sort((x, y) => (ORDER[x.sev] ?? 0) - (ORDER[y.sev] ?? 0));
  return { level, notes, litres, unsure: !!v.unsure };
}
