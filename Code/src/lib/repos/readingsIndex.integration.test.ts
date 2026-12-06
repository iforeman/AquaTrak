import { describe, it, expect } from "vitest";
import { makeTestDb } from "../testdb";

const plan = async (sql: string, params: unknown[]) => {
  const rows = await makeTestDb().select<{ detail: string }[]>(`EXPLAIN QUERY PLAN ${sql}`, params);
  return rows.map((r) => r.detail).join(" | ");
};

describe("water_readings index (0026)", () => {
  it("serves the chart series from the covering index, in test-time order", async () => {
    const p = await plan(
      `SELECT date_iso, nitrite, nitrate, ph, gh, kh, conductivity, co2, ammonia, temperature, tds,
         phosphate, iron, calcium, magnesium, copper, oxygen, salinity, iodine
       FROM water_readings WHERE tank_id = $1 AND date_iso >= $2 ORDER BY date_iso, tested_at, id`,
      ["t", "2026-01-01"],
    );
    expect(p).toContain("COVERING INDEX idx_readings_by_date");
    expect(p).not.toContain("TEMP B-TREE");
  });

  it("serves the newest-first readings list without a sort", async () => {
    const p = await plan("SELECT * FROM water_readings WHERE tank_id = $1 ORDER BY date_iso DESC, tested_at DESC, id DESC", ["t"]);
    expect(p).toContain("idx_readings_by_date");
    expect(p).not.toContain("TEMP B-TREE");
  });
});
