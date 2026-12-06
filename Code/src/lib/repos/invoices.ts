import { getDb, runTransaction, type Stmt } from "../db";
import { settingsRepo } from "./settings";
import { invoiceTotals, nextInvoiceNumber } from "../finance/hobby";

export interface Invoice {
  id: number;
  direction: "sale" | "purchase";
  number: string | null;
  supplier_id: number | null;
  customer_id: number | null;
  tank_id: string | null;
  equipment_id: number | null;
  issue_date_iso: string;
  due_date_iso: string | null;
  total: number;
  paid_date_iso: string | null;
  warranty_until_iso: string | null;
  document_path: string | null;
  document_name: string | null;
  notes: string | null;
  discount_pct: number; // 39-help-01
  tax_pct: number;
  draft: number; // INTEGER-boolean
  created_at: string;
  updated_at: string;
}

export interface InvoiceInput {
  direction: "sale" | "purchase";
  issue_date_iso: string;
  total: number;
  number?: string | null;
  supplier_id?: number | null;
  customer_id?: number | null;
  tank_id?: string | null;
  equipment_id?: number | null;
  due_date_iso?: string | null;
  paid_date_iso?: string | null;
  warranty_until_iso?: string | null;
  document_path?: string | null;
  document_name?: string | null;
  notes?: string | null;
  discount_pct?: number;
  tax_pct?: number;
  draft?: number;
}

export interface InvoiceLineInput {
  description: string;
  quantity: number;
  unit_price: number;
}

export interface InvoiceLine extends InvoiceLineInput {
  id: number;
  invoice_id: number;
  sort: number;
}

const FIELDS = [
  "direction", "number", "supplier_id", "customer_id", "tank_id", "equipment_id", "issue_date_iso",
  "due_date_iso", "total", "paid_date_iso", "warranty_until_iso", "document_path", "document_name", "notes",
  "discount_pct", "tax_pct", "draft",
] as const;

const blankToNull = (v: unknown): unknown => (v === undefined || v === "" ? null : v);

const ZERO_WHEN_BLANK: readonly string[] = ["discount_pct", "tax_pct", "draft"];
const columnValue = (field: string, v: unknown): unknown =>
  blankToNull(v) ?? (ZERO_WHEN_BLANK.includes(field) ? 0 : null);

const INSERT_SQL = `INSERT INTO invoices (${FIELDS.join(", ")}, created_at, updated_at)
  VALUES (${FIELDS.map((_, i) => `$${i + 1}`).join(", ")}, $${FIELDS.length + 1}, $${FIELDS.length + 2})`;
const insertParams = (input: InvoiceInput, now: string) => [
  ...FIELDS.map((f) => columnValue(f, input[f])), now, now,
];

function updateStmt(id: number, patch: Partial<InvoiceInput>, now: string) {
  const keys = FIELDS.filter((f) => f in patch);
  const sets = keys.map((k, i) => `${k} = $${i + 1}`);
  sets.push(`updated_at = $${keys.length + 1}`);
  return {
    sql: `UPDATE invoices SET ${sets.join(", ")} WHERE id = $${keys.length + 2}`,
    params: [...keys.map((k) => columnValue(k, patch[k])), now, id],
  };
}

async function invoicePrefix(): Promise<string> {
  const raw = await settingsRepo.get("finance.profile", "{}");
  try {
    const profile = JSON.parse(raw) as { invoice_prefix?: string } | null;
    return profile?.invoice_prefix?.trim() || "INV";
  } catch {
    return "INV";
  }
}

async function nextNumber(issueDateIso: string): Promise<string> {
  const db = await getDb();
  const prefix = await invoicePrefix();
  const rows = await db.select<{ number: string }[]>(
    "SELECT number FROM invoices WHERE direction = 'sale' AND number IS NOT NULL",
  );
  return nextInvoiceNumber(rows.map((r) => r.number), prefix, Number(issueDateIso.slice(0, 4)));
}

async function getOne(id: number): Promise<Invoice | undefined> {
  const db = await getDb();
  const [row] = await db.select<Invoice[]>("SELECT * FROM invoices WHERE id = $1", [id]);
  return row;
}

async function need(id: number): Promise<Invoice> {
  const row = await getOne(id);
  if (!row) throw new Error("Invoice was not saved");
  return row;
}

