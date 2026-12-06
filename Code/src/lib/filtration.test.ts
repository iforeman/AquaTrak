import { describe, it, expect } from 'vitest';
import {
  lookupTankCapMax,
  lookupTurnoverBand,
  computeFiltrationMultiplier,
  OVERRIDE_CAP
} from './filtration';

describe('filtration', () => {
  it('lookupTankCapMax works correctly', () => {
    expect(lookupTankCapMax(30)).toBe(1.15);
    expect(lookupTankCapMax(150)).toBe(1.30);
  });

  it('lookupTurnoverBand works correctly', () => {
    expect(lookupTurnoverBand(5)).toBe(1.08);
  });

  it('computeFiltrationMultiplier clamps override multiplier to 3.0', () => {
    const result = computeFiltrationMultiplier(200, {
      simpleMode: true,
      filterType: 'unknown',
      mediaLevel: 'stock',
      maturity: 'newOrUnsure'
    });
    
    expect(result).toBeLessThanOrEqual(OVERRIDE_CAP);
  });

  it('computeFiltrationMultiplier works in simple mode', () => {
    const result = computeFiltrationMultiplier(200, {
      simpleMode: true,
      filterType: 'canister',
      mediaLevel: 'highBio',
      maturity: 'mature'
    });
    
    expect(result).toBeGreaterThanOrEqual(1.0);
    expect(result).toBeLessThanOrEqual(lookupTankCapMax(200));
  });

  it('computeFiltrationMultiplier works in advanced mode', () => {
    const result = computeFiltrationMultiplier(100, {
      simpleMode: false,
      filterType: 'canister',
      ratedFlowLph: 500,
      mediaLevel: 'highBio',
      maturity: 'mature'
    });
    
    expect(result).toBeCloseTo(1.08, 3);
  });
});