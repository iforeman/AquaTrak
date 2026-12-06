import { getDb, runTransaction, type Stmt } from "@/lib/db";
import { tables, TableNames } from "@/lib/types";

export async function exportAll(): Promise<Record<string, any[]>> {
  const result: Record<string, any[]> = {};
  const db = await getDb();
  
  const tableNames = Object.values(tables) as TableNames[];
  
  for (const tableName of tableNames) {
    try {
      const rows: any[] = await db.select(`SELECT * FROM ${tableName}`);
      result[tableName] = rows;
    } catch (error) {
      throw new Error(`Export failed for table ${tableName}: ${error}`);
    }
  }
  
  return result;
}

export async function importAll(json: Record<string, any[]>): Promise<void> {
  const db = await getDb();
  const validTableNames = Object.values(tables) as TableNames[];
  const jsonTableNames = Object.keys(json);
  
  for (const tableName of jsonTableNames) {
    if (!validTableNames.includes(tableName as TableNames)) {
      throw new Error(`Invalid table name in import: ${tableName}`);
    }
  }
  
  const stmts: Stmt[] = [];
  for (const tableName of jsonTableNames) stmts.push({ sql: `DELETE FROM ${tableName}` });
  for (const [tableName, rows] of Object.entries(json)) {
    if (rows.length === 0) continue;
    const schemaCols = new Set(
      (await db.select<{ name: string }[]>(`PRAGMA table_info(${tableName})`)).map(c => c.name)
    );
    const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    for (const col of columns) {
      if (!schemaCols.has(col)) throw new Error(`Invalid column in import: ${tableName}.${col}`);
    }
    const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
    const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders})`;
    for (const row of rows) stmts.push({ sql, params: columns.map(col => row[col] ?? null) });
  }
  await runTransaction(stmts);
}

export interface SettingsExport {
  app: string;
  kind: string;
  rows: { key: string; value: string }[];
}

export async function exportSettings(): Promise<SettingsExport> {
  const db = await getDb();
  const rows = await db.select<{ key: string; value: string }[]>(
    "SELECT key, value FROM settings",
  );
  return { app: "AquaTrak", kind: "settings", rows };
}

const LEGACY_APP = "AquaTrakV2";

export async function importSettings(
  json: { app?: unknown; kind?: unknown; rows?: { key: string; value: string }[] | null } = {},
): Promise<number> {
  if ((json.app !== "AquaTrak" && json.app !== LEGACY_APP) || json.kind !== "settings") {
    throw new Error("Not an AquaTrak settings file");
  }
  const rows = json.rows ?? [];
  if (!Array.isArray(rows) || rows.some((r) => typeof r?.key !== "string" || typeof r?.value !== "string")) {
    throw new Error("Not an AquaTrak settings file");
  }
  const stmts: Stmt[] = rows.map((r) => ({
    sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ($1, $2)",
    params: [r.key, r.value],
  }));
  await runTransaction(stmts);
  return rows.length;
}

export async function compact(): Promise<{ before: number; after: number }> {
  const db = await getDb();
  const size = async () => {
    const page_count = (await db.select<{ page_count: number }[]>("PRAGMA page_count"))[0]?.page_count ?? 0;
    const page_size = (await db.select<{ page_size: number }[]>("PRAGMA page_size"))[0]?.page_size ?? 0;
    return page_count * page_size;
  };
  const before = await size();
  await db.execute("VACUUM");
  const after = await size();
  return { before, after };
}
