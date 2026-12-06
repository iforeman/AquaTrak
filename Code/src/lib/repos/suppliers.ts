import { getDb } from "../db";
import type { Supplier } from "../types";

export interface SupplierInput {
  name: string;
  address?: string | null;       // address line 1
  address_line2?: string | null; // address line 2
  postal_code?: string | null;   // postal / zip code
  city?: string | null;          // town / city
  country?: string | null;
  phone?: string | null;
  email?: string | null;         // distinct from `contact` (a name / person)
  url?: string | null;
  contact?: string | null;
  notes?: string | null;
  hidden?: boolean;
}

export const suppliersRepo = {
  async add(input: SupplierInput): Promise<Supplier> {
    const db = await getDb();
    const now = new Date().toISOString();
    const res = await db.execute(
      `INSERT INTO suppliers
         (name, address, address_line2, postal_code, city, country, phone, email,
          url, contact, notes, hidden, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        input.name,
        input.address ?? null,
        input.address_line2 ?? null,
        input.postal_code ?? null,
        input.city ?? null,
        input.country ?? null,
        input.phone ?? null,
        input.email ?? null,
        input.url ?? null,
        input.contact ?? null,
        input.notes ?? null,
        input.hidden ? 1 : 0,
        now,
        now,
      ],
    );
    const id = Number(res.lastInsertId);
    const [row] = await db.select<Supplier[]>(
      "SELECT * FROM suppliers WHERE id = $1",
      [id],
    );
    if (!row) throw new Error("Supplier was not saved");
    return row;
  },

  async update(id: number, input: SupplierInput): Promise<Supplier> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.execute(
      `UPDATE suppliers
          SET name = $1,
              address = $2,
              address_line2 = $3,
              postal_code = $4,
              city = $5,
              country = $6,
              phone = $7,
              email = $8,
              url = $9,
              contact = $10,
              notes = $11,
              hidden = COALESCE($12, hidden),
              updated_at = $13
        WHERE id = $14`,
      [
        input.name,
        input.address ?? null,
        input.address_line2 ?? null,
        input.postal_code ?? null,
        input.city ?? null,
        input.country ?? null,
        input.phone ?? null,
        input.email ?? null,
        input.url ?? null,
        input.contact ?? null,
        input.notes ?? null,
        input.hidden === undefined ? null : input.hidden ? 1 : 0,
        now,
        id,
      ],
    );
    const [row] = await db.select<Supplier[]>(
      "SELECT * FROM suppliers WHERE id = $1",
      [id],
    );
    if (!row) throw new Error("Supplier was not saved");
    return row;
  },

  async list(opts?: { includeHidden?: boolean }): Promise<Supplier[]> {
    const db = await getDb();
    const sort = "ORDER BY name COLLATE NOCASE, id";
    const sql = opts?.includeHidden
      ? `SELECT * FROM suppliers ${sort}`
      : `SELECT * FROM suppliers WHERE hidden = 0 ${sort}`;
    return db.select<Supplier[]>(sql);
  },

  async get(id: number): Promise<Supplier | undefined> {
    const db = await getDb();
    const [row] = await db.select<Supplier[]>(
      "SELECT * FROM suppliers WHERE id = $1",
      [id],
    );
    return row;
  },

  async remove(id: number): Promise<"deleted" | "hidden"> {
    const db = await getDb();
    const [countRow] = await db.select<{ n: number }[]>(
      `SELECT (SELECT COUNT(*) FROM tank_equipment WHERE supplier_id = $1)
            + (SELECT COUNT(*) FROM stock WHERE supplier_id = $1)
            + (SELECT COUNT(*) FROM plant_stock WHERE supplier_id = $1)
            + (SELECT COUNT(*) FROM tank_supplies WHERE supplier_id = $1)
            + (SELECT COUNT(*) FROM invoices WHERE supplier_id = $1) AS n`, // 35-build-01: invoices count too
      [id],
    );
    if ((countRow?.n ?? 0) > 0) {
      await db.execute(
        "UPDATE suppliers SET hidden = 1, updated_at = $1 WHERE id = $2",
        [new Date().toISOString(), id],
      );
      return "hidden";
    }
    await db.execute("DELETE FROM suppliers WHERE id = $1", [id]);
    return "deleted";
  },
};
