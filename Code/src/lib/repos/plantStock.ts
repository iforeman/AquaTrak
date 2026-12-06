import { PlantStock } from "../types";
import { getDb } from "../db";
import { removalReasonsRepo, removalsRepo } from "./lookups";
import { ledgerRepo } from "./ledger";
import { StockPurchase, StockRemoval } from "./stock";
import { localIsoDate } from '../money';

export const plantStockRepo = {
  async add(tankId: string, plantId: string, qty: number, purchase?: StockPurchase): Promise<void> {
    const db = await getDb();

    if (purchase) {
      const unitCost = purchase.unitCost ?? null;
      const supplierId = purchase.supplierId ?? null;
      const sourceUrl = purchase.sourceUrl ?? null;
      const expenseCategoryId = purchase.expenseCategoryId ?? null;
      const purchasedIso = purchase.purchasedIso ?? localIsoDate();
      await db.execute(
        `INSERT OR REPLACE INTO plant_stock
           (tank_id, plant_id, qty, unit_cost, supplier_id, source_url, expense_category_id, purchased_iso)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [tankId, plantId, qty, unitCost, supplierId, sourceUrl, expenseCategoryId, purchasedIso],
      );
    } else {
      await db.execute(
        "INSERT INTO plant_stock (tank_id, plant_id, qty) VALUES ($1, $2, $3) ON CONFLICT (tank_id, plant_id) DO UPDATE SET qty = excluded.qty",
        [tankId, plantId, qty],
      );
    }

    await ledgerRepo.add(tankId, {
      event_type: 'plant_purchase',
      title: `Added ${qty} × ${plantId}`,
      subtitle: null,
      payload_json: JSON.stringify({ tank_id: tankId, plant_id: plantId, qty }),
      photo_path: null,
      note: null,
      source_type: 'plant_stock',
      source_id: plantId,
    });
  },

  async grow(tankId: string, plantId: string, qty: number): Promise<void> {
    const db = await getDb();
    await db.execute(
      `INSERT INTO plant_stock (tank_id, plant_id, qty) VALUES ($1, $2, $3)
       ON CONFLICT (tank_id, plant_id) DO UPDATE SET qty = qty + excluded.qty`,
      [tankId, plantId, qty],
    );
  },

  async listByTank(tankId: string): Promise<PlantStock[]> {
    const db = await getDb();
    return await db.select<PlantStock[]>(
      "SELECT * FROM plant_stock WHERE tank_id = $1",
      [tankId],
    );
  },

  async remove(tankId: string, plantId: string, removal?: StockRemoval): Promise<void> {
    const db = await getDb();

    const [row] = await db.select<PlantStock[]>(
      "SELECT * FROM plant_stock WHERE tank_id = $1 AND plant_id = $2",
      [tankId, plantId],
    );
    if (!row) return; // nothing to remove, nothing to record
    const owned = row.qty;
    const taken =
      removal?.qty != null && removal.qty >= 1 && removal.qty < owned ? Math.floor(removal.qty) : owned;
    if (taken < owned) {
      await db.execute(
        "UPDATE plant_stock SET qty = qty - $1 WHERE tank_id = $2 AND plant_id = $3",
        [taken, tankId, plantId],
      );
    } else {
      await db.execute(
        "DELETE FROM plant_stock WHERE tank_id = $1 AND plant_id = $2",
        [tankId, plantId],
      );
    }

    let reasonName: string | null = null;
    if (removal?.reasonId != null) {
      await removalsRepo.add({
        tank_id: tankId,
        item_type: 'flora',
        item_ref: plantId,
        name: plantId,
        quantity: taken,
        reason_id: removal.reasonId,
        note: removal.note ?? null,
      });
      const floraReasons = await removalReasonsRepo.list('flora');
      reasonName = floraReasons.find((r) => r.id === removal.reasonId)?.name ?? null;
    }

    await ledgerRepo.add(tankId, {
      event_type: reasonName != null && /sold/i.test(reasonName) ? 'plant_sale' : 'plant_removal',
      title: `Removed ${taken} × ${plantId}`,
      subtitle: reasonName,
      payload_json: null,
      photo_path: null,
      note: removal?.note ?? null,
      source_type: 'plant_stock',
      source_id: plantId,
    });
  },
};
