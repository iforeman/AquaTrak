import { getDb } from "../db";
import type { TankSupply } from "../types";

export interface SupplyInput {
  category?: string;
  product_name?: string;
  opened_date_iso?: string | null;
  expiry_date_iso?: string | null;
  price_paid?: number | null;
  notes?: string;
  supplier_id?: number | null;
  source_url?: string | null;
  expense_category_id?: number | null;
  quantity_left?: number | null;
  quantity_unit?: string | null;
  in_stock?: number | null;
}

export const suppliesRepo = {
  async add(tankId: string | null, data: SupplyInput): Promise<TankSupply> {
    const db = await getDb();
    const now = new Date().toISOString();
    const { lastInsertId } = await db.execute(
      `INSERT INTO tank_supplies
         (tank_id, category, product_name, opened_date_iso, expiry_date_iso,
          price_paid, notes, created_at, is_archived, supplier_id, source_url,
          expense_category_id, quantity_left, quantity_unit, in_stock)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,0,$9,$10,$11,$12,$13,$14)`,
      [
        tankId,
        data.category ?? "other",
        data.product_name ?? "",
        data.opened_date_iso ?? null,
        data.expiry_date_iso ?? null,
        data.price_paid ?? null,
        data.notes ?? "",
        now,
        data.supplier_id ?? null,
        data.source_url ?? null,
        data.expense_category_id ?? null,
        data.quantity_left ?? null,
        data.quantity_unit ?? null,
        data.in_stock ?? 1,
      ],
    );
    const [row] = await db.select<TankSupply[]>(
      `SELECT * FROM tank_supplies WHERE id = $1`,
      [lastInsertId],
    );
    if (!row) throw new Error("Supply was not saved");
    return row;
  },

  async listByTank(tankId: string): Promise<TankSupply[]> {
    const db = await getDb();
    return db.select<TankSupply[]>(
      `SELECT * FROM tank_supplies
        WHERE tank_id = $1 AND is_archived = 0
        ORDER BY expiry_date_iso IS NULL, expiry_date_iso ASC`,
      [tankId],
    );
  },

  async listPantry(): Promise<TankSupply[]> {
    const db = await getDb();
    return db.select<TankSupply[]>(
      `SELECT * FROM tank_supplies
        WHERE is_archived = 0
        ORDER BY expiry_date_iso IS NULL, expiry_date_iso ASC`,
    );
  },

  async get(id: number): Promise<TankSupply | undefined> {
    const db = await getDb();
    const [row] = await db.select<TankSupply[]>(
      `SELECT * FROM tank_supplies WHERE id = $1`,
      [id],
    );
    return row;
  },

  async update(id: number, data: SupplyInput): Promise<TankSupply> {
    const db = await getDb();
    await db.execute(
      `UPDATE tank_supplies SET
          category = $1, product_name = $2, opened_date_iso = $3, expiry_date_iso = $4,
          price_paid = $5, notes = $6, supplier_id = $7, source_url = $8,
          expense_category_id = $9, quantity_left = $10, quantity_unit = $11,
          in_stock = $12
        WHERE id = $13`,
      [
        data.category ?? "other",
        data.product_name ?? "",
        data.opened_date_iso ?? null,
        data.expiry_date_iso ?? null,
        data.price_paid ?? null,
        data.notes ?? "",
        data.supplier_id ?? null,
        data.source_url ?? null,
        data.expense_category_id ?? null,
        data.quantity_left ?? null,
        data.quantity_unit ?? null,
        data.in_stock ?? 1,
        id,
      ],
    );
    const [row] = await db.select<TankSupply[]>(
      `SELECT * FROM tank_supplies WHERE id = $1`,
      [id],
    );
    if (!row) throw new Error("Supply was not saved");
    return row;
  },

  async archive(id: number): Promise<void> {
    const db = await getDb();
    await db.execute(
      `UPDATE tank_supplies SET is_archived = 1 WHERE id = $1`,
      [id],
    );
  },
};
