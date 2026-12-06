import { Tank } from "../types";
import { getDb, runTransaction, type Stmt } from "../db";
import { kitsRepo, type CustomKitInput } from "./kits";
import { ledgerRepo } from "./ledger";
import type { FiltrationConfig } from "../filtration";
import { filtrationFromEquipment, type FilterItem } from "../filterEquipment";
import { profileKey } from "../waterProfile";

export const CHILD_TABLES = [
  'stock',
  'plant_stock',
  'water_readings',
  'care_tasks',
  'tank_ledger_events',
  'removals',
  'scapes',
  'budget_entries',
  'fert_plans',
] as const;

export type TankPatch = Partial<Omit<Tank, 'id' | 'created_at'>>;

const DETAIL_COLUMNS = [
  'tank_type',
  'shape',
  'status',
  'setup_date',
  'supplier_id',
  'price',
  'floor_type',
  'substrate_height_cm',
  'dims_json',
  'vol_total_litres',
  'vol_real_litres',
  'vol_useful_litres',
  'target_ph',
  'target_gh',
  'target_kh',
  'target_temp',
  'description',
  'notes',
] as const;

export type TankInput = Omit<Tank, 'created_at' | 'updated_at' | (typeof DETAIL_COLUMNS)[number]> &
  Partial<Pick<Tank, (typeof DETAIL_COLUMNS)[number]>>;

export const deleteTank = (id: string): Promise<void> => tanksRepo.remove(id);

