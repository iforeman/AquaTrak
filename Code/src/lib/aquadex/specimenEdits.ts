import type { Specimen, Range } from "./specimen";

export const EDIT_TEXT = ["name", "binomial", "family", "diet", "habitat", "appearance", "placement", "lighting", "growthRate"] as const;
export const EDIT_NUM = ["maxSizeCm", "groupMin", "minTankL"] as const;
export const EDIT_RANGE = ["ph", "tempC", "gh", "kh", "sg"] as const;
export const TEMPERAMENTS = ["Peaceful", "Semi-Aggressive", "Aggressive"] as const;
export const EASES = ["Beginner", "Intermediate", "Advanced", "Expert"] as const;

type TextKey = (typeof EDIT_TEXT)[number];
type NumKey = (typeof EDIT_NUM)[number];
type RangeKey = (typeof EDIT_RANGE)[number];

export type SpecimenEdits = Partial<
  Record<TextKey, string | null> &
    Record<NumKey, number | null> &
    Record<RangeKey, Range> & {
      temperamentLabel: Specimen["temperamentLabel"];
      easeLabel: Specimen["easeLabel"];
      notes: string;
    }
>;

const CARE_STARS = { Beginner: 1, Intermediate: 2, Advanced: 3, Expert: 4 } as const;
const TEMPERAMENT_STARS = { Peaceful: 1, "Semi-Aggressive": 2, Aggressive: 3 } as const;
export const NOTES_ID = "sec-my-notes";

export function applyEdits(s: Specimen, e: SpecimenEdits | null | undefined): Specimen {
  if (!e || !Object.keys(e).length) return s;
  const out: Specimen = { ...s };
  for (const k of EDIT_TEXT) if (k in e) (out as unknown as Record<string, unknown>)[k] = e[k] ?? null;
  for (const k of EDIT_NUM) if (k in e) out[k] = e[k] ?? null;
  for (const k of EDIT_RANGE) if (k in e) out[k] = e[k] ?? null;
  if (out.name === null) out.name = s.name; // a name is never cleared
  if (out.binomial === null) out.binomial = s.binomial;
  if ("temperamentLabel" in e) {
    out.temperamentLabel = e.temperamentLabel ?? null;
    out.temperamentStars = out.temperamentLabel ? TEMPERAMENT_STARS[out.temperamentLabel] : null;
  }
  if ("easeLabel" in e) {
    out.easeLabel = e.easeLabel ?? null;
    out.careStars = out.easeLabel ? CARE_STARS[out.easeLabel] : null;
  }
  if (e.notes?.trim()) out.texts = [...s.texts, { id: NOTES_ID, title: "My notes", body: e.notes.trim() }];
  return out;
}

export type EditDraft = Record<TextKey | NumKey | "temperamentLabel" | "easeLabel" | "notes", string> &
  Record<`${RangeKey}Min` | `${RangeKey}Max`, string>;

const str = (v: unknown) => (v == null ? "" : String(v));

export function draftOf(s: Specimen, notes = ""): EditDraft {
  const d = { temperamentLabel: str(s.temperamentLabel), easeLabel: str(s.easeLabel), notes } as EditDraft;
  for (const k of EDIT_TEXT) d[k] = str(s[k]);
  for (const k of EDIT_NUM) d[k] = str(s[k]);
  for (const k of EDIT_RANGE) {
    d[`${k}Min`] = str(s[k]?.min);
    d[`${k}Max`] = str(s[k]?.max);
  }
  return d;
}

const num = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const sameRange = (a: Range, b: Range) => (a == null ? b == null : b != null && a.min === b.min && a.max === b.max);

export function diffEdits(base: Specimen, d: EditDraft): { edits: SpecimenEdits; errors: string[] } {
  const edits: SpecimenEdits = {};
  const errors: string[] = [];
  for (const k of EDIT_TEXT) {
    const v = d[k].trim() || null;
    if (v !== (base[k] ?? null)) (edits as Record<string, unknown>)[k] = v;
  }
  if (!d.name.trim()) errors.push("Give it a name.");
  for (const k of EDIT_NUM) {
    const v = num(d[k]);
    if (v !== (base[k] ?? null)) edits[k] = v;
  }
  for (const k of EDIT_RANGE) {
    const lo = num(d[`${k}Min`]), hi = num(d[`${k}Max`]);
    if ((lo == null) !== (hi == null)) { errors.push(`${RANGE_LABEL[k]}: fill in both ends, or neither.`); continue; }
    if (lo != null && hi != null && lo > hi) { errors.push(`${RANGE_LABEL[k]}: the minimum is above the maximum.`); continue; }
    const r: Range = lo == null || hi == null ? null : { min: lo, max: hi };
    if (!sameRange(r, base[k])) edits[k] = r;
  }
  const t = (d.temperamentLabel || null) as Specimen["temperamentLabel"];
  if (t !== base.temperamentLabel) edits.temperamentLabel = t;
  const e = (d.easeLabel || null) as Specimen["easeLabel"];
  if (e !== base.easeLabel) edits.easeLabel = e;
  if (d.notes.trim()) edits.notes = d.notes.trim();
  return { edits, errors };
}

export const RANGE_LABEL: Record<RangeKey, string> = {
  ph: "pH",
  tempC: "Temperature (°C)",
  gh: "GH (°dGH)",
  kh: "KH (°dKH)",
  sg: "Specific gravity",
};

export const FIELD_LABEL: Record<TextKey | NumKey, string> = {
  name: "Name",
  binomial: "Scientific name",
  family: "Family",
  diet: "Diet",
  habitat: "Habitat / origin",
  appearance: "Appearance",
  placement: "Placement",
  lighting: "Light",
  growthRate: "Growth",
  maxSizeCm: "Max size (cm)",
  groupMin: "Group of at least",
  minTankL: "Minimum tank (litres)",
};
