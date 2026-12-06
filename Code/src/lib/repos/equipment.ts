import { getDb } from "../db";
import type { TankEquipment } from "../types";
import { ledgerRepo } from "./ledger";
import { localIsoDate } from "../money";
import { removalsRepo, removalReasonsRepo } from "./lookups";
import { defaultTrackers, markTrackerDone, parseTrackers, trackersToJson, typeOf } from "../equipmentTypes";

export interface Equipment extends TankEquipment {
  tank_id: string | null;
  brand: string | null;
  model: string | null;
  serial_no: string | null;
  watts: number | null;
  hours_per_day: number | null;
  warranty_until_iso: string | null;
  supplier_id: number | null;
  source_url: string | null;
  expense_category_id: number | null;
  specs_json: string | null;
  trackers_json: string | null;
  store: string | null;
}

export interface EquipmentInput {
  category: string;
  name: string;
  purchase_date_iso?: string | null;
  age_months?: number | null;
  price_paid?: number | null;
  condition?: string;
  notes?: string;
  brand?: string | null;
  model?: string | null;
  serial_no?: string | null;
  watts?: number | null;
  hours_per_day?: number | null;
  warranty_until_iso?: string | null;
  supplier_id?: number | null;
  source_url?: string | null;
  expense_category_id?: number | null;
  qty?: number | null;
  specs_json?: string | null;
  trackers_json?: string | null;
  store?: string | null;
}

function normalize(tankId: string | null, data: EquipmentInput) {
  return {
    tank_id: tankId,
    category: data.category ?? "",
    name: data.name ?? "",
    purchase_date_iso: data.purchase_date_iso ?? null,
    age_months: data.age_months ?? null,
    price_paid: data.price_paid ?? null,
    condition: data.condition ?? "new",
    notes: data.notes ?? "",
    brand: data.brand ?? null,
    model: data.model ?? null,
    serial_no: data.serial_no ?? null,
    watts: data.watts ?? null,
    hours_per_day: data.hours_per_day ?? null,
    warranty_until_iso: data.warranty_until_iso ?? null,
    supplier_id: data.supplier_id ?? null,
    source_url: data.source_url ?? null,
    expense_category_id: data.expense_category_id ?? null,
    qty: data.qty ?? 1,
    specs_json: data.specs_json ?? null,
    trackers_json: data.trackers_json ?? null,
    store: tankId ? null : data.store === "pantry" ? "pantry" : "storeroom",
  };
}

export interface RemoveEquipmentInput {
  reason_id: number;
  note?: string;
}

