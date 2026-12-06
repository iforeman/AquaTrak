import { Stock } from "../types";
import { getDb, runTransaction, type Stmt } from "../db";
import { ledgerRepo } from "./ledger";
import { removalsRepo, removalReasonsRepo } from "./lookups";
import { localIsoDate } from '../money';

export interface StockView extends Stock {
  juvenile: boolean;
}

export interface StockPurchase {
  unitCost?: number;
  supplierId?: number | null;
  sourceUrl?: string | null;
  expenseCategoryId?: number | null;
  purchasedIso?: string;
}

export interface StockRemoval {
  reasonId?: number;
  note?: string | null;
  qty?: number;
}

const STOCK_COLUMNS = [
  'tank_id', 'fish_id', 'qty', 'juvenile_qty', 'is_juvenile', 'unit_cost', 'supplier_id',
  'source_url', 'expense_category_id', 'purchased_iso', 'male_qty', 'female_qty',
] as const;

function addStatements(
  tankId: string,
  fishId: string,
  qty: number,
  purchase?: StockPurchase,
  opts?: { ledger?: boolean },
): Stmt[] {
  if (!Number.isInteger(qty) || qty < 1) throw new Error(`Invalid quantity: ${qty}`);
  const stmts: Stmt[] = [];
  if (purchase) {
    stmts.push({
      sql: `INSERT INTO stock (tank_id, fish_id, qty, unit_cost, supplier_id, source_url, expense_category_id, purchased_iso)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (tank_id, fish_id) DO UPDATE SET qty = qty + excluded.qty, unit_cost = excluded.unit_cost,
           supplier_id = excluded.supplier_id, source_url = excluded.source_url,
           expense_category_id = excluded.expense_category_id, purchased_iso = excluded.purchased_iso`,
      params: [
        tankId, fishId, qty,
        purchase.unitCost ?? null,
        purchase.supplierId ?? null,
        purchase.sourceUrl ?? null,
        purchase.expenseCategoryId ?? null,
        purchase.purchasedIso ?? localIsoDate(),
      ],
    });
  } else {
    stmts.push({
      sql: `INSERT INTO stock (tank_id, fish_id, qty) VALUES ($1, $2, $3)
         ON CONFLICT (tank_id, fish_id) DO UPDATE SET qty = qty + excluded.qty`,
      params: [tankId, fishId, qty],
    });
  }
  if (opts?.ledger === false) return stmts;

  const now = new Date().toISOString();
  stmts.push({
    sql: `INSERT INTO tank_ledger_events
        (id, tank_id, event_type, occurred_at, title, subtitle, payload_json, photo_path, note, source_type, source_id, created_at)
      SELECT $1, tank_id, 'stock_added', $2, $3, NULL,
        json_object(${STOCK_COLUMNS.map((c) => `'${c}', ${c}`).join(', ')}),
        NULL, NULL, 'stock', fish_id, $2
      FROM stock WHERE tank_id = $4 AND fish_id = $5`,
    params: [crypto.randomUUID(), now, `Added ${qty} × ${fishId}`, tankId, fishId],
  });
  return stmts;
}

