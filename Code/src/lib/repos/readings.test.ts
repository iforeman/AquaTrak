import { describe, it, beforeEach, vi, expect } from 'vitest';
import { readingsRepo } from './readings';
import { setDbForTests, __resetDb } from '../db';

describe('readingsRepo', () => {
  let fakeDb: any;
  
  beforeEach(() => {
    __resetDb();
    
    fakeDb = {
      select: vi.fn(),
      execute: vi.fn()
    };
    
    setDbForTests(fakeDb);
  });
  
  it('create() inserts a reading with proper defaults and returns the created reading', async () => {
    const mockReading = {
      id: 1,
      tank_id: 'tank-1',
      date_iso: '2023-01-01',
      created_at: '2023-01-01T00:00:00.000Z',
      ammonia: 0.5,
      nitrite: 0.1,
      nitrate: 20,
      ph: 7.2,
      temperature: 24,
      fish_count: 5,
      fish_deaths: 0,
      algae_level: 2,
      gh: null,
      kh: null,
      tds: null,
      phosphate: null,
      chlorine: null
    };
    
    fakeDb.select.mockResolvedValue([mockReading]);
    fakeDb.execute.mockResolvedValue({ rowsAffected: 1, lastInsertId: 1 });
    
    const input = {
      ammonia: 0.5,
      nitrite: 0.1,
      nitrate: 20,
      ph: 7.2,
      temperature: 24,
      fish_count: 5,
      fish_deaths: 0,
      algae_level: 2,
      gh: null,
      kh: null,
      tds: null,
      phosphate: null,
      chlorine: null,
      conductivity: null,
      co2: null,
      iron: null,
      calcium: null,
      magnesium: null,
      copper: null,
      oxygen: null,
      salinity: null,
      iodine: null
    };
    
    const newReading = await readingsRepo.create('tank-1', input);
    
    expect(newReading).toEqual(mockReading);
  });
});