export const equipmentRepo = {
  async add(tankId: string | null, data: EquipmentInput): Promise<Equipment> {
    const db = await getDb();
    const now = new Date().toISOString();
    const r = normalize(tankId, data);
    const { lastInsertId } = await db.execute(
      `INSERT INTO tank_equipment
        (tank_id, category, name, purchase_date_iso, age_months, price_paid,
         condition, notes, brand, model, serial_no, watts, hours_per_day,
         warranty_until_iso, supplier_id, source_url, expense_category_id,
         qty, created_at, specs_json, trackers_json, store, is_archived)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,0)`,
      [
        r.tank_id, r.category, r.name, r.purchase_date_iso, r.age_months, r.price_paid,
        r.condition, r.notes, r.brand, r.model, r.serial_no, r.watts, r.hours_per_day,
        r.warranty_until_iso, r.supplier_id, r.source_url, r.expense_category_id,
        r.qty, now, r.specs_json, r.trackers_json, r.store,
      ],
    );
    const [result] = await db.select<Equipment[]>(
      `SELECT * FROM tank_equipment WHERE id = $1`,
      [lastInsertId],
    );
    return result as Equipment;
  },

  async listByTank(tankId: string): Promise<Equipment[]> {
    const db = await getDb();
    return db.select<Equipment[]>(
      `SELECT * FROM tank_equipment WHERE tank_id = $1 AND is_archived = 0 ORDER BY created_at DESC`,
      [tankId],
    );
  },

  async listAll(): Promise<Equipment[]> {
    const db = await getDb();
    return db.select<Equipment[]>(
      `SELECT * FROM tank_equipment WHERE is_archived = 0 ORDER BY created_at DESC`,
    );
  },

  async listStoreroom(): Promise<Equipment[]> {
    const db = await getDb();
    return db.select<Equipment[]>(
      `SELECT * FROM tank_equipment WHERE tank_id IS NULL AND COALESCE(store, 'storeroom') <> 'pantry'
         AND is_archived = 0 ORDER BY name`,
    );
  },

  async listPantry(): Promise<Equipment[]> {
    const db = await getDb();
    return db.select<Equipment[]>(
      `SELECT * FROM tank_equipment WHERE tank_id IS NULL AND store = 'pantry' AND is_archived = 0 ORDER BY name`,
    );
  },

  async get(id: number): Promise<Equipment | undefined> {
    const db = await getDb();
    const [row] = await db.select<Equipment[]>(
      `SELECT * FROM tank_equipment WHERE id = $1`,
      [id],
    );
    return row;
  },

  async update(id: number, data: EquipmentInput): Promise<void> {
    const db = await getDb();
    const r = normalize("", data);
    await db.execute(
      `UPDATE tank_equipment SET
         category = $1, name = $2, purchase_date_iso = $3, age_months = $4,
         price_paid = $5, condition = $6, notes = $7, brand = $8, model = $9,
         serial_no = $10, watts = $11, hours_per_day = $12,
         warranty_until_iso = $13, supplier_id = $14, source_url = $15,
         expense_category_id = $16, qty = $17, specs_json = $18, trackers_json = $19
       WHERE id = $20`,
      [
        r.category, r.name, r.purchase_date_iso, r.age_months, r.price_paid, r.condition,
        r.notes, r.brand, r.model, r.serial_no, r.watts, r.hours_per_day,
        r.warranty_until_iso, r.supplier_id, r.source_url, r.expense_category_id, r.qty,
        r.specs_json, r.trackers_json, id,
      ],
    );
  },

  async assign(id: number, tankId: string | null, store: "storeroom" | "pantry" = "storeroom"): Promise<void> {
    const db = await getDb();
    await db.execute(`UPDATE tank_equipment SET tank_id = $1, store = $2 WHERE id = $3`, [
      tankId,
      tankId ? null : store,
      id,
    ]);
  },

  async addStarter(tankId: string, keys: string[]): Promise<Equipment[]> {
    const out: Equipment[] = [];
    for (const key of keys) {
      const type = typeOf(key);
      out.push(
        await this.add(tankId, {
          category: type.key,
          name: type.label,
          trackers_json: trackersToJson(defaultTrackers(type.key)),
        }),
      );
    }
    return out;
  },

  async markTrackerDone(id: number, key: string): Promise<void> {
    const e = await this.get(id);
    if (!e) return;
    const trackers = markTrackerDone(parseTrackers(e.category, e.trackers_json), key, localIsoDate());
    const db = await getDb();
    await db.execute(`UPDATE tank_equipment SET trackers_json = $1, last_serviced_iso = $2 WHERE id = $3`, [
      trackersToJson(trackers),
      localIsoDate(),
      id,
    ]);
    const label = typeOf(e.category).trackers.find((t) => t.key === key)?.label ?? key;
    if (e.tank_id) {
      await ledgerRepo.add(e.tank_id, {
        event_type: "equipment_serviced",
        title: e.name || "Equipment serviced",
        subtitle: label,
        payload_json: null,
        photo_path: null,
        note: null,
        source_type: "equipment",
        source_id: String(id),
      });
    }
  },

  async markServiced(id: number): Promise<void> {
    const db = await getDb();
    await db.execute(`UPDATE tank_equipment SET last_serviced_iso = $1 WHERE id = $2`, [
      localIsoDate(),
      id,
    ]);
    const e = await this.get(id);
    if (!e) return;
    if (e.tank_id) {
      await ledgerRepo.add(e.tank_id, {
        event_type: "equipment_serviced",
        title: e.name || "Equipment serviced",
        subtitle: `${e.category} serviced`,
        payload_json: null,
        photo_path: null,
        note: null,
        source_type: "equipment",
        source_id: String(id),
      });
    }
  },

  async remove(id: number, { reason_id, note }: RemoveEquipmentInput): Promise<void> {
    const db = await getDb();
    const e = await this.get(id);
    if (!e) return;

    await db.execute(`UPDATE tank_equipment SET is_archived = 1 WHERE id = $1`, [id]);

    const reason = await removalReasonsRepo.get(reason_id);
    const reasonName = reason?.name ?? "Other";

    await removalsRepo.add({
      tank_id: e.tank_id,
      item_type: "equipment",
      item_ref: String(id),
      name: e.name || null,
      quantity: 1,
      reason_id,
      note: note || null,
      removed_iso: new Date().toISOString(),
    });

    if (e.tank_id) {
      await ledgerRepo.add(e.tank_id, {
        event_type: "equipment_removed",
        title: e.name || "Equipment removed",
        subtitle: reasonName,
        payload_json: null,
        photo_path: null,
        note: note || null,
        source_type: "equipment",
        source_id: String(id),
      });
    }
  },
};