export const tanksRepo = {
  async list(): Promise<Tank[]> {
    const db = await getDb();
    return await db.select<Tank[]>('SELECT * FROM tanks');
  },

  async get(id: string): Promise<Tank | null> {
    const db = await getDb();
    const tanks = await db.select<Tank[]>('SELECT * FROM tanks WHERE id = $1', [id]);
    return tanks[0] || null;
  },

  async getPlantConfig(id: string): Promise<{ light: string; co2: boolean }> {
    const db = await getDb();
    const rows = await db.select<{ key: string; value: string }[]>(
      'SELECT key, value FROM settings WHERE key IN ($1, $2)',
      [`tank:${id}:light`, `tank:${id}:co2`],
    );
    const val = (k: string) => rows.find((r) => r.key === `tank:${id}:${k}`)?.value;
    return { light: val('light') ?? 'Low', co2: val('co2') === 'true' };
  },

  async setPlantConfig(id: string, cfg: { light?: string; co2?: boolean }): Promise<void> {
    const sql = 'INSERT OR REPLACE INTO settings (key, value) VALUES ($1, $2)';
    const stmts: Stmt[] = [];
    if (cfg.light !== undefined) stmts.push({ sql, params: [`tank:${id}:light`, cfg.light] });
    if (cfg.co2 !== undefined) stmts.push({ sql, params: [`tank:${id}:co2`, cfg.co2 ? 'true' : 'false'] });
    if (stmts.length) await runTransaction(stmts);
  },

  async createWithKit(kitInput: CustomKitInput, tank: Omit<TankInput, 'tank_kit_id'>): Promise<Tank> {
    const { kit, stmt } = kitsRepo.buildCustom(kitInput);
    return tanksRepo.create({ ...tank, tank_kit_id: kit.kit_id } as TankInput, [stmt]);
  },

  async create(tank: TankInput, before: Stmt[] = []): Promise<Tank> {
    const now = new Date().toISOString();

    const detailValues = DETAIL_COLUMNS.map((col) => tank[col] ?? null);
    const detailRow = DETAIL_COLUMNS.reduce(
      (acc, col, i) => {
        (acc as Record<string, unknown>)[col] = detailValues[i];
        return acc;
      },
      {} as Pick<Tank, (typeof DETAIL_COLUMNS)[number]>,
    );
    const tankWithDates: Tank = { ...tank, ...detailRow, created_at: now, updated_at: now };

    await runTransaction([...before, {
      sql: `INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding,
        filtration_config, ledger_enabled, created_at, updated_at, ${DETAIL_COLUMNS.join(', ')})
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        ${DETAIL_COLUMNS.map((_, i) => `$${11 + i}`).join(', ')})`,
      params: [
        tankWithDates.id,
        tankWithDates.name,
        tankWithDates.tank_kit_id,
        tankWithDates.plants,
        tankWithDates.is_quarantine,
        tankWithDates.is_breeding,
        tankWithDates.filtration_config,
        tankWithDates.ledger_enabled,
        tankWithDates.created_at,
        tankWithDates.updated_at,
        ...detailValues,
      ],
    }]);

    await ledgerRepo.add(tankWithDates.id, {
      event_type: 'tank_created',
      title: `Created tank ${tankWithDates.name}`,
      subtitle: null,
      payload_json: JSON.stringify(tankWithDates),
      photo_path: null,
      note: null,
      source_type: 'tanks',
      source_id: tankWithDates.id,
    });

    return tankWithDates;
  },

  async update(id: string, patch: TankPatch): Promise<Tank> {
    const db = await getDb();
    const now = new Date().toISOString();

    const rows = await db.select<Tank[]>('SELECT * FROM tanks WHERE id = $1', [id]);
    const current = rows[0];
    if (!current) {
      throw new Error(`Tank with id ${id} not found`);
    }

    const updated: Tank = { ...current, ...patch, updated_at: now };

    const detailAssigns = DETAIL_COLUMNS.map((col, i) => `${col} = $${9 + i}`).join(', ');
    const detailValues = DETAIL_COLUMNS.map((col) => updated[col] ?? null);
    const idPlaceholder = 9 + DETAIL_COLUMNS.length;

    await db.execute(
      `UPDATE tanks SET name = $1, tank_kit_id = $2, plants = $3, is_quarantine = $4,
        is_breeding = $5, filtration_config = $6, ledger_enabled = $7, updated_at = $8,
        ${detailAssigns}
        WHERE id = $${idPlaceholder}`,
      [
        updated.name,
        updated.tank_kit_id,
        updated.plants,
        updated.is_quarantine,
        updated.is_breeding,
        updated.filtration_config,
        updated.ledger_enabled,
        updated.updated_at,
        ...detailValues,
        updated.id
      ]
    );

    return updated;
  },

  async remove(id: string): Promise<void> {
    await runTransaction([
      { sql: 'DELETE FROM breeding_projects WHERE primary_tank_id = $1', params: [id] },
      { sql: 'UPDATE breeding_projects SET growout_tank_id = NULL WHERE growout_tank_id = $1', params: [id] },
      { sql: 'UPDATE tank_equipment SET tank_id = NULL WHERE tank_id = $1', params: [id] },
      { sql: 'UPDATE tank_supplies SET tank_id = NULL WHERE tank_id = $1', params: [id] },
      { sql: 'UPDATE invoices SET tank_id = NULL WHERE tank_id = $1', params: [id] },
      ...CHILD_TABLES.map((table) => ({ sql: `DELETE FROM ${table} WHERE tank_id = $1`, params: [id] })),
      { sql: "DELETE FROM settings WHERE key LIKE $1", params: [`tank:${id}:%`] },
      { sql: "DELETE FROM settings WHERE key = $1", params: [profileKey(id)] },
      { sql: "UPDATE settings SET value = '' WHERE key = 'tank.default' AND value = $1", params: [id] },
      { sql: 'DELETE FROM tanks WHERE id = $1', params: [id] },
    ]);
  },

  async setFiltration(id: string, config: FiltrationConfig): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.execute(
      'UPDATE tanks SET filtration_config = $1, updated_at = $2 WHERE id = $3',
      [JSON.stringify(config), now, id]
    );
  },

  async getFiltration(id: string): Promise<FiltrationConfig | null> {
    const db = await getDb();
    const items = await db.select<FilterItem[]>(
      'SELECT category, specs_json, purchase_date_iso, age_months FROM tank_equipment WHERE tank_id = $1 AND is_archived = 0',
      [id]
    );
    const fromEquipment = filtrationFromEquipment(items);
    if (fromEquipment) return fromEquipment;
    const rows = await db.select<{ filtration_config: string | null }[]>(
      'SELECT filtration_config FROM tanks WHERE id = $1',
      [id]
    );
    const raw = rows[0]?.filtration_config;
    if (raw === undefined || raw === null) return null;
    try {
      return JSON.parse(raw) as FiltrationConfig;
    } catch {
      return null;
    }
  }
};
