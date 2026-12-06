import { CareTask } from "../types";
import { getDb } from "../db";
import { ledgerRepo } from "./ledger";
import { tanksRepo } from "./tanks";
import { localIsoDate, addDays, parseIsoDate } from '../money';
import { nextDue } from "../careRecur";

export const careRepo = {
  async create(tankId: string, task: Omit<CareTask, 'id' | 'tank_id' | 'created_at' | 'next_due'>): Promise<CareTask> {
    const db = await getDb();
    const now = new Date().toISOString();
    
    const nextDueDate = nextDue(task, localIsoDate()) ?? addDays(parseIsoDate(localIsoDate()), task.interval_days);

    const careTaskWithDefaults = {
      tank_id: tankId,
      task: task.task,
      frequency: task.frequency,
      interval_days: task.interval_days,
      priority: task.priority,
      notes: task.notes || '',
      size_band: task.size_band || '',
      repeat_kind: task.repeat_kind ?? null,
      weekdays: task.weekdays ?? null,
      month_day: task.month_day ?? null,
      year_date: task.year_date ?? null,
      end_date: task.end_date ?? null,
      log_kind: task.log_kind ?? null,
      created_at: now,
      next_due: nextDueDate,
      notification_base_id: 0,
      notification_count: 0
    };
    
    const { lastInsertId } = await db.execute(
      `INSERT INTO care_tasks 
        (tank_id, task, frequency, interval_days, priority, notes, size_band, repeat_kind, weekdays, month_day, year_date, end_date, log_kind, created_at, next_due, notification_base_id, notification_count) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
      [
        careTaskWithDefaults.tank_id,
        careTaskWithDefaults.task,
        careTaskWithDefaults.frequency,
        careTaskWithDefaults.interval_days,
        careTaskWithDefaults.priority,
        careTaskWithDefaults.notes,
        careTaskWithDefaults.size_band,
        careTaskWithDefaults.repeat_kind,
        careTaskWithDefaults.weekdays,
        careTaskWithDefaults.month_day,
        careTaskWithDefaults.year_date,
        careTaskWithDefaults.end_date,
        careTaskWithDefaults.log_kind,
        careTaskWithDefaults.created_at,
        careTaskWithDefaults.next_due,
        careTaskWithDefaults.notification_base_id,
        careTaskWithDefaults.notification_count
      ]
    );
    
    const result = await db.select<CareTask[]>('SELECT * FROM care_tasks WHERE id = $1', [lastInsertId]);
    const row = result[0];
    if (!row) throw new Error("Care task was not saved");
    return row;
  },

  async listByTank(tankId: string): Promise<CareTask[]> {
    const db = await getDb();
    return await db.select<CareTask[]>('SELECT * FROM care_tasks WHERE tank_id = $1 ORDER BY next_due ASC', [tankId]);
  },

  async remove(taskId: number): Promise<void> {
    const db = await getDb();
    await db.execute('DELETE FROM care_tasks WHERE id = $1', [taskId]);
  },

  async listDue(today: string): Promise<CareTask[]> {
    const db = await getDb();
    return await db.select<CareTask[]>('SELECT * FROM care_tasks WHERE next_due <= $1 ORDER BY next_due', [today]);
  },

  async complete(taskId: number): Promise<void> {
    const db = await getDb();

    const taskResult = await db.select<CareTask[]>('SELECT * FROM care_tasks WHERE id = $1', [taskId]);
    const task = taskResult[0];

    if (!task) {
      throw new Error(`Task with ID ${taskId} not found`);
    }

    const next = nextDue(task, localIsoDate());

    const payload_json = task.log_kind ? JSON.stringify({ log_kind: task.log_kind }) : null;

    await ledgerRepo.add(task.tank_id, {
      event_type: 'care_done',
      title: `Completed: ${task.task}`,
      subtitle: null,
      payload_json,
      photo_path: null,
      note: null,
      source_type: 'care_task',
      source_id: String(taskId),
    });

    if (next === null) {
      await db.execute('DELETE FROM care_tasks WHERE id = $1', [taskId]);
      return;
    }
    await db.execute(
      'UPDATE care_tasks SET next_due = $1 WHERE id = $2',
      [next, taskId]
    );
  },

  async skip(id: number): Promise<void> {
    const db = await getDb();
    const [task] = await db.select<CareTask[]>('SELECT * FROM care_tasks WHERE id = $1', [id]);
    if (!task) {
      throw new Error(`Task with ID ${id} not found`);
    }
    const next = nextDue(task, task.next_due);
    if (next === null) {
      await db.execute('DELETE FROM care_tasks WHERE id = $1', [id]);
      return;
    }
    await db.execute('UPDATE care_tasks SET next_due = $1 WHERE id = $2', [next, id]);
  },

  async snooze(id: number): Promise<void> {
    const db = await getDb();
    const [task] = await db.select<CareTask[]>('SELECT * FROM care_tasks WHERE id = $1', [id]);
    if (!task) {
      throw new Error(`Task with ID ${id} not found`);
    }
    const today = localIsoDate();
    const next = addDays(parseIsoDate(task.next_due > today ? task.next_due : today), 1);
    await db.execute('UPDATE care_tasks SET next_due = $1 WHERE id = $2', [next, id]);
  },

  async copyToAll(id: number): Promise<number> {
    const db = await getDb();
    const [task] = await db.select<CareTask[]>('SELECT * FROM care_tasks WHERE id = $1', [id]);
    if (!task) {
      throw new Error(`Task with ID ${id} not found`);
    }
    const copyInput = {
      task: task.task,
      frequency: task.frequency,
      interval_days: task.interval_days,
      priority: task.priority,
      notes: task.notes,
      size_band: task.size_band,
      repeat_kind: task.repeat_kind ?? null,
      weekdays: task.weekdays ?? null,
      month_day: task.month_day ?? null,
      year_date: task.year_date ?? null,
      end_date: task.end_date ?? null,
      log_kind: task.log_kind ?? null,
      notification_base_id: 0,
      notification_count: 0,
    };
    let copied = 0;
    for (const tank of await tanksRepo.list()) {
      if (tank.id === task.tank_id) continue;
      await careRepo.create(tank.id, copyInput);
      copied++;
    }
    return copied;
  }
};