export const invoicesRepo = {
  async list(opts?: { direction?: "sale" | "purchase" }): Promise<Invoice[]> {
    const db = await getDb();
    const order = "ORDER BY issue_date_iso DESC, id DESC";
    return opts?.direction
      ? db.select<Invoice[]>(`SELECT * FROM invoices WHERE direction = $1 ${order}`, [opts.direction])
      : db.select<Invoice[]>(`SELECT * FROM invoices ${order}`);
  },

  get: getOne,

  async listForEquipment(equipmentId: number): Promise<Invoice[]> {
    const db = await getDb();
    return db.select<Invoice[]>(
      "SELECT * FROM invoices WHERE equipment_id = $1 ORDER BY issue_date_iso DESC, id DESC",
      [equipmentId],
    );
  },

  async add(input: InvoiceInput): Promise<Invoice> {
    const db = await getDb();
    const res = await db.execute(INSERT_SQL, insertParams(input, new Date().toISOString()));
    return need(Number(res.lastInsertId));
  },

  async update(id: number, patch: Partial<InvoiceInput>): Promise<Invoice> {
    const db = await getDb();
    const { sql, params } = updateStmt(id, patch, new Date().toISOString());
    await db.execute(sql, params);
    return need(id);
  },

  async markPaid(id: number, dateIso: string | null): Promise<Invoice> {
    const db = await getDb();
    const inv = await need(id);
    const now = new Date().toISOString();
    const stmts: Stmt[] = [
      {
        sql: `UPDATE invoices SET paid_date_iso = $1, updated_at = $2${dateIso === null ? "" : ", draft = 0"} WHERE id = $3`,
        params: [dateIso, now, id],
      },
    ];
    if (dateIso === null) {
      stmts.push({ sql: "DELETE FROM budget_entries WHERE invoice_id = $1", params: [id] });
    } else if (inv.equipment_id === null) {
      const sale = inv.direction === "sale";
      const partyId = sale ? inv.customer_id : inv.supplier_id;
      let party: string | undefined;
      if (partyId !== null) {
        const [p] = await db.select<{ name: string }[]>(
          `SELECT name FROM ${sale ? "customers" : "suppliers"} WHERE id = $1`,
          [partyId],
        );
        party = p?.name;
      }
      const label = `${inv.number ? `Invoice ${inv.number}` : "Invoice"}${party ? ` – ${party}` : ""}`;
      const [existing] = await db.select<{ id: number }[]>(
        "SELECT id FROM budget_entries WHERE invoice_id = $1 ORDER BY id LIMIT 1",
        [id],
      );
      if (existing) {
        stmts.push({
          sql: `UPDATE budget_entries SET kind = $1, label = $2, unit_price = $3, date_iso = $4, tank_id = $5,
                  customer_id = $6, supplier_id = $7 WHERE id = $8`,
          params: [sale ? "income" : "expense", label, inv.total, dateIso, inv.tank_id,
            sale ? partyId : null, sale ? null : partyId, existing.id],
        });
      } else {
        stmts.push({
          sql: `INSERT INTO budget_entries
                  (kind, line, label, unit_price, quantity, date_iso, tank_id, customer_id, supplier_id, invoice_id, created_at)
                VALUES ($1, 'other', $2, $3, 1, $4, $5, $6, $7, $8, $9)`,
          params: [sale ? "income" : "expense", label, inv.total, dateIso, inv.tank_id,
            sale ? partyId : null, sale ? null : partyId, id, now],
        });
      }
    }
    await runTransaction(stmts);
    return need(id);
  },

  async lines(id: number): Promise<InvoiceLine[]> {
    const db = await getDb();
    return db.select<InvoiceLine[]>("SELECT * FROM invoice_lines WHERE invoice_id = $1 ORDER BY sort, id", [id]);
  },

  async idsWithLines(): Promise<number[]> {
    const db = await getDb();
    const rows = await db.select<{ invoice_id: number }[]>("SELECT DISTINCT invoice_id FROM invoice_lines");
    return rows.map((r) => r.invoice_id);
  },

  async saveWithLines(input: InvoiceInput, lines: InvoiceLineInput[], id?: number): Promise<Invoice> {
    const old = id === undefined ? undefined : await need(id);
    const number = input.number || old?.number
      || (input.direction === "sale" ? await nextNumber(input.issue_date_iso) : null);
    const pct = { discount_pct: input.discount_pct ?? 0, tax_pct: input.tax_pct ?? 0 };
    const data: InvoiceInput = { ...input, ...pct, number, total: invoiceTotals(lines, pct).total };
    const now = new Date().toISOString();
    const idSql = id === undefined ? "(SELECT MAX(id) FROM invoices)" : "$5";
    await runTransaction([
      ...(id === undefined
        ? [{ sql: INSERT_SQL, params: insertParams(data, now) }]
        : [updateStmt(id, data, now), { sql: "DELETE FROM invoice_lines WHERE invoice_id = $1", params: [id] }]),
      ...lines.map((l, i) => ({
        sql: `INSERT INTO invoice_lines (description, quantity, unit_price, sort, invoice_id)
              VALUES ($1, $2, $3, $4, ${idSql})`,
        params: [l.description, l.quantity, l.unit_price, i, ...(id === undefined ? [] : [id])],
      })),
    ]);
    let savedId = id;
    if (savedId === undefined) {
      const db = await getDb();
      const [row] = await db.select<{ id: number }[]>(
        "SELECT id FROM invoices WHERE created_at = $1 ORDER BY id DESC LIMIT 1",
        [now],
      );
      if (!row) throw new Error("Invoice was not saved");
      savedId = row.id;
    }
    const saved = await need(savedId);
    return saved.paid_date_iso || old?.paid_date_iso ? invoicesRepo.markPaid(savedId, saved.paid_date_iso) : saved;
  },

  async duplicate(id: number, todayIso: string): Promise<Invoice> {
    const src = await need(id);
    const lines = await invoicesRepo.lines(id);
    const copy: InvoiceInput = {
      direction: src.direction, supplier_id: src.supplier_id, customer_id: src.customer_id, tank_id: src.tank_id,
      issue_date_iso: todayIso, total: src.total, discount_pct: src.discount_pct, tax_pct: src.tax_pct,
      notes: src.notes, draft: 1,
    };
    if (lines.length) return invoicesRepo.saveWithLines(copy, lines);
    return invoicesRepo.add({ ...copy, number: src.direction === "sale" ? await nextNumber(todayIso) : null });
  },

  async remove(id: number): Promise<void> {
    await runTransaction([
      { sql: "DELETE FROM invoice_lines WHERE invoice_id = $1", params: [id] },
      { sql: "DELETE FROM budget_entries WHERE invoice_id = $1", params: [id] },
      { sql: "DELETE FROM invoices WHERE id = $1", params: [id] },
    ]);
  },
};
