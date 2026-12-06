import { describe, it, beforeEach, vi, expect } from 'vitest';
import { tanksRepo } from './tanks';
import { setDbForTests, __resetDb } from '../db';

describe('tanksRepo', () => {
  let fakeDb: any;
  
  beforeEach(() => {
    __resetDb();
    
    fakeDb = {
      select: vi.fn(),
      execute: vi.fn()
    };
    
    setDbForTests(fakeDb);
  });
  
  it('create() inserts with 10 columns and an ISO updated_at', async () => {
    fakeDb.select.mockResolvedValue([
      {
        id: 'tank-1',
        name: 'Test Tank',
        tank_kit_id: 'kit-1',
        plants: '',
        is_quarantine: 0,
        is_breeding: 0,
        filtration_config: null,
        ledger_enabled: 0,
        created_at: '2023-01-01T00:00:00.000Z',
        updated_at: '2023-01-01T00:00:00.000Z'
      }
    ]);
    
    fakeDb.runTransaction = vi.fn().mockResolvedValue(undefined);
    setDbForTests(fakeDb);

    const newTank = await tanksRepo.create({
      id: 'tank-1',
      name: 'Test Tank',
      tank_kit_id: 'kit-1',
      plants: '',
      is_quarantine: 0,
      is_breeding: 0,
      filtration_config: null,
      ledger_enabled: 0
    });
    
    const stmts = fakeDb.runTransaction.mock.calls[0][0];
    expect(stmts).toHaveLength(1);
    expect(stmts[0].sql).toContain('INSERT INTO tanks');
    expect(stmts[0].params).toEqual(
      expect.arrayContaining([
        'tank-1',
        'Test Tank',
        'kit-1',
        '',
        0,
        0,
        null,
        0,
        expect.any(String), // created_at
        expect.any(String)  // updated_at
      ])
    );
    
    expect(newTank.updated_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.(\d{3}Z|Z)$/);
  });
  
  it('createWithKit() commits the kit insert and the tank insert in one transaction', async () => {
    fakeDb.runTransaction = vi.fn().mockResolvedValue(undefined);
    fakeDb.select.mockResolvedValue([]);
    setDbForTests(fakeDb);

    const tank = await tanksRepo.createWithKit(
      { brand: 'Custom', model: 'Mine', width_cm: 60, depth_cm: 30, height_cm: 40 },
      { id: 't9', name: 'Mine', plants: '', is_quarantine: 0, is_breeding: 0, filtration_config: null, ledger_enabled: 0 },
    );

    const stmts = fakeDb.runTransaction.mock.calls[0][0];
    expect(stmts).toHaveLength(2);
    expect(stmts[0].sql).toContain('INSERT INTO custom_kits');
    expect(stmts[1].sql).toContain('INSERT INTO tanks');
    expect(tank.tank_kit_id).toBe(stmts[0].params[0]);
    expect(stmts[1].params[2]).toBe(stmts[0].params[0]);
  });

  it('setPlantConfig() writes the typed light and co2 keys in one transaction; getPlantConfig() reads them back', async () => {
    fakeDb.runTransaction = vi.fn().mockResolvedValue(undefined);
    setDbForTests(fakeDb);
    await tanksRepo.setPlantConfig('t1', { light: 'High', co2: true });
    const stmts = fakeDb.runTransaction.mock.calls[0][0];
    expect(stmts.map((s: any) => s.params)).toEqual([['tank:t1:light', 'High'], ['tank:t1:co2', 'true']]);

    fakeDb.runTransaction.mockClear();
    await tanksRepo.setPlantConfig('t1', { co2: false });
    expect(fakeDb.runTransaction.mock.calls[0][0].map((s: any) => s.params)).toEqual([['tank:t1:co2', 'false']]);

    fakeDb.select.mockResolvedValueOnce([{ key: 'tank:t1:light', value: 'Medium' }, { key: 'tank:t1:co2', value: 'true' }]);
    expect(await tanksRepo.getPlantConfig('t1')).toEqual({ light: 'Medium', co2: true });
    fakeDb.select.mockResolvedValueOnce([]);
    expect(await tanksRepo.getPlantConfig('t1')).toEqual({ light: 'Low', co2: false });
  });

  it('remove() deletes the tank and its children in one transaction', async () => {
    fakeDb.runTransaction = vi.fn().mockResolvedValue(undefined);
    setDbForTests(fakeDb);
    await tanksRepo.remove('tank-1');

    expect(fakeDb.runTransaction).toHaveBeenCalledTimes(1);
    const stmts = fakeDb.runTransaction.mock.calls[0][0];
    expect(stmts[stmts.length - 1]).toEqual({ sql: 'DELETE FROM tanks WHERE id = $1', params: ['tank-1'] });
    expect(stmts).toContainEqual({ sql: 'DELETE FROM stock WHERE tank_id = $1', params: ['tank-1'] });
    expect(fakeDb.execute).not.toHaveBeenCalled();
  });
});