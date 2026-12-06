import { describe, it, expect } from 'vitest';
import {
  calculateVolume,
  calculateAll,
  PI,
  parseDims,
  buildSpecNotes,
} from './engine';

describe('TASK 2: 12-Shape Formula Verification', () => {
  it('1. Rectangular Gross Volume', () => {
    const dims = { length: 100, width: 50, height: 50 };
    const vol = calculateVolume('Rectangle', dims);
    expect(vol).toBe(100 * 50 * 50);
    
    const results = calculateAll('Rectangle', dims);
    expect(results?.volumeL).toBe(250);
  });

  it('2. Cube Gross Volume', () => {
    const dims = { side: 30, height: 30 };
    const vol = calculateVolume('Cube', dims);
    expect(vol).toBe(Math.pow(30, 3));
    
    const results = calculateAll('Cube', dims);
    expect(results?.volumeL).toBe(27);
  });

  it('3. Hexagon Gross Volume', () => {
    const dims = { side: 20, height: 50 };
    const vol = calculateVolume('Hexagon', dims);
    const expected = (3 / 2) * Math.sqrt(3) * Math.pow(20, 2) * 50;
    expect(vol).toBeCloseTo(expected, 2);
  });

  it('4. Octagon Gross Volume', () => {
    const dims = { side: 15, height: 40 };
    const vol = calculateVolume('Octagon', dims);
    const expected = 2 * (1 + Math.sqrt(2)) * Math.pow(15, 2) * 40;
    expect(vol).toBeCloseTo(expected, 2);
  });

  it('5. Flat-Back-Hexagon Gross Volume', () => {
    const dims = { length: 120, f_pane: 60, side: Math.hypot(30, 50), width: 85, height: 50 };
    const vol = calculateVolume('Flat-Back-Hexagon', dims);
    const expected = (120 * 85 - 30 * 50) * 50;
    expect(vol).toBeCloseTo(expected, 6);
  });

  it('6. Cylinder Gross Volume', () => {
    const dims = { radius: 20, height: 50 };
    const vol = calculateVolume('Cylinder', dims);
    const expected = PI * Math.pow(20, 2) * 50;
    expect(vol).toBe(expected);
  });

  it('7. Flat-Back-Cylinder Gross Volume', () => {
    const dims = { radius: 20, straight_depth: 40, length: 999, height: 50 };
    const vol = calculateVolume('Flat-Back-Cylinder', dims);
    const expected = (0.5 * PI * Math.pow(20, 2) + 2 * 20 * 40) * 50;
    expect(vol).toBe(expected);
  });

  it('8. Corner-Cylinder Gross Volume', () => {
    const dims = { radius: 50, height: 50 };
    const vol = calculateVolume('Corner-Cylinder', dims);
    const expected = (0.25 * PI * Math.pow(50, 2)) * 50;
    expect(vol).toBe(expected);
  });

  it('9. Corner-Pentagon Gross Volume', () => {
    const dims = { l_side: 60, s_side: 30, height: 50 };
    const vol = calculateVolume('Corner-Pentagon', dims);
    const expected = (Math.pow(60, 2) - 0.5 * Math.pow(60 - 30, 2)) * 50;
    expect(vol).toBe(expected);
  });

  it('10. L-Shaped Gross Volume', () => {
    const dims = { length: 120, width: 40, length2: 40, width2: 120, height: 50 };
    const vol = calculateVolume('L-Shaped', dims);
    const expected = (120 * 40 + 40 * 80) * 50;
    expect(vol).toBe(expected);
  });

  it('11. Corner-Prism Gross Volume', () => {
    const dims = { length: 50, width: 50, height: 50 };
    const vol = calculateVolume('Corner-Prism', dims);
    const expected = 0.5 * 50 * 50 * 50;
    expect(vol).toBe(expected);
  });

  it('12. Bow-Front Gross Volume', () => {
    const dims = { length: 100, e_width: 40, c_width: 50, height: 50 };
    const vol = calculateVolume('Bow-Front', dims);
    const ae = 100 / 2;
    const ed = 50 - 40;
    const ce = Math.pow(ae, 2) / ed;
    const ao = (ed + ce) / 2;
    const oe = ao - ed;
    const aob = 2 * Math.atan2(ae, oe);
    const area_segment = (aob * Math.pow(ao, 2)) / 2 - oe * ae;
    const expected = (100 * 40 + area_segment) * 50;
    expect(vol).toBeCloseTo(expected, 2);
  });
});

