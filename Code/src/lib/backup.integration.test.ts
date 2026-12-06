import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { makeTestDb } from "./testdb";
import { setDbForTests, __resetDb } from "./db";
import { exportAll, importAll, exportSettings, importSettings, compact } from "./backup";
import { ledgerRepo } from "./repos/ledger";
import { getDb } from "./db";
import { settingsRepo } from "./repos/settings";
import { tanksRepo } from "./repos/tanks";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

const ev = { event_type: "note", title: "hello", subtitle: null, payload_json: null, photo_path: null, note: null, source_type: null, source_id: null };

describe("backup (integration)", () => {
  it("export → import round-trips", async () => {
    await ledgerRepo.add("t1", ev);
    const dump = await exportAll();
    await importAll(dump);
    expect((await ledgerRepo.listByTank("t1")).map(e => e.title)).toEqual(["hello"]);
  });

  it("rejects an injected column name and leaves data intact", async () => {
    await ledgerRepo.add("t1", ev);
    const bad = { tank_ledger_events: [{ "id) VALUES (1); DROP TABLE tanks; --": "x" }] };
    await expect(importAll(bad)).rejects.toThrow(/Invalid column/);
    expect(await ledgerRepo.listByTank("t1")).toHaveLength(1);
  });

  it("backs up every user table in the schema (only the image cache is left out)", async () => {
    const db = await getDb();
    const all = (await db.select<{ name: string }[]>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
    )).map((t) => t.name).filter((n) => n !== "species_images");
    const dump = await exportAll();
    expect(Object.keys(dump).sort()).toEqual(all.sort());
  });

  it("restores settings, and an older backup without a table leaves that table alone", async () => {
    await settingsRepo.set("ai:model", "m1");
    const dump = await exportAll();
    await settingsRepo.set("ai:model", "m2");
    await importAll(dump);
    expect(await settingsRepo.get("ai:model", "")).toBe("m1");

    await importAll({ tank_ledger_events: [] });
    expect(await settingsRepo.get("ai:model", "")).toBe("m1");
  });
});

describe("settings backup (integration)", () => {
  it("export then import copies every row into a fresh db and counts them", async () => {
    await settingsRepo.set("compact_after_backup", "1");
    await settingsRepo.set("ai:model", "mlx");
    await settingsRepo.set("currency", "EUR");
    const dump = await exportSettings();
    expect(dump.app).toBe("AquaTrak");
    expect(dump.kind).toBe("settings");
    expect(dump.rows).toHaveLength(3);

    __resetDb();
    setDbForTests(makeTestDb());
    const n = await importSettings(dump);
    expect(n).toBe(3);
    expect(await settingsRepo.get("compact_after_backup", "")).toBe("1");
    expect(await settingsRepo.get("ai:model", "")).toBe("mlx");
    expect(await settingsRepo.get("currency", "")).toBe("EUR");
  });

  it("rejects a file that is not an AquaTrak settings export", async () => {
    const db = await getDb();
    const before = (await db.select<{ n: number }[]>(`SELECT COUNT(*) AS n FROM settings`))[0]!.n;
    await expect(importSettings({ app: "Nyagua", kind: "settings" })).rejects.toThrow(
      "Not an AquaTrak settings file",
    );
    await expect(importSettings({ app: "AquaTrak", kind: "backup" })).rejects.toThrow(
      "Not an AquaTrak settings file",
    );
    await expect(
      importSettings({ app: "AquaTrak", kind: "settings", rows: [{ key: "a", value: 1 as unknown as string }] }),
    ).rejects.toThrow("Not an AquaTrak settings file");
    const after = (await db.select<{ n: number }[]>(`SELECT COUNT(*) AS n FROM settings`))[0]!.n;
    expect(after).toBe(before);
  });

  it("compacts and returns before/after sizes with after <= before", async () => {
    await settingsRepo.set("big", "x".repeat(20000));
    const { before, after } = await compact();
    expect(typeof before).toBe("number");
    expect(typeof after).toBe("number");
    expect(after).toBeLessThanOrEqual(before);
  });
});

