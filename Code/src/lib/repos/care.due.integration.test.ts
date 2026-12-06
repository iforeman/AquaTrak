import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb, getDb } from "../db";
import { careRepo } from "./care";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

async function seedTask(nextDue: string, task: string) {
  const db = await getDb();
  await db.execute(
    `INSERT INTO care_tasks
      (tank_id, task, frequency, interval_days, priority, notes, size_band, created_at, next_due, notification_base_id, notification_count)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    ["tank-x", task, "daily", 1, "low", "", "", "2024-01-01", nextDue, 0, 0]
  );
}

describe("care.listDue (integration)", () => {
  it("returns only tasks with next_due <= today, oldest first", async () => {
    const today = "2026-10-17";
    await seedTask("2026-10-15", "Past task");    // due earlier -> included
    await seedTask(today, "Due today");           // boundary, inclusive -> included
    await seedTask("2026-10-18", "Future task");  // not yet due -> excluded

    const due = await careRepo.listDue(today);

    expect(due.map((t) => t.task)).toEqual(["Past task", "Due today"]);
    expect(due.every((t) => t.next_due <= today)).toBe(true);
    expect(due.some((t) => t.task === "Future task")).toBe(false);
  });
});
