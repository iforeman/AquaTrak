// @ts-ignore - node:sqlite is a Node builtin (v22+); types may be absent in @types/node.
import { DatabaseSync } from "node:sqlite";
import schema0001 from "../../src-tauri/migrations/0001_init.sql?raw";
import schema0002 from "../../src-tauri/migrations/0002_settings.sql?raw";
import schema0003 from "../../src-tauri/migrations/0003_species_images.sql?raw";
import schema0004 from "../../src-tauri/migrations/0004_tap.sql?raw";
import schema0005 from "../../src-tauri/migrations/0005_costs_suppliers.sql?raw";
import schema0006 from "../../src-tauri/migrations/0006_strip_kits.sql?raw";
import schema0007 from "../../src-tauri/migrations/0007_scapes.sql?raw";
import schema0008 from "../../src-tauri/migrations/0008_nullable_readings.sql?raw";
import schema0009 from "../../src-tauri/migrations/0009_supplies_cost.sql?raw";
import schema0010 from "../../src-tauri/migrations/0010_reading_conductivity_co2.sql?raw";
import schema0011 from "../../src-tauri/migrations/0011_reading_series_index.sql?raw";
import schema0012 from "../../src-tauri/migrations/0012_tank_details.sql?raw";
import schema0013 from "../../src-tauri/migrations/0013_budget.sql?raw";
import schema0014 from "../../src-tauri/migrations/0014_storeroom_pantry.sql?raw";
import schema0015 from "../../src-tauri/migrations/0015_catalogue_kits.sql?raw";
import schema0016 from "../../src-tauri/migrations/0016_custom_kit_volumes.sql?raw";
import schema0017 from "../../src-tauri/migrations/0017_more_readings.sql?raw";
import schema0018 from "../../src-tauri/migrations/0018_fertiliser.sql?raw";
import schema0019 from "../../src-tauri/migrations/0019_care_repeat.sql?raw";
import schema0020 from "../../src-tauri/migrations/0020_sexes_qty.sql?raw";
import schema0021 from "../../src-tauri/migrations/0021_my_species.sql?raw";
import schema0022 from "../../src-tauri/migrations/0022_equipment_specs.sql?raw";
import schema0023 from "../../src-tauri/migrations/0023_specimen_extras.sql?raw";
import schema0024 from "../../src-tauri/migrations/0024_reading_notes.sql?raw";
import schema0025 from "../../src-tauri/migrations/0025_tank_id_indexes.sql?raw";
import schema0026 from "../../src-tauri/migrations/0026_reading_index_all_params.sql?raw";
import schema0027 from "../../src-tauri/migrations/0027_my_species_kh.sql?raw";
import schema0028 from "../../src-tauri/migrations/0028_accounting.sql?raw";
import schema0029 from "../../src-tauri/migrations/0029_breeding.sql?raw";
import schema0030 from "../../src-tauri/migrations/0030_breeding_reports.sql?raw";
import schema0031 from "../../src-tauri/migrations/0031_breeding_scientific_name.sql?raw";
import schema0032 from "../../src-tauri/migrations/0032_hobby_finance.sql?raw";
import type Database from "@tauri-apps/plugin-sql";

const MIGRATIONS: readonly string[] = [schema0001, schema0002, schema0003, schema0004, schema0005, schema0006, schema0007, schema0008, schema0009, schema0010, schema0011, schema0012, schema0013, schema0014, schema0015, schema0016, schema0017, schema0018, schema0019, schema0020, schema0021, schema0022, schema0023, schema0024, schema0025, schema0026, schema0027, schema0028, schema0029, schema0030, schema0031, schema0032];

export function makeTestDb(): Database {
  const sqlite = new DatabaseSync(":memory:");
  for (const schema of MIGRATIONS) {
    sqlite.exec(schema);
  }

  const toQ = (sql: string) => sql.replace(/\$(\d+)/g, "?$1");

  const api = {
    async execute(sql: string, params: unknown[] = []) {
      const r = sqlite.prepare(toQ(sql)).run(...(params as never[]));
      return { rowsAffected: Number(r.changes), lastInsertId: Number(r.lastInsertRowid) };
    },
    async select<T>(sql: string, params: unknown[] = []): Promise<T> {
      return sqlite.prepare(toQ(sql)).all(...(params as never[])) as T;
    },
    async close() {
      sqlite.close();
      return true;
    },
    async runTransaction(stmts: { sql: string; params?: unknown[] }[]) {
      sqlite.exec("BEGIN");
      try {
        for (const s of stmts) sqlite.prepare(toQ(s.sql)).run(...((s.params ?? []) as never[]));
        sqlite.exec("COMMIT");
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  };
  return api as unknown as Database;
}
