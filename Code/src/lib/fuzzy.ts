import type { FishSpecies } from "./catalog";

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(name: string): string[] {
  return normalizeName(name).split(" ").filter((t) => t.length > 0);
}

export function tokenOverlap(a: string, b: string): number {
  const ta = new Set(tokenize(a));
  const tb = new Set(tokenize(b));
  const union = new Set([...ta, ...tb]);
  if (union.size === 0) return 1;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / union.size;
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j]! + 1, // deletion // in range: j <= n, arrays have n + 1 slots
        curr[j - 1]! + 1, // insertion // in range: 1 <= j <= n
        prev[j - 1]! + cost, // substitution // in range: 1 <= j <= n
      );
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n]!; // in range: arrays have n + 1 slots
}

export function bestCatalogMatch(name: string, catalog: FishSpecies[]): FishSpecies | null {
  const target = normalizeName(name);
  if (!target) return null;

  const norm = catalog.map((sp) => ({ sp, n: normalizeName(sp.name) }));

  for (const { sp, n } of norm) {
    if (n === target) return sp;
  }

  let bestOverlap = 0;
  let overlapHit: FishSpecies | null = null;
  for (const { sp, n } of norm) {
    const o = tokenOverlap(target, n);
    if (o > bestOverlap) {
      bestOverlap = o;
      overlapHit = sp;
    }
  }
  if (overlapHit && bestOverlap >= 0.5) return overlapHit;

  let bestDist = Infinity;
  let closeHit: FishSpecies | null = null;
  for (const { sp, n } of norm) {
    const d = levenshtein(target, n);
    if (d < bestDist) {
      bestDist = d;
      closeHit = sp;
    }
  }
  if (closeHit && bestDist <= 3) return closeHit;

  return null;
}

export function candidatePrefill(
  name: string,
  catalog: FishSpecies[],
): { species: FishSpecies; qty: number } | null {
  const species = bestCatalogMatch(name, catalog);
  return species ? { species, qty: Math.max(1, species.minGroupSize ?? 1) } : null;
}
