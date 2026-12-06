import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb, getDb } from "../db";
import { careRepo } from "./care";
import { ledgerRepo } from "./ledger";
import type { CareTask } from "../types";
import { addDays, localIsoDate, parseIsoDate } from "../money";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  setDbForTests(makeTestDb());
});
afterEach(() => {
  __resetDb();
  vi.useRealTimers();
});

describe("care + ledger (integration)", () => {
  it("add task → complete → ledger shows a care_done event", async () => {
    const tankId = "tank-1";

    const task = await careRepo.create(tankId, {
      task: "Water change",
      frequency: "weekly",
      interval_days: 7,
      priority: "high",
      notes: "",
      size_band: "",
      notification_base_id: 0,
      notification_count: 0,
    });

    expect(task.id).toBeTypeOf("number");
    expect(task.tank_id).toBe(tankId);
    expect(task.next_due).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const tasks = await careRepo.listByTank(tankId);
    expect(tasks).toHaveLength(1);

    await careRepo.complete(task.id);

    const events = await ledgerRepo.listByTank(tankId);
    expect(events).toHaveLength(1);
    expect(events[0]!.event_type).toBe("care_done");
    expect(events[0]!.source_id).toBe(String(task.id));
    expect(events[0]!.title).toContain("Water change");
  });

  it("ledger lists newest first", async () => {
    const tankId = "tank-2";
    await ledgerRepo.add(tankId, { event_type: "note", title: "first", subtitle: null, payload_json: null, photo_path: null, note: null, source_type: null, source_id: null });
    vi.setSystemTime(Date.now() + 5);
    await ledgerRepo.add(tankId, { event_type: "note", title: "second", subtitle: null, payload_json: null, photo_path: null, note: null, source_type: null, source_id: null });
    const events = await ledgerRepo.listByTank(tankId);
    expect(events.map((e) => e.title)).toEqual(["second", "first"]);
  });

  it("remove deletes a care task by id", async () => {
    const tankId = "tank-remove";
    const task = await careRepo.create(tankId, {
      task: "Dose K weekly",
      frequency: "weekly",
      interval_days: 7,
      priority: "medium",
      notes: "",
      size_band: "",
      notification_base_id: 0,
      notification_count: 0,
    });
    expect((await careRepo.listByTank(tankId))).toHaveLength(1);
    await careRepo.remove(task.id);
    expect((await careRepo.listByTank(tankId))).toHaveLength(0);
  });

  it("skip advances the next due date by the rule from the current next_due and writes no ledger row", async () => {
    const tankId = "tank-skip";
    const db = await getDb();
    await db.execute(
      `INSERT INTO care_tasks
        (tank_id, task, frequency, interval_days, priority, notes, size_band, repeat_kind, weekdays, created_at, next_due, notification_base_id, notification_count)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [tankId, "Weekly task", "weekly", 7, "low", "", "small", "weekly", "1", "2026-11-01", "2026-11-03", 0, 0]
    );
    const [task] = await db.select<CareTask[]>("SELECT * FROM care_tasks WHERE tank_id = $1", [tankId]);

    await careRepo.skip(task!.id);

    const after = await careRepo.listByTank(tankId);
    expect(after).toHaveLength(1);
    expect(after[0]!.next_due).toBe("2026-11-09"); // the next Monday strictly after 2026-11-03 (a Tuesday)
    expect(await ledgerRepo.listByTank(tankId)).toHaveLength(0); // skip writes no ledger row
  });

  it("snooze pushes the next due date one day later and writes no ledger row", async () => {
    const today = localIsoDate();
    const day = (n: number) => addDays(parseIsoDate(today), n);
    const db = await getDb();
    for (const [tankId, due] of [["tank-snooze", day(3)], ["tank-late", day(-5)]]) {
      await db.execute(
        `INSERT INTO care_tasks
          (tank_id, task, frequency, interval_days, priority, notes, size_band, created_at, next_due, notification_base_id, notification_count)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [tankId, "Water change", "weekly", 7, "low", "", "", today, due, 0, 0]
      );
      const [task] = await db.select<CareTask[]>("SELECT * FROM care_tasks WHERE tank_id = $1", [tankId]);
      await careRepo.snooze(task!.id);
    }

    expect((await careRepo.listByTank("tank-snooze"))[0]!.next_due).toBe(day(4));
    expect((await careRepo.listByTank("tank-late"))[0]!.next_due).toBe(day(1));
    expect(await ledgerRepo.listByTank("tank-snooze")).toHaveLength(0);
  });

  it("copyToAll copies the task onto every other tank", async () => {
    const db = await getDb();
    for (const id of ["tank-a", "tank-b"]) {
      await db.execute(
        `INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding, created_at, updated_at)
         VALUES ($1, $2, 'kit', 'none', 0, 0, '2026-01-01', '2026-01-01')`,
        [id, id]
      );
    }
    const task = await careRepo.create("tank-a", {
      task: "Weekly task",
      frequency: "weekly",
      interval_days: 7,
      priority: "low",
      notes: "",
      size_band: "small",
      notification_base_id: 0,
      notification_count: 0,
    });

    const copiedCount = await careRepo.copyToAll(task.id);
    expect(copiedCount).toBe(1);

    expect(await careRepo.listByTank("tank-a")).toHaveLength(1); // the source keeps only its own task
    const copied = await careRepo.listByTank("tank-b");
    expect(copied).toHaveLength(1);
    expect(copied[0]!.task).toBe("Weekly task");
    expect(copied[0]!.interval_days).toBe(7);
  });

  it("complete writes the task's log_kind into the ledger row's payload_json", async () => {
    const tankId = "tank-logkind";
    const task = await careRepo.create(tankId, {
      task: "Water change",
      frequency: "weekly",
      interval_days: 7,
      priority: "high",
      notes: "",
      size_band: "",
      log_kind: "water_change",
      notification_base_id: 0,
      notification_count: 0,
    });

    await careRepo.complete(task.id);

    const events = await ledgerRepo.listByTank(tankId);
    expect(events).toHaveLength(1);
    const [row] = events;
    expect(row!.event_type).toBe("care_done");
    expect(JSON.parse(row!.payload_json || "")).toEqual({ log_kind: "water_change" });
  });

  it("complete leaves payload_json null when the task has no log_kind", async () => {
    const tankId = "tank-nologkind";
    const task = await careRepo.create(tankId, {
      task: "Feed",
      frequency: "daily",
      interval_days: 1,
      priority: "medium",
      notes: "",
      size_band: "",
      notification_base_id: 0,
      notification_count: 0,
    });

    await careRepo.complete(task.id);

    const events = await ledgerRepo.listByTank(tankId);
    expect(events).toHaveLength(1);
    expect(events[0]!.payload_json).toBeNull();
  });
});
