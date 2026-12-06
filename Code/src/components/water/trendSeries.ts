import { readingTags } from '../../lib/repos/readings';
import type { WaterReading } from '../../lib/types';
import {
  linearTrend,
  movingAverage,
  toDisplay,
  type DisplayUnits,
  type ParamSetting,
  type ProfileParam,
} from '../../lib/waterProfile';

export interface TrendPoint {
  date: string;
  x: number;
  v: number;
  tags: string[];
}

export type TrendMode = 'avg' | 'linear' | 'raw';
export const TREND_MODES: { mode: TrendMode; label: string }[] = [
  { mode: 'avg', label: 'Moving average' },
  { mode: 'linear', label: 'Linear trend' },
  { mode: 'raw', label: 'Raw data only' },
];

const DAY = 86_400_000;

export function seriesOf(readings: readonly WaterReading[], p: ProfileParam, u: DisplayUnits): TrendPoint[] {
  const rows = [...readings].reverse().filter((r) => typeof r[p] === 'number');
  const first = rows[0];
  const t0 = first ? Date.parse(first.date_iso) : 0;
  return rows.map((r) => ({
    date: r.date_iso.slice(0, 10),
    x: (Date.parse(r.tested_at ?? r.date_iso) - t0) / DAY || 0,
    v: toDisplay(p, r[p] as number, u),
    tags: readingTags(r),
  }));
}

export function bandOf(p: ProfileParam, set: ParamSetting, u: DisplayUnits): { min: number | null; max: number | null } {
  return {
    min: set.min == null ? null : toDisplay(p, set.min, u),
    max: set.max == null ? null : toDisplay(p, set.max, u),
  };
}

export function trendValues(points: readonly TrendPoint[], mode: TrendMode): number[] | null {
  if (mode === 'raw') return null;
  const vs = points.map((p) => p.v);
  const line = mode === 'avg' ? movingAverage(vs, 3) : linearTrend(points.map((p) => p.x), vs);
  return line.map((v) => Math.round(v * 100) / 100);
}

export const fmt = (n: number) => String(Math.round(n * 100) / 100);

export function trendText(t: 'rising' | 'falling' | 'steady' | null): string {
  if (t === 'rising') return 'Rising';
  if (t === 'falling') return 'Falling';
  if (t === 'steady') return 'Steady';
  return '';
}
