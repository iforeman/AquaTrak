const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function weekStart(d: Date): number {
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0 … Sunday = 6
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
}

export function weeklyStreak(careDoneDates: string[], now: Date): number {
  const weeks = new Set(careDoneDates.filter(Boolean).map((iso) => weekStart(new Date(iso))));
  let week = weekStart(now);
  if (!weeks.has(week)) week -= WEEK_MS;
  let count = 0;
  while (weeks.has(week)) {
    count++;
    week -= WEEK_MS;
  }
  return count;
}
