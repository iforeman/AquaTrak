import { describe, it, expect } from 'vitest';
import { entryTitle, hasStockEffect, maintenanceTitle } from './AddLogEntry';

describe('entryTitle', () => {
  it('joins the label, quantity and item with a multiplier', () => {
    expect(entryTitle('Birth', 3, 'Guppy')).toBe('Birth: 3 × Guppy');
    expect(entryTitle('Purchase', 1, 'Neon tetra')).toBe('Purchase: 1 × Neon tetra');
    expect(entryTitle('Multiplication', 4, 'Anubias')).toBe('Multiplication: 4 × Anubias');
  });

  it('returns the label alone when the item is blank', () => {
    expect(entryTitle('Water tests', 1, '')).toBe('Water tests');
    expect(entryTitle('Task / Maintenance', 1, '   ')).toBe('Task / Maintenance');
  });
});

describe('hasStockEffect', () => {
  it('is true only for the three life / multiplication kinds', () => {
    expect(hasStockEffect('fish_birth')).toBe(true);
    expect(hasStockEffect('invert_birth')).toBe(true);
    expect(hasStockEffect('plant_multiplied')).toBe(true);
  });

  it('is false for every other kind', () => {
    expect(hasStockEffect('fish_death')).toBe(false);
    expect(hasStockEffect('fish_purchase')).toBe(false);
    expect(hasStockEffect('plant_purchase')).toBe(false);
    expect(hasStockEffect('water_test')).toBe(false);
    expect(hasStockEffect('expense')).toBe(false);
    expect(hasStockEffect('income')).toBe(false);
    expect(hasStockEffect('task')).toBe(false);
  });
});

describe('maintenanceTitle', () => {
  it('makes a water change title from its litres', () => {
    const title = maintenanceTitle('water_change', 'Water change', { litres: 30, percent: null, dose: null });
    expect(title).toContain('30 L');
    expect(title).toBe('Water change 30 L');
  });

  it('adds the percent in parentheses when it is given', () => {
    expect(maintenanceTitle('water_change', 'Water change', { litres: 75, percent: 25, dose: null })).toBe(
      'Water change 75 L (25%)',
    );
  });

  it('writes the fertiliser dose in millilitres', () => {
    expect(maintenanceTitle('fert_dose', 'Fertiliser dose', { litres: null, percent: null, dose: 5 })).toBe(
      'Fertiliser dose 5 ml',
    );
  });

  it('is just the label for the measure-free maintenance kinds', () => {
    expect(maintenanceTitle('filter_clean', 'Filter clean', { litres: null, percent: null, dose: null })).toBe('Filter clean');
    expect(maintenanceTitle('gravel_clean', 'Gravel clean', { litres: null, percent: null, dose: null })).toBe('Gravel clean');
    expect(maintenanceTitle('note', 'Note', { litres: null, percent: null, dose: null })).toBe('Note');
  });
});