describe("tank delete cascade", () => {
  it("removes the tank's rows in every tank-keyed table, removals included", async () => {
    const db = await getDb();
    await tanksRepo.create({ id: "t1", name: "A", tank_kit_id: "", plants: "none", is_quarantine: 0, is_breeding: 0, filtration_config: null, ledger_enabled: 0 });
    await db.execute(
      "INSERT INTO removals (tank_id, item_type, quantity, removed_iso, created_at) VALUES ($1, 'fauna', 1, '2026-01-01', '2026-01-01')",
      ["t1"],
    );
    await tanksRepo.remove("t1");
    const tablesWithTank = (await db.select<{ name: string }[]>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND sql LIKE '%tank_id%' AND sql NOT LIKE '%primary_tank_id%'",
    )).map((t) => t.name);
    for (const t of tablesWithTank) {
      const [{ n }] = (await db.select<{ n: number }[]>(`SELECT COUNT(*) AS n FROM ${t} WHERE tank_id = $1`, ["t1"])) as [{ n: number }];
      expect([t, n]).toEqual([t, 0]);
    }
  });
});

describe("backup restore is all or nothing", () => {
  it("a bad row rolls the whole restore back, keeping the old data", async () => {
    await ledgerRepo.add("t1", ev);
    const dump = await exportAll();
    const bad = { ...dump, tanks: [{ id: "x", name: null }] };
    await expect(importAll(bad as never)).rejects.toThrow();
    expect((await ledgerRepo.listByTank("t1")).map((e) => e.title)).toEqual(["hello"]);
  });

  it("a failed table read aborts the export instead of writing an empty table", async () => {
    const db = await getDb();
    const real = db.select.bind(db);
    vi.spyOn(db, "select").mockImplementation(((sql: string, p?: unknown[]) =>
      sql.includes("FROM tank_ledger_events") ? Promise.reject(new Error("locked")) : real(sql, p)) as never);
    await expect(exportAll()).rejects.toThrow(/Export failed for table tank_ledger_events/);
    vi.restoreAllMocks();
  });

  it("imports columns that only appear in a later row", async () => {
    await importAll({
      tank_ledger_events: [
        { id: "a", tank_id: "t1", event_type: "note", title: "one", occurred_at: "2026-01-01", created_at: "2026-01-01" },
        { id: "b", tank_id: "t1", event_type: "note", title: "two", occurred_at: "2026-01-02", created_at: "2026-01-02", note: "kept" },
      ],
    });
    const rows = await ledgerRepo.listByTank("t1");
    expect(rows.find((r) => r.id === "b")?.note).toBe("kept");
  });

  it("deleting a tank clears the startup default only when it pointed at that tank", async () => {
    await tanksRepo.create({ id: "t7", name: "C", tank_kit_id: "", plants: "none", is_quarantine: 0, is_breeding: 0, filtration_config: null, ledger_enabled: 0 });
    await settingsRepo.set("tank.default", "t7");
    await tanksRepo.remove("t7");
    expect(await settingsRepo.get("tank.default", "x")).toBe("");
  });

  it("tank delete also clears that tank's light/CO2 settings", async () => {
    await tanksRepo.create({ id: "t9", name: "B", tank_kit_id: "", plants: "none", is_quarantine: 0, is_breeding: 0, filtration_config: null, ledger_enabled: 0 });
    await settingsRepo.set("tank:t9:light", "High");
    await settingsRepo.set("tank:t99:light", "Low");
    await tanksRepo.remove("t9");
    expect(await settingsRepo.get("tank:t9:light", "gone")).toBe("gone");
    expect(await settingsRepo.get("tank:t99:light", "gone")).toBe("Low");
  });
});

