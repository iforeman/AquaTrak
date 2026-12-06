import { settingsRepo } from './repos/settings';
import { hardnessFromDisplay, hardnessToDisplay, tempFromDisplay, tempToDisplay, type HardnessUnit, type TempUnit } from './units';

export type Tier = 'regular' | 'adhoc' | 'hidden';

export const PROFILE_PARAMS = [
  'co2', 'ph', 'nitrate', 'phosphate', 'kh', 'ammonia', 'nitrite', 'temperature', 'tds',
  'gh', 'iron', 'conductivity', 'calcium', 'magnesium', 'copper', 'chlorine', 'oxygen', 'salinity', 'iodine',
] as const;
export type ProfileParam = (typeof PROFILE_PARAMS)[number];

export interface ParamSetting {
  tier: Tier;
  min: number | null;
  max: number | null;
}
export type WaterProfile = Record<ProfileParam, ParamSetting>;

export const PARAM_INFO: Record<ProfileParam, { label: string; unit: string }> = {
  co2: { label: 'CO₂', unit: 'ppm' },
  ph: { label: 'pH', unit: '' },
  nitrate: { label: 'Nitrate', unit: 'ppm' },
  phosphate: { label: 'Phosphate', unit: 'ppm' },
  kh: { label: 'KH', unit: '°KH' },
  ammonia: { label: 'Ammonia', unit: 'ppm' },
  nitrite: { label: 'Nitrite', unit: 'ppm' },
  temperature: { label: 'Temperature', unit: '°C' },
  tds: { label: 'TDS', unit: 'ppm' },
  gh: { label: 'GH', unit: '°dH' },
  iron: { label: 'Iron', unit: 'ppm' },
  conductivity: { label: 'Conductivity', unit: 'µS/cm' },
  calcium: { label: 'Calcium', unit: 'ppm' },
  magnesium: { label: 'Magnesium', unit: 'ppm' },
  copper: { label: 'Copper', unit: 'ppm' },
  chlorine: { label: 'Chlorine', unit: 'ppm' },
  oxygen: { label: 'Oxygen', unit: 'mg/l' },
  salinity: { label: 'Salinity', unit: 'ppt' },
  iodine: { label: 'Iodine', unit: 'ppm' },
};

const s = (tier: Tier, min: number | null, max: number | null): ParamSetting => ({ tier, min, max });

export const DEFAULT_PROFILE: WaterProfile = {
  co2: s('regular', 25, 35),
  ph: s('regular', 6.2, 6.8),
  nitrate: s('regular', 10, 25),
  phosphate: s('regular', 0.5, 2),
  kh: s('regular', 1, 6),
  ammonia: s('regular', 0, 0),
  nitrite: s('regular', 0, 0),
  temperature: s('regular', 22, 25),
  tds: s('regular', 120, 250),
  gh: s('adhoc', 4, 8),
  iron: s('adhoc', 0.05, 0.2),
  conductivity: s('adhoc', 200, 400),
  calcium: s('adhoc', null, null),
  magnesium: s('adhoc', null, null),
  copper: s('adhoc', null, null),
  chlorine: s('adhoc', null, null),
  oxygen: s('adhoc', 6, 20),
  salinity: s('adhoc', null, null),
  iodine: s('adhoc', null, null),
};

export const profileKey = (tankId: string) => `water_profile_${tankId}`;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function parseProfile(json: string): WaterProfile {
  let saved: Record<string, Partial<ParamSetting>> = {};
  try {
    const v = JSON.parse(json);
    if (v && typeof v === 'object') saved = v;
  } catch {
  }
  const out = {} as WaterProfile;
  for (const p of PROFILE_PARAMS) {
    const d = DEFAULT_PROFILE[p];
    const got = saved[p] ?? {};
    const tier = got.tier === 'regular' || got.tier === 'adhoc' || got.tier === 'hidden' ? got.tier : d.tier;
    out[p] = {
      tier,
      min: 'min' in got ? num(got.min) : d.min,
      max: 'max' in got ? num(got.max) : d.max,
    };
  }
  return out;
}

export async function loadProfile(tankId: string): Promise<WaterProfile> {
  return parseProfile(await settingsRepo.get(profileKey(tankId), '{}'));
}