describe('TASK 3: Displacement Mathematical Parity', () => {
  it('Verifies Internal Displacement (0.87 Multiplier)', () => {
    const dims = { length: 100, width: 50, height: 50 };
    const results = calculateAll('Rectangle', dims);
    expect(results?.realL).toBe(250 * 0.87);
  });

  it('Verifies Substrate Displacement Subtraction', () => {
    const dims = { length: 100, width: 50, height: 50, substrate_depth: 10 };
    const results = calculateAll('Rectangle', dims);
    expect(results?.usefulL).toBe(167.5);
  });

  it('Verifies Hardware, Decor, and Livestock Displacement', () => {
    const dims = { 
      length: 100, width: 50, height: 50, 
      substrate_depth: 5,
      hardware_displacement: 5,
      decor_displacement: 10,
      livestock_displacement: 2
    };
    const results = calculateAll('Rectangle', dims);
    expect(results?.netWaterL).toBe(175.5);
  });

  it('Ensures Strict Numeric Types & No NaN/Any', () => {
    const dims = { length: 100, width: 50, height: 50 };
    const results = calculateAll('Rectangle', dims);
    
    expect(typeof results?.volumeL).toBe('number');
    expect(typeof results?.realL).toBe('number');
    expect(typeof results?.usefulL).toBe('number');
    expect(typeof results?.netWaterL).toBe('number');
    
    expect(results?.volumeL).not.toBeNaN();
    expect(results?.realL).not.toBeNaN();
  });
});

describe('Extraction fixes', () => {
  it('Cube substrate uses the true footprint, not an unrelated height', () => {
    const results = calculateAll('Cube', { side: 40, height: 50, substrate_depth: 5 });
    expect(results?.usefulL).toBeCloseTo(64 * 0.87 - 8, 6);
  });

  it('Flat-Back-Cylinder defaults to a plain half cylinder', () => {
    const vol = calculateVolume('Flat-Back-Cylinder', { radius: 30, height: 50 });
    expect(vol).toBeCloseTo(0.5 * PI * 900 * 50, 6);
  });

  it.each([
    ['leg wider than overall length', { length: 50, width: 40, length2: 60, width2: 120 }],
    ['arm wider than overall width', { length: 120, width: 130, length2: 40, width2: 120 }],
  ])('L-Shaped rejects %s', (_, dims) => {
    expect(calculateAll('L-Shaped', { ...dims, height: 50 })).toBeNull();
  });

  it.each([
    ['front pane wider than back', { length: 60, f_pane: 120, side: 40, width: 85 }],
    ['side too short to span the inset', { length: 120, f_pane: 60, side: 20, width: 85 }],
    ['side deeper than the tank', { length: 120, f_pane: 60, side: 100, width: 40 }],
  ])('Flat-Back-Hexagon rejects %s', (_, dims) => {
    expect(calculateAll('Flat-Back-Hexagon', { ...dims, height: 50 })).toBeNull();
  });

  it('Weight alerts come in both units, and spec notes stay metric', () => {
    const results = calculateAll('Rectangle', { length: 100, width: 50, height: 50, substrate_depth: 5 })!;
    expect(results.alerts.map(a => a.message)).toEqual([
      'Weight Warning: ~266kg. Verify stand rating.',
      'Critical Load: 266kg exceeds typical floor rating.',
    ]);
    const lbs = Math.round(results.weightFullLbs);
    expect(results.alerts.map(a => a.messageImperial)).toEqual([
      `Weight Warning: ~${lbs}lbs. Verify stand rating.`,
      `Critical Load: ${lbs}lbs exceeds typical floor rating.`,
    ]);
    expect(buildSpecNotes(results)).toContain('Critical Load: 266kg');
  });

  it('parseDims converts displacements (only) from US gallons', () => {
    const dims = parseDims({ length: '10', hardware_displacement: '1', height: 'bad' }, 'US Gal');
    expect(dims).toEqual({ length: 10, hardware_displacement: 3.78541, height: 0 });
  });

  it('buildSpecNotes keeps user notes and replaces its own block', () => {
    const results = calculateAll('Rectangle', { length: 100, width: 50, height: 50 })!;
    const once = buildSpecNotes(results, 'My notes');
    expect(once.startsWith('My notes\n\n---')).toBe(true);
    expect(buildSpecNotes(results, once)).toBe(once);
  });
});

describe('TASK 4: Edge-Case Dimension Auditing', () => {
  const edgeCases = [
    { label: 'Zero Dimensions', dims: { length: 0, width: 0, height: 0 } },
    { label: 'Negative Dimensions', dims: { length: -100, width: 50, height: 50 } },
    { label: 'Extreme Integers', dims: { length: 1000000, width: 1000000, height: 1000000 } },
    { label: 'Partial Dimensions', dims: { length: 100 } },
    { label: 'NaN Inputs', dims: { length: NaN, width: 50, height: 50 } as any },
  ];

  edgeCases.forEach(({ label, dims }) => {
    it(`Gracefully handles ${label}`, () => {
      const results = calculateAll('Rectangle', dims);
      if (dims.length === 1000000) {
        expect(results?.volumeL).toBeGreaterThan(0);
      } else {
        if (results) {
          expect(results.volumeL).toBeGreaterThanOrEqual(0);
          expect(results.volumeL).not.toBeNaN();
        } else {
          expect(results).toBeNull();
        }
      }
    });
  });

  it('Verifies Precision Parity for Bow-Front Arc Edge Case', () => {
    const dims = { length: 100, e_width: 50, c_width: 40, height: 50 };
    const results = calculateAll('Bow-Front', dims);
    expect(results).toBeNull();
  });
});
