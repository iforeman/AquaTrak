import { Fragment, useState, type ChangeEvent, type ReactNode } from 'react';
import { LevelBadge } from '../ui/levelBadge';
import { DenseTable } from '../ui/page';
import { rangeFor, rangeLevel, type RangeParam } from '../../lib/waterRanges';
import { hardnessLabel, hardnessToDisplay, tempToDisplay, type HardnessUnit, type TempUnit } from '../../lib/units';
import type { WaterReading } from '../../lib/types';

export const WATER_TEST_FIELDS = [
  'ammonia', 'nitrite', 'nitrate', 'ph', 'temperature', 'kh', 'gh', 'tds', 'conductivity', 'co2', 'phosphate',
  'chlorine', 'iron', 'calcium', 'magnesium', 'copper', 'oxygen', 'salinity', 'iodine',
] as const;
export type WaterTestField = (typeof WATER_TEST_FIELDS)[number];

export type WaterTestGroup = 'Nitrogen cycle' | 'Core' | 'Nutrients and gases' | 'Minerals and other';

export interface WaterTestRow {
  name: WaterTestField;
  label: string;
  unit: string;
  step: string;
  group: WaterTestGroup;
  safe: string;
}

export interface WaterTestLabels {
  temperature: string;
  kh: string;
  conductivity: { label: string; unit: string };
  salinity: { label: string; unit: string };
}

const trim = (n: number) => String(Math.round(n * 100) / 100);

export function waterTestRows(l: WaterTestLabels, tempUnit: TempUnit, hardness: HardnessUnit): WaterTestRow[] {
  const ppm = (name: WaterTestField, label: string, group: WaterTestGroup, step = '0.01') => ({ name, label, unit: 'ppm', step, group });
  const rows: Omit<WaterTestRow, 'safe'>[] = [
    ppm('ammonia', 'Ammonia', 'Nitrogen cycle'),
    ppm('nitrite', 'Nitrite', 'Nitrogen cycle'),
    ppm('nitrate', 'Nitrate', 'Nitrogen cycle'),
    { name: 'ph', label: 'pH', unit: '', step: '0.1', group: 'Core' },
    { name: 'temperature', label: l.temperature, unit: tempUnit === 'F' ? '°F' : '°C', step: '0.1', group: 'Core' },
    { name: 'kh', label: l.kh, unit: hardnessLabel(hardness, 'kh'), step: '0.1', group: 'Core' },
    { name: 'gh', label: 'GH', unit: hardnessLabel(hardness, 'gh'), step: '0.1', group: 'Core' },
    ppm('tds', 'TDS', 'Core'),
    { name: 'conductivity', label: l.conductivity.label, unit: l.conductivity.unit, step: '0.01', group: 'Core' },
    ppm('co2', 'CO₂', 'Nutrients and gases'),
    ppm('phosphate', 'Phosphate', 'Nutrients and gases'),
    ppm('chlorine', 'Chlorine', 'Nutrients and gases'),
    ppm('iron', 'Iron', 'Minerals and other'),
    ppm('calcium', 'Calcium', 'Minerals and other'),
    ppm('magnesium', 'Magnesium', 'Minerals and other'),
    ppm('copper', 'Copper', 'Minerals and other'),
    { name: 'oxygen', label: 'Oxygen', unit: 'mg/l', step: '0.01', group: 'Minerals and other' },
    { name: 'salinity', label: l.salinity.label, unit: l.salinity.unit, step: '0.01', group: 'Minerals and other' },
    ppm('iodine', 'Iodine', 'Minerals and other'),
  ];
  return rows.map((r) => {
    const range = rangeFor(r.name as RangeParam);
    if (!range) return { ...r, safe: '' };
    const conv = (v: number) => (r.name === 'kh' || r.name === 'gh' ? hardnessToDisplay(v, hardness) : v);
    const lo = trim(conv(range.safeMin)), hi = trim(conv(range.safeMax));
    return { ...r, safe: `${lo === hi ? lo : `${lo}–${hi}`}${r.unit ? ` ${r.unit}` : ''}` };
  });
}

export function generalLevel(name: WaterTestField, raw: string, dh?: string) {
  const v = Number(dh ?? raw);
  if (raw.trim() === '' || !Number.isFinite(v) || !rangeFor(name as RangeParam)) return null;
  return rangeLevel(name as RangeParam, v);
}

