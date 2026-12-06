import { getDb, runTransaction } from "../db";
import { ledgerRepo } from "./ledger";
import { isInvertebrate } from "../catalog";
import type { BudgetRow } from "../budget";

export interface BudgetItem {
  id: number;
  designation: string;
  category_id: number | null;
  unit_price: number | null;
  hidden: number; // INTEGER-boolean
}

export interface BudgetEntry {
  id: number;
  kind: "expense" | "income";
  line: string;
  item_id: number | null;
  label: string;
  category_id: number | null;
  supplier_id: number | null;
  customer_id: number | null; // 35-build-01
  invoice_id: number | null; // 35-build-01: set when booked by a paid invoice
  tank_id: string | null; // null = all tanks
  unit_price: number;
  quantity: number;
  date_iso: string;
  notes: string | null;
  created_at: string;
  breeding_project_id: string | null; // 36-breed-01
}

export type BudgetItemInput = {
  designation: string;
  category_id?: number | null;
  unit_price?: number | null;
  hidden?: number; // INTEGER-boolean; defaults to 0 (visible)
};
export type BudgetEntryInput = {
  kind: "expense" | "income";
  line: string;
  item_id?: number | null;
  label: string;
  category_id?: number | null;
  supplier_id?: number | null;
  customer_id?: number | null; // 35-build-01
  invoice_id?: number | null; // 35-build-01
  breeding_project_id?: string | null; // 36-breed-01
  tank_id?: string | null; // null/undefined = all tanks
  unit_price: number;
  quantity?: number; // defaults to 1
  date_iso: string;
  notes?: string | null;
};

interface EntryRaw {
  id: number;
  kind: "expense" | "income";
  line: string;
  label: string;
  unit_price: number;
  quantity: number;
  date_iso: string;
  tank_id: string | null;
  supplier_id: number | null;
  customer_id: number | null;
  category_id: number | null;
  category: string | null;
}
interface StockRaw {
  tank_id: string;
  fish_id: string;
  qty: number;
  unit_cost: number;
  purchased_iso: string | null;
  supplier_id: number | null;
}
interface PlantRaw {
  tank_id: string;
  plant_id: string;
  qty: number;
  unit_cost: number;
  purchased_iso: string | null;
  supplier_id: number | null;
}
interface EquipRaw {
  tank_id: string | null;
  name: string;
  price_paid: number;
  purchase_date_iso: string | null;
  supplier_id: number | null;
}
interface SupplyRaw {
  tank_id: string | null;
  product_name: string;
  price_paid: number;
  created_at: string;
  supplier_id: number | null;
}
interface TankRaw {
  id: string;
  name: string;
  price: number;
  setup_date: string | null;
  created_at: string;
}

const blankCategory = (name: string | null | undefined): string =>
  name && name.trim() !== "" ? name : "Other";

function entryToRow(r: EntryRaw): BudgetRow {
  return {
    id: r.id,
    kind: r.kind,
    line: r.line,
    label: r.label,
    category: blankCategory(r.category),
    unitPrice: r.unit_price,
    quantity: r.quantity,
    dateIso: r.date_iso,
    tankId: r.tank_id,
    supplierId: r.supplier_id,
    customerId: r.customer_id,
    categoryId: r.category_id,
  };
}
function stockToRow(r: StockRaw): BudgetRow {
  return {
    kind: "expense",
    line: isInvertebrate(r.fish_id) ? "invert" : "fish",
    label: r.fish_id,
    category: "Livestock",
    unitPrice: r.unit_cost,
    quantity: r.qty,
    dateIso: r.purchased_iso ?? "",
    tankId: r.tank_id,
    supplierId: r.supplier_id,
  };
}
function plantToRow(r: PlantRaw): BudgetRow {
  return {
    kind: "expense",
    line: "plant",
    label: r.plant_id,
    category: "Plants",
    unitPrice: r.unit_cost,
    quantity: r.qty,
    dateIso: r.purchased_iso ?? "",
    tankId: r.tank_id,
    supplierId: r.supplier_id,
  };
}
function equipToRow(r: EquipRaw): BudgetRow {
  return {
    kind: "expense",
    line: "equipment",
    label: r.name,
    category: "Equipment",
    unitPrice: r.price_paid,
    quantity: 1,
    dateIso: r.purchase_date_iso ?? "",
    tankId: r.tank_id,
    supplierId: r.supplier_id,
  };
}
function supplyToRow(r: SupplyRaw): BudgetRow {
  return {
    kind: "expense",
    line: "other",
    label: r.product_name,
    category: "Other",
    unitPrice: r.price_paid,
    quantity: 1,
    dateIso: r.created_at,
    tankId: r.tank_id,
    supplierId: r.supplier_id,
  };
}
function tankToRow(r: TankRaw): BudgetRow {
  return {
    kind: "expense",
    line: "tank",
    label: r.name,
    category: "Equipment",
    unitPrice: r.price,
    quantity: 1,
    dateIso: r.setup_date ?? r.created_at,
    tankId: r.id,
  };
}

