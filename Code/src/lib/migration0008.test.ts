// @ts-ignore - node:sqlite is a Node builtin (v22+); types may be absent.
import { DatabaseSync } from "node:sqlite";
import { describe, it, expect } from "vitest";
import schema0001 from "../../src-tauri/migrations/0001_init.sql?raw";
import schema0002 from "../../src-tauri/migrations/0002_settings.sql?raw";
import schema0003 from "../../src-tauri/migrations/0003_species_images.sql?raw";
import schema0004 from "../../src-tauri/migrations/0004_tap.sql?raw";
import schema0008 from "../../src-tauri/migrations/0008_nullable_readings.sql?raw";

const READING_COLS =
  "id, tank_id, date_iso, created_at, ammonia, nitrite, nitrate, ph, temperature, " +
  "fish_count, fish_deaths, algae_level, gh, kh, tds, phosphate, chlorine";

const insertReading = (
  db: DatabaseSync,
  id: number,
  ammonia: number | null,
): void => {
  db.prepare(
    `INSERT INTO water_readings (${READING_COLS}) VALUES (
       ?, 'default', '2026-06-15', '2026-06-15T12:00:00Z',
       ?, 0.0, 10.0, 7.0, 25.0, 3, 0, 1, 8, 5, 300, 0.5, 0.2
     )`,
  ).run(id, ammonia);
};

const readReading = (db: DatabaseSync, id: number): Record<string, unknown> => {
  const rows = db
    .prepare("SELECT id, tank_id, ammonia, nitrite, nitrate, ph, temperature FROM water_readings WHERE id = ?")
    .all(id);
  return rows[0] as Record<string, unknown>;
};

describe("migration 0008 — nullable water readings", () => {
  it("rebuilt table: existing rows survive and blank fields insert as NULL", () => {
    const db = new DatabaseSync(":memory:");
    db.exec(schema0001);
    db.exec(schema0002);
    db.exec(schema0003);
    db.exec(schema0004);

    insertReading(db, 7, 0);

    db.exec(schema0008);

    const row7 = readReading(db, 7);
    expect(row7.id).toBe(7);
    expect(row7.tank_id).toBe("default");
    expect(row7.ammonia).toBe(0);
    expect(row7.nitrite).toBe(0);
    expect(row7.nitrate).toBe(10);
    expect(row7.ph).toBe(7);
    expect(row7.temperature).toBe(25);

    insertReading(db, 8, null);
    const row8 = readReading(db, 8);
    expect(row8.id).toBe(8);
    expect(row8.ammonia).toBeNull();
    expect(row8.nitrate).toBe(10);

    db.close();
  });
});
