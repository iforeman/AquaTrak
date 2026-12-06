export const DIVISORS = { none: 5.0, lightly: 4.7, mid: 4.5, heavily: 4.3 };
export const LOW_BIOLOAD_FACTOR = 0.75;
export const JUVENILE_FACTOR = 0.6;
export const RAG_GREEN = 0.85;
export const RAG_AMBER = 1.0;

export function baseBioload(litres: number, plantLevel: keyof typeof DIVISORS): number {
  const divisor = DIVISORS[plantLevel] ?? DIVISORS.none;
  return litres / divisor;
}

export function currentBioload(items: { bioPoints: number; qty: number; juvenile?: boolean }[]): number {
  return items.reduce((total, item) => {
    const juvFactor = item.juvenile ? JUVENILE_FACTOR : 1.0;
    const lowFactor = item.bioPoints <= 2 ? LOW_BIOLOAD_FACTOR : 1.0;
    return total + (item.bioPoints * item.qty * juvFactor * lowFactor);
  }, 0);
}

export type StockStatus = 'lightly' | 'ok' | 'fully' | 'overstocked';
export function stockStatus(ratio: number): StockStatus {
  if (ratio < 0.45) return 'lightly';
  if (ratio <= RAG_GREEN) return 'ok';
  if (ratio <= RAG_AMBER) return 'fully';
  return 'overstocked';
}