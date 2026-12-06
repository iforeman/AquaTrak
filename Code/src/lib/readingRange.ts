export type ReadingRange = 'all' | 'week' | 'month';

const RANGE_DAYS: Record<Exclude<ReadingRange, 'all'>, number> = {
  week: 7,
  month: 30,
};

export function filterByRange<T extends { date_iso: string }>(
  readings: T[],
  range: ReadingRange,
  now: Date,
): T[] {
  if (range === 'all') return readings;
  const cutoffMs = new Date(now).getTime() - RANGE_DAYS[range] * 24 * 60 * 60 * 1000;
  return readings.filter((r) => new Date(r.date_iso).getTime() >= cutoffMs);
}

export function averages(
  readings: readonly object[], // a full WaterReading or a slim trend row
  params: string[],
): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const p of params) {
    const values = readings
      .map((r) => (r as unknown as Record<string, unknown>)[p])
      .filter((v): v is number => typeof v === "number");
    out[p] = values.length
      ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100
      : null;
  }
  return out;
}