export function WaterTestTable({
  rows,
  values,
  onChange,
  status,
  note,
  onRemove,
}: {
  rows: readonly WaterTestRow[];
  values: Record<WaterTestField, string>;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  status: (name: WaterTestField) => ReactNode;
  note?: (name: WaterTestField) => ReactNode;
  onRemove?: (name: WaterTestField) => void;
}) {
  let group = '';
  return (
    <DenseTable label="Water test readings" cols={ENTRY_COLS}>
      <thead>
        <tr>
          <th scope="col">Parameter</th>
          <th scope="col">Reading</th>
          <th scope="col">Unit</th>
          <th scope="col">Safe range</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const head = r.group !== group ? (group = r.group) : null;
          const extra = note?.(r.name);
          return (
            <Fragment key={r.name}>
              {head ? (
                <tr>
                  <th scope="colgroup" colSpan={5} className="text-xs font-semibold uppercase text-[var(--neu-text)]">
                    {head}
                  </th>
                </tr>
              ) : null}
              <tr>
                <th scope="row" className="font-semibold text-[var(--neu-text)]">
                  <label htmlFor={r.name}>{r.label}</label>
                  {onRemove ? (
                    <button
                      type="button"
                      aria-label={`Remove ${r.label}`}
                      title="Remove from this test"
                      onClick={() => onRemove(r.name)}
                      className="ml-2 rounded-full px-1.5 text-xs whitespace-nowrap text-[var(--neu-text-muted)] hover:text-[var(--neu-bad)]"
                    >
                      × Remove
                    </button>
                  ) : null}
                </th>
                <td>
                  <input
                    id={r.name}
                    name={r.name}
                    type="number"
                    step={r.step}
                    value={values[r.name]}
                    onChange={onChange}
                    className="neu-inset w-24 px-2 py-1 align-middle text-sm tabular-nums"
                  />
                  {extra ? <div className="ml-2 inline-block max-w-[calc(100%-6.5rem)] align-middle text-xs">{extra}</div> : null}
                </td>
                <td className="text-[var(--neu-text-muted)] whitespace-nowrap">{r.unit || '—'}</td>
                <td className="text-[var(--neu-text-muted)] tabular-nums whitespace-nowrap">{r.safe || '—'}</td>
                <td>{status(r.name)}</td>
              </tr>
            </Fragment>
          );
        })}
      </tbody>
    </DenseTable>
  );
}

const ENTRY_COLS = ['20%', '42%', '8%', '14%', '16%'] as const;

export function historyColumns(readings: readonly WaterReading[]): WaterTestField[] {
  return WATER_TEST_FIELDS.filter((f) => readings.some((r) => typeof r[f] === 'number'));
}

export function historyCell(r: WaterReading, f: WaterTestField, tempUnit: TempUnit, hardness: HardnessUnit): string {
  const v = r[f];
  if (typeof v !== 'number') return '';
  if (f === 'temperature') return trim(tempToDisplay(v, tempUnit));
  if (f === 'kh' || f === 'gh') return String(Math.round(hardnessToDisplay(v, hardness) * 10) / 10);
  return trim(v);
}

const HISTORY_FIRST = 10;

export function WaterTestHistory({
  readings,
  rows,
  tempUnit,
  hardness,
}: {
  readings: readonly WaterReading[];
  rows: readonly WaterTestRow[];
  tempUnit: TempUnit;
  hardness: HardnessUnit;
}) {
  const [all, setAll] = useState(false);
  if (!readings.length) return <p className="text-sm text-[var(--neu-text-muted)]">No water tests yet.</p>;
  const cols = historyColumns(readings);
  const head = new Map(rows.map((r) => [r.name, r]));
  const shown = all ? readings : readings.slice(0, HISTORY_FIRST);
  return (
    <div className="space-y-2">
      <DenseTable label="Past water tests" cols={['12%', ...cols.map(() => `${88 / cols.length}%`)]} className="table-auto">
        <thead>
          <tr>
            <th scope="col">Date</th>
            {cols.map((c) => {
              const h = head.get(c);
              return (
                <th key={c} scope="col" className="whitespace-nowrap">
                  {c === 'ph' ? <span className="normal-case">{h?.label ?? c}</span> : h?.label ?? c}
                  {h?.unit ? <span className="block normal-case">{h.unit}</span> : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.id}>
              <th scope="row" className="font-medium text-[var(--neu-text)] whitespace-nowrap">{r.date_iso.slice(0, 10)}</th>
              {cols.map((c) => {
                const text = historyCell(r, c, tempUnit, hardness);
                const v = r[c];
                const level = typeof v === 'number' && rangeFor(c as RangeParam) ? rangeLevel(c as RangeParam, v) : null;
                return (
                  <td key={c} className="tabular-nums whitespace-nowrap">
                    {text && level && level !== 'safe' ? <LevelBadge level={level}>{text}</LevelBadge> : text || '—'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </DenseTable>
      {readings.length > HISTORY_FIRST ? (
        <button type="button" className="neu-btn text-sm" onClick={() => setAll(!all)}>
          {all ? `Show the newest ${HISTORY_FIRST}` : `Show all ${readings.length} tests`}
        </button>
      ) : null}
    </div>
  );
}

export default WaterTestTable;
