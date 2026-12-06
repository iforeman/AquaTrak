import { WaterReading } from "../types";
import { getDb } from "../db";
import { ledgerRepo } from "./ledger";
import { localIsoDate } from '../money';

interface WaterReadingInput {
  ammonia: number | null;
  nitrite: number | null;
  nitrate: number | null;
  ph: number | null;
  temperature: number | null;
  fish_count: number;
  fish_deaths: number;
  algae_level: number;
  gh: number | null;
  kh: number | null;
  tds: number | null;
  phosphate: number | null;
  chlorine: number | null;
  conductivity: number | null;
  co2: number | null;
  iron: number | null;
  calcium: number | null;
  magnesium: number | null;
  copper: number | null;
  oxygen: number | null;
  salinity: number | null;
  iodine: number | null;
}

export type ReadingForm = Record<
  'ammonia' | 'nitrite' | 'nitrate' | 'ph' | 'temperature' | 'tds' | 'phosphate' | 'chlorine' | 'kh' | 'gh' | 'conductivity' | 'co2' | 'iron' | 'calcium' | 'magnesium' | 'copper' | 'oxygen' | 'salinity' | 'iodine',
  string
>;

export interface ReadingExtras {
  testedAt?: string | null;
  notes?: string | null;
  tags?: readonly string[];
}

export function readingTags(r: { tags?: string | null }): string[] {
  try {
    const v = JSON.parse(r.tags ?? '[]');
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
}

export const readingsRepo = {
  async createFromForm(tankId: string, form: ReadingForm, extras: ReadingExtras = {}): Promise<WaterReading> {
    const num = (key: keyof ReadingForm): number | null => {
      const raw = form[key].trim();
      if (raw === '') return null;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid ${key}: "${form[key]}"`);
      return n;
    };
    return readingsRepo.create(tankId, {
      ammonia: num('ammonia'),
      nitrite: num('nitrite'),
      nitrate: num('nitrate'),
      ph: num('ph'),
      temperature: num('temperature'),
      fish_count: 0,
      fish_deaths: 0,
      algae_level: 0,
      gh: num('gh'),
      kh: num('kh'),
      tds: num('tds'),
      phosphate: num('phosphate'),
      chlorine: num('chlorine'),
      conductivity: num('conductivity'),
      co2: num('co2'),
      iron: num('iron'),
      calcium: num('calcium'),
      magnesium: num('magnesium'),
      copper: num('copper'),
      oxygen: num('oxygen'),
      salinity: num('salinity'),
      iodine: num('iodine'),
    }, extras);
  },

  async create(tankId: string, reading: WaterReadingInput, extras: ReadingExtras = {}): Promise<WaterReading> {
    const db = await getDb();
    const now = new Date().toISOString();
    const testedAt = extras.testedAt && /^\d{4}-\d{2}-\d{2}/.test(extras.testedAt) ? extras.testedAt : null;
    const notes = extras.notes?.trim() || null;
    const tags = extras.tags?.length ? JSON.stringify(extras.tags) : null;

    const readingWithDefaults = {
      tank_id: tankId,
      date_iso: testedAt ? testedAt.slice(0, 10) : localIsoDate(),
      created_at: now,
      ammonia: reading.ammonia ?? null,
      nitrite: reading.nitrite ?? null,
      nitrate: reading.nitrate ?? null,
      ph: reading.ph ?? null,
      temperature: reading.temperature ?? null,
      fish_count: reading.fish_count || 0,
      fish_deaths: reading.fish_deaths || 0,
      algae_level: reading.algae_level || 0,
      gh: reading.gh ?? null,
      kh: reading.kh ?? null,
      tds: reading.tds ?? null,
      phosphate: reading.phosphate ?? null,
      chlorine: reading.chlorine ?? null,
      conductivity: reading.conductivity ?? null,
      co2: reading.co2 ?? null,
      iron: reading.iron ?? null,
      calcium: reading.calcium ?? null,
      magnesium: reading.magnesium ?? null,
      copper: reading.copper ?? null,
      oxygen: reading.oxygen ?? null,
      salinity: reading.salinity ?? null,
      iodine: reading.iodine ?? null,
    };
    
    const { lastInsertId } = await db.execute(
      `INSERT INTO water_readings 
        (tank_id, date_iso, created_at, ammonia, nitrite, nitrate, ph, temperature, fish_count, fish_deaths, algae_level, gh, kh, tds, phosphate, chlorine, conductivity, co2, iron, calcium, magnesium, copper, oxygen, salinity, iodine, tested_at, notes, tags) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28)`,
      [
        readingWithDefaults.tank_id,
        readingWithDefaults.date_iso,
        readingWithDefaults.created_at,
        readingWithDefaults.ammonia,
        readingWithDefaults.nitrite,
        readingWithDefaults.nitrate,
        readingWithDefaults.ph,
        readingWithDefaults.temperature,
        readingWithDefaults.fish_count,
        readingWithDefaults.fish_deaths,
        readingWithDefaults.algae_level,
        readingWithDefaults.gh,
        readingWithDefaults.kh,
        readingWithDefaults.tds,
        readingWithDefaults.phosphate,
        readingWithDefaults.chlorine,
        readingWithDefaults.conductivity,
        readingWithDefaults.co2,
        readingWithDefaults.iron,
        readingWithDefaults.calcium,
        readingWithDefaults.magnesium,
        readingWithDefaults.copper,
        readingWithDefaults.oxygen,
        readingWithDefaults.salinity,
        readingWithDefaults.iodine,
        testedAt,
        notes,
        tags,
      ]
    );
    
    const result = await db.select<WaterReading[]>('SELECT * FROM water_readings WHERE id = $1', [lastInsertId]);
    const created = result[0];

    await ledgerRepo.add(tankId, {
      event_type: 'water_test',
      title: 'Water test recorded',
      subtitle: null,
      payload_json: JSON.stringify(created ?? readingWithDefaults),
      photo_path: null,
      note: [extras.tags?.join(', '), notes].filter(Boolean).join(' — ') || null,
      source_type: 'water_readings',
      source_id: created ? String(created.id) : null,
    });

    if (!created) throw new Error("Water reading was not saved");
    return created;
  },

  async listByTank(tankId: string): Promise<WaterReading[]> {
    const db = await getDb();
    return await db.select<WaterReading[]>('SELECT * FROM water_readings WHERE tank_id = $1 ORDER BY date_iso DESC, tested_at DESC, id DESC', [tankId]);
  }
};