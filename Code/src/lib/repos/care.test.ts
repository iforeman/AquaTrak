import { describe, it, beforeEach, afterEach, vi, expect } from 'vitest';
import { careRepo } from './care';
import { setDbForTests, __resetDb } from '../db';

describe('careRepo', () => {
  let fakeDb: any;
  
  beforeEach(() => {
    __resetDb();
    
    fakeDb = {
      select: vi.fn(),
      execute: vi.fn()
    };
    
    setDbForTests(fakeDb);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2023, 0, 8, 12, 0, 0));
  });
  afterEach(() => vi.useRealTimers());
  
  it('create() inserts a care task and returns the created task', async () => {
    const mockTask = {
      id: 1,
      tank_id: 'tank-1',
      task: 'Water change',
      frequency: 'weekly',
      interval_days: 7,
      priority: 'medium',
      notes: 'Regular water change',
      size_band: '',
      created_at: '2023-01-01T00:00:00.000Z',
      next_due: '2023-01-08',
      notification_base_id: 0,
      notification_count: 0
    };
    
    fakeDb.select.mockResolvedValue([mockTask]);
    fakeDb.execute.mockResolvedValue({ rowsAffected: 1, lastInsertId: 1 });
    
    const input = {
      task: 'Water change',
      frequency: 'weekly',
      interval_days: 7,
      priority: 'medium',
      notes: 'Regular water change',
      size_band: '',
      notification_base_id: 0,
      notification_count: 0
    };
    
    const newTask = await careRepo.create('tank-1', input);
    
    expect(newTask).toEqual(mockTask);
  });
  
  it('complete() updates next_due date', async () => {
    const mockTask = {
      id: 1,
      tank_id: 'tank-1',
      task: 'Water change',
      frequency: 'weekly',
      interval_days: 7,
      priority: 'medium',
      notes: 'Regular water change',
      size_band: '',
      created_at: '2023-01-01T00:00:00.000Z',
      next_due: '2023-01-08',
      notification_base_id: 0,
      notification_count: 0
    };
    
    fakeDb.select.mockResolvedValue([mockTask]);
    fakeDb.execute.mockResolvedValue(undefined);
    
    await careRepo.complete(1);
    
    expect(fakeDb.execute).toHaveBeenCalledWith(
      'UPDATE care_tasks SET next_due = $1 WHERE id = $2',
      ['2023-01-15', 1] // weekly, 7 days after the faked 2023-01-08
    );
  });
});