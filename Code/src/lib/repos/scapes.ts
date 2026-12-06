import { getDb } from "../db";
import type { ScapeItem } from "../scape";

export function parseScape(json: string): ScapeItem[] {
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is ScapeItem =>
        typeof i?.id === "string" &&
        ["rock", "wood", "plant"].includes(i.t) &&
        Number.isFinite(i.x) &&
        [0, 1, 2].includes(i.layer) &&
        Number.isFinite(i.s) &&
        i.s > 0,
    );
  } catch {
    return [];
  }
}

export const scapesRepo = {
  async load(tankId: string): Promise<ScapeItem[] | null> {
    const db = await getDb();
    const [row] = await db.select<{ json: string }[]>(
      "SELECT json FROM scapes WHERE tank_id = $1",
      [tankId],
    );
    return row ? parseScape(row.json) : null;
  },

  async save(tankId: string, items: ScapeItem[]): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.execute(
      `INSERT OR REPLACE INTO scapes (tank_id, json, updated_at)
       VALUES ($1, $2, $3)`,
      [tankId, JSON.stringify(items), now],
    );
  },
};

export function debouncedSave(save = scapesRepo.save, ms = 400) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: [string, ScapeItem[]] | undefined;
  const flush = () => {
    clearTimeout(timer);
    const job = pending;
    pending = undefined;
    if (job) void save(...job).catch((e) => console.error("Failed to save scape:", e));
  };
  return {
    schedule(tankId: string, items: ScapeItem[]) {
      pending = [tankId, items];
      clearTimeout(timer);
      timer = setTimeout(flush, ms);
    },
    flush,
  };
}