export const stockRepo = {
  async add(tankId: string, fishId: string, qty: number, purchase?: StockPurchase, opts?: { ledger?: boolean }): Promise<void> {
    await runTransaction(addStatements(tankId, fishId, qty, purchase, opts));
  },

  async addMany(
    tankId: string,
    items: { fishId: string; qty: number; purchase?: StockPurchase }[],
  ): Promise<void> {
    await runTransaction(items.flatMap((i) => addStatements(tankId, i.fishId, i.qty, i.purchase)));
  },

  async listByTank(tankId: string): Promise<StockView[]> {
    const db = await getDb();
    const rows = await db.select<Stock[]>('SELECT * FROM stock WHERE tank_id = $1', [tankId]);
    return rows.map((row) => ({ ...row, juvenile: row.is_juvenile === 1 }));
  },

  async remove(tankId: string, fishId: string, removal?: StockRemoval): Promise<void> {
    const db = await getDb();

    const [removed] = await db.select<Stock[]>('SELECT * FROM stock WHERE tank_id = $1 AND fish_id = $2', [tankId, fishId]);

    if (!removed) return;
    const owned = removed.qty;
    const taken =
      removal?.qty != null && removal.qty >= 1 && removal.qty < owned ? Math.floor(removal.qty) : owned;
    if (taken < owned) {
      const left = owned - taken;
      const keepSexes = (removed.male_qty ?? 0) + (removed.female_qty ?? 0) <= left;
      await db.execute(
        `UPDATE stock SET qty = qty - $1, juvenile_qty = MIN(juvenile_qty, qty - $1)${keepSexes ? '' : ', male_qty = NULL, female_qty = NULL'} WHERE tank_id = $2 AND fish_id = $3`,
        [taken, tankId, fishId],
      );
    } else {
      await db.execute('DELETE FROM stock WHERE tank_id = $1 AND fish_id = $2', [tankId, fishId]);
    }

    if (removal?.reasonId != null) {
      const faunaReasons = await removalReasonsRepo.list('fauna');
      const reasonName = faunaReasons.find((r) => r.id === removal.reasonId)?.name ?? 'Other';
      await removalsRepo.add({
        tank_id: tankId,
        item_type: 'fauna',
        item_ref: fishId,
        name: fishId,
        quantity: taken,
        reason_id: removal.reasonId,
        note: removal.note ?? null,
      });
      await ledgerRepo.add(tankId, {
        event_type: 'stock_removed',
        title: `Removed ${taken} × ${fishId}`,
        subtitle: reasonName,
        payload_json: removed ? JSON.stringify(removed) : null,
        photo_path: null,
        note: removal.note ?? null,
        source_type: 'stock',
        source_id: fishId,
      });
      return;
    }

    await ledgerRepo.add(tankId, {
      event_type: 'stock_removed',
      title: `Removed ${taken} × ${fishId}`,
      subtitle: null,
      payload_json: removed ? JSON.stringify(removed) : null,
      photo_path: null,
      note: null,
      source_type: 'stock',
      source_id: fishId,
    });
  },

  async setJuvenile(tankId: string, fishId: string, juvenile: boolean): Promise<void> {
    const db = await getDb();
    const [existing] = await db.select<Stock[]>('SELECT * FROM stock WHERE tank_id = $1 AND fish_id = $2', [tankId, fishId]);
    if (!existing) return;

    await db.execute(
      'UPDATE stock SET is_juvenile = $1 WHERE tank_id = $2 AND fish_id = $3',
      [juvenile ? 1 : 0, tankId, fishId]
    );

    const [row] = await db.select<Stock[]>('SELECT * FROM stock WHERE tank_id = $1 AND fish_id = $2', [tankId, fishId]);
    await ledgerRepo.add(tankId, {
      event_type: 'stock_juvenile',
      title: `Marked ${fishId} as ${juvenile ? 'juvenile' : 'adult'}`,
      subtitle: null,
      payload_json: row ? JSON.stringify(row) : null,
      photo_path: null,
      note: null,
      source_type: 'stock',
      source_id: fishId,
    });
  },

  async setSexes(tankId: string, fishId: string, male: number | null, female: number | null): Promise<void> {
    const db = await getDb();
    const [existing] = await db.select<Stock[]>('SELECT * FROM stock WHERE tank_id = $1 AND fish_id = $2', [tankId, fishId]);
    if (!existing) return;

    const total = (male ?? 0) + (female ?? 0);
    if (total > existing.qty) throw new Error('More males and females than fish');

    await db.execute(
      'UPDATE stock SET male_qty = $1, female_qty = $2 WHERE tank_id = $3 AND fish_id = $4',
      [male, female, tankId, fishId],
    );
  }
};