import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import TankTabs, { pathForTank, tankGroups, tankIdFromPath } from './TankTabs';

const render = (pathname: string): string =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[pathname]}>
      <TankTabs pathname={pathname} />
    </MemoryRouter>,
  );

describe('tankGroups (look)', () => {
  it('gives 6 groups covering 14 pages for a tank id', () => {
    const groups = tankGroups('t1');
    expect(groups).toHaveLength(6);
    expect(groups.map((g) => g.label)).toEqual([
      'Aquarium',
      'Livestock',
      'Equipment',
      'Water values',
      'Tasks schedule',
      'Notes',
    ]);
    expect(groups.reduce((n, g) => n + g.pages.length, 0)).toBe(14);
  });

  it('builds the page paths on the tank id', () => {
    expect(tankGroups('t1')).toMatchObject([
      {
        label: 'Aquarium',
        pages: [
          { label: 'Overview', path: '/tank/t1' },
          { label: 'Statistics', path: '/tank/t1/stats' },
          { label: 'Scape', path: '/tank/t1/scape' },
        ],
      },
      {
        label: 'Livestock',
        pages: [
          { label: 'Stock', path: '/stock/t1' },
          { label: 'Plants', path: '/tank/t1/plants' },
        ],
      },
      {
        label: 'Equipment',
        pages: [
          { label: 'Equipment', path: '/tank/t1/equipment' },
          { label: 'Storeroom', path: '/tank/t1/storeroom' },
          { label: 'Pantry', path: '/tank/t1/pantry' },
        ],
      },
      {
        label: 'Water values',
        pages: [
          { label: 'Water tests', path: '/tank/t1/test' },
          { label: 'Cycle', path: '/tank/t1/cycle' },
          { label: 'Fix', path: '/tank/t1/fix' },
          { label: 'Fertiliser', path: '/tank/t1/fertiliser' },
        ],
      },
      {
        label: 'Tasks schedule',
        pages: [
          { label: 'Care', path: '/care/t1' },
        ],
      },
      {
        label: 'Notes',
        pages: [
          { label: 'Logbook', path: '/tank/t1/log' },
        ],
      },
    ]);
  });

  it('gives unique page paths for a tank id', () => {
    const paths = tankGroups('t1').flatMap((g) => g.pages.map((p) => p.path));
    expect(paths).toHaveLength(14);
    expect(new Set(paths)).toHaveLength(14);
  });
});

describe('tankIdFromPath (look)', () => {
  it('reads the id off tank, stock and care screens, folding the plants sub-route', () => {
    expect(tankIdFromPath('/tank/t1')).toBe('t1');
    expect(tankIdFromPath('/tank/t1/test')).toBe('t1');
    expect(tankIdFromPath('/tank/t1/plants')).toBe('t1');
    expect(tankIdFromPath('/stock/t1')).toBe('t1');
    expect(tankIdFromPath('/care/t1')).toBe('t1');
  });

  it('returns null on the scan screen and anywhere else', () => {
    expect(tankIdFromPath('/tank/scan')).toBeNull();
    expect(tankIdFromPath('/settings')).toBeNull();
    expect(tankIdFromPath('/aquadex/neon')).toBeNull();
  });
});

describe('pathForTank', () => {
  it('keeps the page and swaps the tank', () => {
    expect(pathForTank('/tank/a', 'b')).toBe('/tank/b');
    expect(pathForTank('/tank/a/cycle', 'b')).toBe('/tank/b/cycle');
    expect(pathForTank('/stock/a', 'b')).toBe('/stock/b');
    expect(pathForTank('/tank/tank/test', 'b')).toBe('/tank/b/test');
  });

  it('stays put on the same tank or off a tank page', () => {
    expect(pathForTank('/tank/a', 'a')).toBeNull();
    expect(pathForTank('/settings', 'b')).toBeNull();
    expect(pathForTank('/tank/scan', 'b')).toBeNull();
  });
});

describe('TankTabs (look)', () => {
  it('marks the Water values section and its sub-tabs current on a water page', () => {
    const html = render('/tank/t1/cycle');
    expect(html).toContain('aria-label="Tank sections"');
    expect(html).toMatch(/href="\/tank\/t1\/test"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/tank\/t1\/test"/);
    expect(html).toContain('aria-label="Water values pages"');
    expect(html).toMatch(/href="\/tank\/t1\/cycle"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/tank\/t1\/cycle"/);
  });

  it('shows an Aquarium sub-tab row when the open group has more than one page', () => {
    const html = render('/tank/t1');
    expect(html).toContain('aria-label="Tank sections"');
    expect(html).toContain('aria-label="Aquarium pages"');
  });

  it('marks the Notes tab current and draws no sub-tab row on the logbook', () => {
    const html = render('/tank/t1/log');
    expect(html).toMatch(/href="\/tank\/t1\/log"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/tank\/t1\/log"/);
    expect(html).not.toContain('aria-label="Notes pages"');
  });

  it('draws the tabs as rounded-xl neu-btns, not rounded-full', () => {
    const html = render('/tank/t1');
    expect(html).toContain('rounded-xl');
    expect(html).not.toContain('rounded-full');
  });

  it('renders nothing on the edit screen and off any tank record', () => {
    expect(render('/tank/t1/edit')).toBe('');
    expect(render('/settings')).toBe('');
  });
});
