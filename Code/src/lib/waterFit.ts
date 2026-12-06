export interface FitRow {
  name: string;
  min: number;
  max: number;
  fits: boolean;
}

export interface FitSpecies {
  name: string;
  min: number | null;
  max: number | null;
}

export function fitRows(
  species: FitSpecies[],
  value: number | null,
): FitRow[] {
  const out: FitRow[] = [];
  for (const s of species) {
    if (s.min == null || s.max == null) continue;
    const fits = value == null || (s.min <= value && value <= s.max);
    out.push({ name: s.name, min: s.min, max: s.max, fits });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
