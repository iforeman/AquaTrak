import { getDb } from "../db";
import type {
  ExpenseCategory,
  Removal,
  RemovalReason,
  RemovableDomain,
} from "../types";

export const expenseCategoriesRepo = {
  async list(): Promise<ExpenseCategory[]> {
    const db = await getDb();
    return db.select<ExpenseCategory[]>(
      "SELECT * FROM expense_categories ORDER BY sort, name COLLATE NOCASE",
    );
  },

  async get(id: number): Promise<ExpenseCategory | undefined> {
    const db = await getDb();
    const [row] = await db.select<ExpenseCategory[]>(
      "SELECT * FROM expense_categories WHERE id = $1",
      [id],
    );
    return row;
  },

  async add(name: string): Promise<ExpenseCategory> {
    const db = await getDb();
    const res = await db.execute(
      `INSERT INTO expense_categories (name, sort)
       VALUES ($1, (SELECT COALESCE(MAX(sort), 0) + 1 FROM expense_categories))`,
      [name],
    );
    const id = Number(res.lastInsertId);
    const [row] = await db.select<ExpenseCategory[]>(
      "SELECT * FROM expense_categories WHERE id = $1",
      [id],
    );
    if (!row) throw new Error("Expense category was not saved");
    return row;
  },

  async remove(id: number): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM expense_categories WHERE id = $1", [id]);
  },
};

export const removalReasonsRepo = {
  async list(appliesTo?: RemovableDomain): Promise<RemovalReason[]> {
    const db = await getDb();
    if (appliesTo) {
      return db.select<RemovalReason[]>(
        "SELECT * FROM removal_reasons WHERE applies_to = $1 ORDER BY sort, name COLLATE NOCASE",
        [appliesTo],
      );
    }
    return db.select<RemovalReason[]>(
      "SELECT * FROM removal_reasons ORDER BY applies_to, sort, name COLLATE NOCASE",
    );
  },

  async get(id: number): Promise<RemovalReason | undefined> {
    const db = await getDb();
    const [row] = await db.select<RemovalReason[]>(
      "SELECT * FROM removal_reasons WHERE id = $1",
      [id],
    );
    return row;
  },

  async add(appliesTo: RemovableDomain, name: string): Promise<RemovalReason> {
    const db = await getDb();
    const res = await db.execute(
      `INSERT INTO removal_reasons (applies_to, name, sort)
         VALUES ($1, $2, (SELECT COALESCE(MAX(sort), 0) + 1 FROM removal_reasons))`,
      [appliesTo, name],
    );
    const id = Number(res.lastInsertId);
    const [row] = await db.select<RemovalReason[]>(
      "SELECT * FROM removal_reasons WHERE id = $1",
      [id],
    );
    if (!row) throw new Error("Removal reason was not saved");
    return row;
  },

  async remove(id: number): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM removal_reasons WHERE id = $1", [id]);
  },
};

export interface RemovalInput {
  tank_id?: string | null;
  item_type: RemovableDomain;
  item_ref?: string | null;
  name?: string | null;
  quantity?: number;
  reason_id?: number | null;
  note?: string | null;
  removed_iso?: string;
}

export interface RemovalsFilter {
  tank_id?: string;
  item_type?: RemovableDomain;
  limit?: number;
}

export const removalsRepo = {
  async add(input: RemovalInput): Promise<Removal> {
    const db = await getDb();
    const now = new Date().toISOString();
    const res = await db.execute(
      `INSERT INTO removals
         (tank_id, item_type, item_ref, name, quantity, reason_id, note, removed_iso, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        input.tank_id ?? null,
        input.item_type,
        input.item_ref ?? null,
        input.name ?? null,
        input.quantity ?? 1,
        input.reason_id ?? null,
        input.note ?? null,
        input.removed_iso ?? now,
        now,
      ],
    );
    const id = Number(res.lastInsertId);
    const [row] = await db.select<Removal[]>(
      "SELECT * FROM removals WHERE id = $1",
      [id],
    );
    if (!row) throw new Error("Removal was not saved");
    return row;
  },

  async list(filter?: RemovalsFilter): Promise<Removal[]> {
    const db = await getDb();
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (filter?.tank_id !== undefined) {
      params.push(filter.tank_id);
      clauses.push(`tank_id = $${params.length}`);
    }
    if (filter?.item_type) {
      params.push(filter.item_type);
      clauses.push(`item_type = $${params.length}`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    if (filter?.limit) {
      params.push(filter.limit);
      const limit = `LIMIT $${params.length}`;
      return db.select<Removal[]>(
        `SELECT * FROM removals ${where} ORDER BY removed_iso DESC, id DESC ${limit}`,
        params,
      );
    }
    return db.select<Removal[]>(
      `SELECT * FROM removals ${where} ORDER BY removed_iso DESC, id DESC`,
      params.length ? params : undefined,
    );
  },

  async get(id: number): Promise<Removal | undefined> {
    const db = await getDb();
    const [row] = await db.select<Removal[]>(
      "SELECT * FROM removals WHERE id = $1",
      [id],
    );
    return row;
  },

  async remove(id: number): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM removals WHERE id = $1", [id]);
  },
};
