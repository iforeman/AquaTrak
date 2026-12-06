import { TankLedgerEvent } from "../types";
import { getDb } from "../db";
import { addPhotoEvent, type TankPhotoMeta } from "../tankPhotos";

export const ledgerRepo = {
  async add(tankId: string, event: Omit<TankLedgerEvent, 'id' | 'tank_id' | 'created_at' | 'occurred_at'> & { occurred_at?: string }): Promise<TankLedgerEvent> {
    const db = await getDb();
    const now = new Date().toISOString();
    const occurred_at = event.occurred_at ?? now;

    const id = crypto.randomUUID();
    const ledgerEventWithDefaults = {
      tank_id: tankId,
      event_type: event.event_type,
      occurred_at,
      title: event.title,
      subtitle: event.subtitle || null,
      payload_json: event.payload_json || null,
      photo_path: event.photo_path || null,
      note: event.note || null,
      source_type: event.source_type || null,
      source_id: event.source_id || null,
      created_at: now
    };
    
    await db.execute(
      `INSERT INTO tank_ledger_events 
        (id, tank_id, event_type, occurred_at, title, subtitle, payload_json, photo_path, note, source_type, source_id, created_at) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        id,
        ledgerEventWithDefaults.tank_id,
        ledgerEventWithDefaults.event_type,
        ledgerEventWithDefaults.occurred_at,
        ledgerEventWithDefaults.title,
        ledgerEventWithDefaults.subtitle,
        ledgerEventWithDefaults.payload_json,
        ledgerEventWithDefaults.photo_path,
        ledgerEventWithDefaults.note,
        ledgerEventWithDefaults.source_type,
        ledgerEventWithDefaults.source_id,
        ledgerEventWithDefaults.created_at
      ]
    );
    
    const result = await db.select<TankLedgerEvent[]>('SELECT * FROM tank_ledger_events WHERE id = $1', [id]);
    return result[0] as TankLedgerEvent; // callers (budget mirror, tank create) ignore the value; mocked DBs return no rows
  },

  async listByTank(tankId: string): Promise<TankLedgerEvent[]> {
    const db = await getDb();
    return await db.select<TankLedgerEvent[]>('SELECT * FROM tank_ledger_events WHERE tank_id = $1 ORDER BY occurred_at DESC, rowid DESC', [tankId]);
  }
};

export const logbookRepo = {
  async resolveStockItem(kind: string, item: string): Promise<string> {
    const want = item.trim().toLowerCase();
    const { fishCatalog, plantCatalog } = await import('../catalog');
    const found =
      kind === 'plant_multiplied'
        ? (await plantCatalog()).find(
            (p) => p.name.toLowerCase() === want || p.scientific?.toLowerCase() === want,
          )
        : (await fishCatalog()).find(
            (f) => f.name.toLowerCase() === want || f.scientificName?.toLowerCase() === want,
          );
    if (!found) throw new Error(`"${item.trim()}" isn't in the catalogue. Enter its full catalogue name.`);
    return found.name;
  },

  async applyStockEffect(tankId: string, kind: string, name: string, qty: number): Promise<void> {
    if (kind === 'plant_multiplied') {
      const { plantStockRepo } = await import('./plantStock');
      await plantStockRepo.grow(tankId, name, qty);
    } else {
      const { stockRepo } = await import('./stock');
      await stockRepo.add(tankId, name, qty, undefined, { ledger: false });
    }
  },

  async addPhotoEntryWithEffect(
    meta: TankPhotoMeta,
    file: File,
    kind: string,
    stockName: string | null,
    qty: number,
  ): Promise<void> {
    const rel = await addPhotoEvent(meta, file);
    if (!stockName) return;
    try {
      await logbookRepo.applyStockEffect(meta.tank_id, kind, stockName, qty);
    } catch (err) {
      try {
        const db = await getDb();
        await db.execute(
          `DELETE FROM tank_ledger_events WHERE rowid = (
             SELECT rowid FROM tank_ledger_events
             WHERE tank_id = $1 AND photo_path = $2 AND event_type = $3 AND title = $4 AND occurred_at = $5
             ORDER BY rowid DESC LIMIT 1)`,
          [meta.tank_id, rel, meta.event_type, meta.title, meta.occurred_at],
        );
      } catch (cleanupErr) {
        console.error('Could not remove the photo entry after a failed stock update:', cleanupErr);
      }
      throw err;
    }
  },

  async addEntry(
    tankId: string,
    entry: {
      kind: string;
      title: string;
      note?: string | null;
      occurredAt?: string;
      qty: number;
      itemName: string;
      payload?: string;
    }
  ): Promise<TankLedgerEvent> {
    if (entry.kind === 'fish_birth' || entry.kind === 'invert_birth' || entry.kind === 'plant_multiplied') {
      const name = await logbookRepo.resolveStockItem(entry.kind, entry.itemName);
      await logbookRepo.applyStockEffect(tankId, entry.kind, name, entry.qty);
    }

    return ledgerRepo.add(tankId, {
      event_type: entry.kind,
      title: entry.title,
      subtitle: null,
      occurred_at: entry.occurredAt,
      payload_json:
        entry.payload ?? JSON.stringify({ qty: entry.qty, itemName: entry.itemName }),
      photo_path: null,
      note: entry.note ?? null,
      source_type: null,
      source_id: null,
    });
  }
};
