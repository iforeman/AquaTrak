import { getDb, runTransaction } from "../db";
import { lineHash, type StatementLine } from "../finance/statements";

export interface FinanceRule {
  id: number;
  pattern: string;
  match: "contains" | "starts" | "regex";
  category_id: number | null;
  kind: "expense" | "income" | null;
  priority: number;
  created_at: string;
}

export interface FinanceRuleInput {
  pattern: string;
  match?: FinanceRule["match"];
  category_id: number | null;
  kind?: FinanceRule["kind"];
  priority?: number;
}

export type ImportLine = StatementLine & { category_id: number | null; skip?: boolean };

export interface StatementImport {
  id: number;
  file_name: string;
  imported_at: string;
  rows: number;
  added: number;
}

export interface CategoryBudget {
  category_id: number;
  monthly: number;
}

const RULE_FIELDS = ["pattern", "match", "category_id", "kind", "priority"] as const;

async function needRule(id: number): Promise<FinanceRule> {
  const db = await getDb();
  const [row] = await db.select<FinanceRule[]>("SELECT * FROM finance_rules WHERE id = $1", [id]);
  if (!row) throw new Error("Rule was not saved");
  return row;
}

export const financeRulesRepo = {
  async list(): Promise<FinanceRule[]> {
    const db = await getDb();
    return db.select<FinanceRule[]>("SELECT * FROM finance_rules ORDER BY priority DESC, id");
  },

  async add(input: FinanceRuleInput): Promise<FinanceRule> {
    const db = await getDb();
    const res = await db.execute(
      `INSERT INTO finance_rules (pattern, "match", category_id, kind, priority, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [input.pattern, input.match ?? "contains", input.category_id, input.kind ?? null, input.priority ?? 0,
        new Date().toISOString()],
    );
    return needRule(Number(res.lastInsertId));
  },

  async update(id: number, patch: Partial<FinanceRuleInput>): Promise<FinanceRule> {
    const db = await getDb();
    const keys = RULE_FIELDS.filter((f) => patch[f] !== undefined);
    if (keys.length) {
      await db.execute(
        `UPDATE finance_rules SET ${keys.map((k, i) => `"${k}" = $${i + 1}`).join(", ")} WHERE id = $${keys.length + 1}`,
        [...keys.map((k) => patch[k]), id],
      );
    }
    return needRule(id);
  },

  async remove(id: number): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM finance_rules WHERE id = $1", [id]);
  },
};

async function existingHashes(): Promise<Set<string>> {
  const db = await getDb();
  const rows = await db.select<{ import_hash: string }[]>(
    "SELECT import_hash FROM budget_entries WHERE import_hash IS NOT NULL",
  );
  return new Set(rows.map((r) => r.import_hash));
}

export const statementImportRepo = {
  existingHashes,

  async commit(fileName: string, lines: ImportLine[]): Promise<{ import_id: number; added: number; skipped: number }> {
    const booked = await existingHashes();
    const keep = lines.filter((l) => l.skip === false || (!l.skip && !booked.has(lineHash(l))));
    const now = new Date().toISOString();
    await runTransaction([
      {
        sql: "INSERT INTO statement_imports (file_name, imported_at, rows, added) VALUES ($1, $2, $3, $4)",
        params: [fileName, now, lines.length, keep.length],
      },
      ...keep.map((l) => ({
        sql: `INSERT INTO budget_entries
                (kind, line, label, unit_price, quantity, date_iso, category_id, import_id, import_hash, created_at)
              VALUES ($1, 'other', $2, $3, 1, $4, $5, (SELECT MAX(id) FROM statement_imports), $6, $7)`,
        params: [l.amount < 0 ? "expense" : "income", l.description, Math.abs(l.amount), l.date_iso, l.category_id,
          lineHash(l), now],
      })),
    ]);
    const db = await getDb();
    const [row] = await db.select<{ id: number }[]>(
      "SELECT id FROM statement_imports WHERE imported_at = $1 ORDER BY id DESC LIMIT 1",
      [now],
    );
    if (!row) throw new Error("Import was not saved");
    return { import_id: row.id, added: keep.length, skipped: lines.length - keep.length };
  },

  async list(): Promise<StatementImport[]> {
    const db = await getDb();
    return db.select<StatementImport[]>("SELECT * FROM statement_imports ORDER BY id DESC");
  },

  async undo(id: number): Promise<void> {
    await runTransaction([
      { sql: "DELETE FROM budget_entries WHERE import_id = $1", params: [id] },
      { sql: "DELETE FROM statement_imports WHERE id = $1", params: [id] },
    ]);
  },
};

export const categoryBudgetsRepo = {
  async list(): Promise<CategoryBudget[]> {
    const db = await getDb();
    return db.select<CategoryBudget[]>("SELECT category_id, monthly FROM category_budgets ORDER BY category_id");
  },

  async set(categoryId: number, monthly: number | null): Promise<void> {
    if (monthly !== null && !(monthly >= 0)) throw new Error("A budget cannot be negative");
    const db = await getDb();
    if (monthly === null) {
      await db.execute("DELETE FROM category_budgets WHERE category_id = $1", [categoryId]);
    } else {
      await db.execute("INSERT OR REPLACE INTO category_budgets (category_id, monthly) VALUES ($1, $2)", [
        categoryId,
        monthly,
      ]);
    }
  },
};