export const budgetRepo = {
  async listItems(): Promise<BudgetItem[]> {
    const db = await getDb();
    return db.select<BudgetItem[]>(
      "SELECT * FROM budget_items WHERE hidden = 0 ORDER BY designation COLLATE NOCASE",
    );
  },

  async addItem(input: BudgetItemInput): Promise<BudgetItem> {
    const db = await getDb();
    const res = await db.execute(
      `INSERT INTO budget_items (designation, category_id, unit_price, hidden)
       VALUES ($1, $2, $3, $4)`,
      [
        input.designation,
        input.category_id ?? null,
        input.unit_price ?? null,
        input.hidden ?? 0,
      ],
    );
    const id = Number(res.lastInsertId);
    const [row] = await db.select<BudgetItem[]>(
      "SELECT * FROM budget_items WHERE id = $1",
      [id],
    );
    if (!row) throw new Error("Budget item was not saved");
    return row;
  },

  async listEntries(): Promise<BudgetEntry[]> {
    const db = await getDb();
    return db.select<BudgetEntry[]>(
      "SELECT * FROM budget_entries ORDER BY date_iso DESC, id DESC",
    );
  },

  async addEntry(input: BudgetEntryInput): Promise<BudgetEntry> {
    const db = await getDb();
    const now = new Date().toISOString();
    const res = await db.execute(
      `INSERT INTO budget_entries
         (kind, line, item_id, label, category_id, supplier_id, tank_id,
          unit_price, quantity, date_iso, notes, created_at, customer_id, invoice_id, breeding_project_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
      [
        input.kind,
        input.line,
        input.item_id ?? null,
        input.label,
        input.category_id ?? null,
        input.supplier_id ?? null,
        input.tank_id ?? null,
        input.unit_price,
        input.quantity ?? 1,
        input.date_iso,
        input.notes ?? null,
        now,
        input.customer_id ?? null,
        input.invoice_id ?? null,
        input.breeding_project_id || null,
      ],
    );
    const id = Number(res.lastInsertId);
    const [row] = await db.select<BudgetEntry[]>(
      "SELECT * FROM budget_entries WHERE id = $1",
      [id],
    );
    if (!row) throw new Error("Budget entry was not saved");

    if (row.tank_id) {
      await ledgerRepo.add(row.tank_id, {
        event_type: row.kind,
        title: `${row.label}: ${row.quantity} × ${row.unit_price}`,
        subtitle: null,
        occurred_at: row.date_iso,
        payload_json: null,
        photo_path: null,
        note: row.notes,
        source_type: "budget_entries",
        source_id: String(id),
      });
    }

    return row;
  },

  async removeEntry(id: number): Promise<void> {
    await runTransaction([
      {
        sql: "DELETE FROM tank_ledger_events WHERE source_type = 'budget_entries' AND source_id = $1",
        params: [String(id)],
      },
      { sql: "DELETE FROM budget_entries WHERE id = $1", params: [id] },
    ]);
  },

  async allRows(): Promise<BudgetRow[]> {
    const db = await getDb();

    const entries = (
      await db.select<EntryRaw[]>(
        `SELECT e.id, e.kind, e.line, e.label, e.unit_price, e.quantity, e.date_iso, e.tank_id,
                e.supplier_id, e.customer_id, e.category_id, ec.name AS category
         FROM budget_entries e
         LEFT JOIN expense_categories ec ON ec.id = e.category_id`,
      )
    ).map(entryToRow);

    const fish = (
      await db.select<StockRaw[]>(
        "SELECT tank_id, fish_id, qty, unit_cost, purchased_iso, supplier_id FROM stock WHERE unit_cost IS NOT NULL",
      )
    ).map(stockToRow);

    const plants = (
      await db.select<PlantRaw[]>(
        "SELECT tank_id, plant_id, qty, unit_cost, purchased_iso, supplier_id FROM plant_stock WHERE unit_cost IS NOT NULL",
      )
    ).map(plantToRow);

    const equipment = (
      await db.select<EquipRaw[]>(
        "SELECT tank_id, name, price_paid, purchase_date_iso, supplier_id FROM tank_equipment WHERE price_paid IS NOT NULL",
      )
    ).map(equipToRow);

    const supplies = (
      await db.select<SupplyRaw[]>(
        "SELECT tank_id, product_name, price_paid, created_at, supplier_id FROM tank_supplies WHERE price_paid IS NOT NULL",
      )
    ).map(supplyToRow);

    const tanks = (
      await db.select<TankRaw[]>(
        "SELECT id, name, price, setup_date, created_at FROM tanks WHERE price IS NOT NULL",
      )
    ).map(tankToRow);

    return [...entries, ...fish, ...plants, ...equipment, ...supplies, ...tanks];
  },
};
