import { getDb } from "../db";

export const settingsRepo = {
  async get(key: string, fallback: string): Promise<string> {
    const db = await getDb();
    const [row] = await db.select<{ value: string }[]>(
      "SELECT value FROM settings WHERE key = $1",
      [key],
    );
    return row ? row.value : fallback;
  },

  async set(key: string, value: string): Promise<void> {
    const db = await getDb();
    await db.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ($1, $2)", [key, value]);
  },
};
