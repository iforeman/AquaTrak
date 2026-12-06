import { getDb } from "../db";
import { settingsRepo } from "./settings";

export interface PadScale {
  value: number;
  hex: string;
}

export interface Pad {
  param: string;
  order: number;
  scale: PadScale[];
}

export interface StripKit {
  id: string;
  name: string;
  pads_json: string;
  created_at: string;
}

export interface StripKitInput {
  id: string;
  name: string;
  pads: Pad[];
}

export const ACTIVE_KIT_KEY = "strip:kit";

function serializePads(pads: Pad[]): string {
  return JSON.stringify(pads);
}

export function parsePads(padsJson: string): Pad[] {
  try {
    const parsed = JSON.parse(padsJson);
    return Array.isArray(parsed) ? (parsed as Pad[]) : [];
  } catch {
    return [];
  }
}

const AMMONIA: PadScale[] = [
  { value: 0.0, hex: "#f2f2cc" },
  { value: 0.25, hex: "#f7dca0" },
  { value: 0.5, hex: "#f2b45c" },
  { value: 1.0, hex: "#e08a3c" },
];
const NITRITE: PadScale[] = [
  { value: 0.0, hex: "#f2f2cc" },
  { value: 0.5, hex: "#f3c9e6" },
  { value: 1.0, hex: "#e39cc4" },
  { value: 2.0, hex: "#c76ba3" },
  { value: 5.0, hex: "#8a3d6d" },
];
const NITRATE: PadScale[] = [
  { value: 0.0, hex: "#dfeef7" },
  { value: 5.0, hex: "#a9d5ee" },
  { value: 20.0, hex: "#4fa1d8" },
  { value: 80.0, hex: "#1f6aa5" },
  { value: 160.0, hex: "#123f63" },
];
const PH: PadScale[] = [
  { value: 5.5, hex: "#d94b43" },
  { value: 6.5, hex: "#e8892f" },
  { value: 7.0, hex: "#d8c53a" },
  { value: 7.5, hex: "#6fb03a" },
  { value: 8.0, hex: "#1e8a5a" },
  { value: 8.5, hex: "#1f6fb0" },
  { value: 9.0, hex: "#3438a8" },
];
const KH: PadScale[] = [
  { value: 0.0, hex: "#f2f2cc" },
  { value: 2.0, hex: "#bfe3f0" },
  { value: 4.0, hex: "#4fa1d8" },
  { value: 6.0, hex: "#1f6aa5" },
  { value: 8.0, hex: "#123f63" },
];
const GH: PadScale[] = [
  { value: 2.0, hex: "#bfe3f0" },
  { value: 4.0, hex: "#4fa1d8" },
  { value: 6.0, hex: "#1f6aa5" },
  { value: 8.0, hex: "#123f63" },
];

const BUILT_IN = "0000-01-01T00:00:00.000Z";

export const DEFAULT_KITS: StripKit[] = [
  {
    id: "fw-6in1",
    name: "Freshwater 6-in-1",
    pads_json: serializePads([
      { param: "ammonia", order: 0, scale: AMMONIA },
      { param: "nitrite", order: 1, scale: NITRITE },
      { param: "nitrate", order: 2, scale: NITRATE },
      { param: "ph", order: 3, scale: PH },
      { param: "kh", order: 4, scale: KH },
      { param: "gh", order: 5, scale: GH },
    ]),
    created_at: BUILT_IN,
  },
  {
    id: "fw-5in1",
    name: "Freshwater 5-in-1",
    pads_json: serializePads([
      { param: "ammonia", order: 0, scale: AMMONIA },
      { param: "nitrite", order: 1, scale: NITRITE },
      { param: "nitrate", order: 2, scale: NITRATE },
      { param: "ph", order: 3, scale: PH },
      { param: "kh", order: 4, scale: KH },
    ]),
    created_at: BUILT_IN,
  },
];

export const stripKitsRepo = {
  async save(input: StripKitInput): Promise<StripKit> {
    const db = await getDb();
    const [existing] = await db.select<{ created_at: string }[]>(
      "SELECT created_at FROM strip_kits WHERE id = $1",
      [input.id],
    );
    const createdAt = existing?.created_at ?? new Date().toISOString();
    await db.execute(
      `INSERT OR REPLACE INTO strip_kits (id, name, pads_json, created_at)
       VALUES ($1, $2, $3, $4)`,
      [input.id, input.name, serializePads(input.pads), createdAt],
    );
    const [row] = await db.select<StripKit[]>(
      "SELECT * FROM strip_kits WHERE id = $1",
      [input.id],
    );
    return row as StripKit;
  },

  async list(): Promise<StripKit[]> {
    const db = await getDb();
    const rows = await db.select<StripKit[]>(
      "SELECT * FROM strip_kits ORDER BY created_at ASC, name ASC",
    );
    const builtIns = DEFAULT_KITS.map((k) => rows.find((r) => r.id === k.id) ?? { ...k });
    return [...builtIns, ...rows.filter((r) => !DEFAULT_KITS.some((k) => k.id === r.id))];
  },

  async get(id: string): Promise<StripKit | undefined> {
    const db = await getDb();
    const [row] = await db.select<StripKit[]>(
      "SELECT * FROM strip_kits WHERE id = $1",
      [id],
    );
    return row;
  },

  async remove(id: string): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM strip_kits WHERE id = $1", [id]);
  },

  async getActive(): Promise<StripKit | undefined> {
    const activeId = await settingsRepo.get(ACTIVE_KIT_KEY, DEFAULT_KITS[0]?.id ?? "");
    const all = await stripKitsRepo.list();
    return all.find((k) => k.id === activeId) ?? all[0];
  },

  async setActive(id: string): Promise<void> {
    await settingsRepo.set(ACTIVE_KIT_KEY, id);
  },
};