export async function saveProfile(tankId: string, profile: WaterProfile): Promise<void> {
  await settingsRepo.set(profileKey(tankId), JSON.stringify(profile));
}

export const paramsOfTier = (profile: WaterProfile, tier: Tier): ProfileParam[] =>
  PROFILE_PARAMS.filter((p) => profile[p].tier === tier);

export function targetStatus(set: Pick<ParamSetting, 'min' | 'max'>, v: number): 'low' | 'ok' | 'high' | null {
  if (set.min == null && set.max == null) return null;
  if (set.min != null && v < set.min) return 'low';
  if (set.max != null && v > set.max) return 'high';
  return 'ok';
}

export function rangeText(min: number | null, max: number | null): string {
  if (min == null && max == null) return '';
  if (min != null && max != null) return min === max ? String(min) : `${min}–${max}`;
  return min != null ? `≥ ${min}` : `≤ ${max}`;
}

export function movingAverage(values: readonly number[], n = 3): number[] {
  return values.map((_, i) => {
    const w = values.slice(Math.max(0, i - n + 1), i + 1);
    return w.reduce((a, b) => a + b, 0) / w.length;
  });
}

export function linearTrend(xs: readonly number[], ys: readonly number[]): number[] {
  const n = ys.length;
  if (n < 2) return [...ys];
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const xi = xs[i] ?? NaN, yi = ys[i] ?? NaN; // in range: i < ys.length; NaN matches old out-of-range result
    num += (xi - mx) * (yi - my);
    den += (xi - mx) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  return xs.map((x) => my + slope * (x - mx));
}

export function yDomain(values: readonly number[], min: number | null, max: number | null): [number, number] {
  const all = [...values, ...(min != null ? [min] : []), ...(max != null ? [max] : [])];
  if (!all.length) return [0, 1];
  let lo = Math.min(...all), hi = Math.max(...all);
  const pad = Math.max((hi - lo) * 0.1, Math.abs(hi) * 0.1, 0.5);
  lo -= pad;
  hi += pad;
  if (all.every((v) => v >= 0)) lo = Math.max(0, lo);
  return [lo, hi];
}

export interface Summary {
  min: number;
  max: number;
  avg: number;
  change: number;
  inRangePct: number | null;
}

export function summarize(values: readonly number[], set: Pick<ParamSetting, 'min' | 'max'>): Summary | null {
  if (!values.length) return null;
  const st = values.map((v) => targetStatus(set, v));
  return {
    min: Math.min(...values),
    max: Math.max(...values),
    avg: values.reduce((a, b) => a + b, 0) / values.length,
    change: values[values.length - 1]! - values[0]!, // in range: values non-empty (checked above)
    inRangePct: st[0] == null ? null : Math.round((st.filter((x) => x === 'ok').length / values.length) * 100),
  };
}

export interface DisplayUnits {
  temp: TempUnit;
  hardness: HardnessUnit;
}
const r2 = (n: number) => Math.round(n * 100) / 100;

export function toDisplay(p: ProfileParam, v: number, u: DisplayUnits): number {
  if (p === 'temperature') return r2(tempToDisplay(v, u.temp));
  if (p === 'gh' || p === 'kh') return r2(hardnessToDisplay(v, u.hardness));
  return r2(v);
}

export function fromDisplay(p: ProfileParam, v: number, u: DisplayUnits): number {
  if (p === 'temperature') return r2(tempFromDisplay(v, u.temp));
  if (p === 'gh' || p === 'kh') return r2(hardnessFromDisplay(v, u.hardness));
  return v;
}

export function unitOf(p: ProfileParam, u: DisplayUnits): string {
  if (p === 'temperature') return u.temp === 'F' ? '°F' : '°C';
  if (p === 'gh' || p === 'kh') return u.hardness === 'ppm' ? 'ppm' : PARAM_INFO[p].unit;
  return PARAM_INFO[p].unit;
}

export function targetText(p: ProfileParam, set: Pick<ParamSetting, 'min' | 'max'>, u: DisplayUnits): string {
  const t = rangeText(set.min == null ? null : toDisplay(p, set.min, u), set.max == null ? null : toDisplay(p, set.max, u));
  if (!t) return '';
  const unit = unitOf(p, u);
  return `Target: ${t}${unit ? ` ${unit}` : ''}`;
}
