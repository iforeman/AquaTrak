import { getDb } from "./db";

export function statements(sql: string): string[] {
  return sql
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("--") && l !== "BEGIN;" && l !== "COMMIT;");
}

async function run(sql: string, onProgress?: (done: number, total: number) => void): Promise<number> {
  const db = await getDb();
  const list = statements(sql);
  for (let i = 0; i < list.length; i++) {
    await db.execute(list[i]!, []); // in range: i < list.length
    if (onProgress && (i % 50 === 0 || i === list.length - 1)) onProgress(i + 1, list.length);
  }
  return list.length;
}

export async function clearSampleData(onProgress?: (done: number, total: number) => void): Promise<number> {
  const { default: sql } = await import("../../scripts/seed/clear-sample.sql?raw");
  return run(sql, onProgress);
}

export async function loadSampleData(onProgress?: (done: number, total: number) => void): Promise<number> {
  const { default: sql } = await import("../../scripts/seed/sample.sql?raw");
  const n = await run(sql, onProgress);
  const { default: breeding } = await import("../../scripts/seed/sample-breeding.sql?raw");
  return n + (await run(breeding));
}

export async function sampleTankCount(): Promise<number> {
  const db = await getDb();
  const [r] = await db.select<{ n: number }[]>("SELECT COUNT(*) AS n FROM tanks WHERE id LIKE 'seed-%'", []);
  return r?.n ?? 0;
}
