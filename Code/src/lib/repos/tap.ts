import { getDb } from "../db";
import type { TapKind, TapReading } from "../types";
import { localIsoDate } from '../money';

export interface TapReadingInput {
  date_iso?: string;
  ammonia: number | null;
  nitrite: number | null;
  nitrate: number | null;
  ph: number | null;
  kh: number | null;
  gh: number | null;
}

export const tapRepo = {
  async add(kind: TapKind, values: TapReadingInput): Promise<TapReading> {
    const db = await getDb();
    const now = new Date().toISOString();
    const dateIso = values.date_iso ?? localIsoDate();

    const { lastInsertId } = await db.execute(
      `INSERT INTO tap_readings
         (kind, date_iso, ammonia, nitrite, nitrate, ph, kh, gh, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        kind,
        dateIso,
        values.ammonia,
        values.nitrite,
        values.nitrate,
        values.ph,
        values.kh,
        values.gh,
        now,
      ],
    );

    const [row] = await db.select<TapReading[]>(
      "SELECT * FROM tap_readings WHERE id = $1",
      [lastInsertId],
    );
    if (!row) throw new Error("Tap reading was not saved");
    return row;
  },

  async latest(kind: TapKind): Promise<TapReading | undefined> {
    const db = await getDb();
    const [row] = await db.select<TapReading[]>(
      "SELECT * FROM tap_readings WHERE kind = $1 ORDER BY created_at DESC, id DESC LIMIT 1",
      [kind],
    );
    return row;
  },
};

export interface TapSnapshot {
  ph: number | null;
  ammonia: number | null;
}

export function compareTap(fresh: TapSnapshot, aged: TapSnapshot): string[] {
  const notes: string[] = [];

  if (fresh.ph != null && aged.ph != null) {
    const drift = Math.abs(aged.ph - fresh.ph);
    if (drift > 0.3) {
      notes.push(
        `pH drifted ${drift.toFixed(2)} over 24h (${fresh.ph.toFixed(1)} → ${aged.ph.toFixed(1)}) — the tap is unstable, buffer or condition it.`,
      );
    }
  }

  const freshNh3 = fresh.ammonia ?? 0, agedNh3 = aged.ammonia ?? 0;
  if (freshNh3 > 0) {
    notes.push(
      `Ammonia ${freshNh3.toFixed(2)} ppm straight from the tap — your supply may use chloramine; use a conditioner that treats chloramine and binds ammonia.`,
    );
  } else if (agedNh3 > 0) {
    notes.push(
      `Ammonia ${agedNh3.toFixed(2)} ppm appeared after 24 h — check the container is clean and retest before using aged water.`,
    );
  }
  return notes;
}
