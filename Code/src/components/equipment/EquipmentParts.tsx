import type { ReactNode } from 'react';
import {
  EQUIPMENT_TYPES,
  PICKER_TYPES,
  WEEKDAYS,
  placeValue,
  placeFromValue,
  typeOf,
  type EquipmentPlace,
  type FieldUnit,
  type SpecField,
  type Specs,
  type Tracker,
  type TrackerStatus,
} from '../../lib/equipmentTypes';
import {
  tempFromDisplay,
  tempToDisplay,
  volumeFromDisplay,
  volumeToDisplay,
  type TempUnit,
  type VolumeUnit,
} from '../../lib/units';
import { LevelBadge } from '../ui/levelBadge';

export interface UnitPrefs {
  volume: VolumeUnit;
  temp: TempUnit;
}

const VOL: Record<VolumeUnit, string> = { L: 'L', usgal: 'US gal', ukgal: 'UK gal' };

export function unitLabel(unit: FieldUnit | undefined, prefs: UnitPrefs): string {
  if (unit === 'flow') return `${VOL[prefs.volume]}/h`;
  if (unit === 'volume') return VOL[prefs.volume];
  if (unit === 'temp') return prefs.temp === 'F' ? '°F' : '°C';
  return unit ?? '';
}

export function toDisplay(unit: FieldUnit | undefined, v: number, prefs: UnitPrefs): number {
  const n = unit === 'flow' || unit === 'volume' ? volumeToDisplay(v, prefs.volume) : unit === 'temp' ? tempToDisplay(v, prefs.temp) : v;
  return Number(n.toFixed(2));
}

export function fromDisplay(unit: FieldUnit | undefined, v: number, prefs: UnitPrefs): number {
  if (unit === 'flow' || unit === 'volume') return volumeFromDisplay(v, prefs.volume);
  if (unit === 'temp') return tempFromDisplay(v, prefs.temp);
  return v;
}

const chip = (on: boolean) =>
  `neu-btn inline-flex items-center gap-2 px-3 py-2 text-sm ${on ? 'font-semibold' : ''}`;

export function EquipmentTypePicker({ selected, onChange }: { selected: string[]; onChange: (keys: string[]) => void }) {
  const toggle = (key: string) =>
    onChange(PICKER_TYPES.map((t) => t.key).filter((k) => (k === key ? !selected.includes(k) : selected.includes(k))));
  const group = (title: string, g: 'core' | 'hightech') => (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-semibold text-[var(--neu-text)]">{title}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {PICKER_TYPES.filter((t) => t.group === g).map((t) => (
          <label key={t.key} className={chip(selected.includes(t.key))} data-active={selected.includes(t.key) ? 'true' : undefined}>
            <input
              type="checkbox"
              name="equipment-type"
              value={t.key}
              checked={selected.includes(t.key)}
              onChange={() => toggle(t.key)}
            />
            <span>{t.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="space-y-4" aria-label="Equipment types">
      {group('Equipment', 'core')}
      {group('High-tech planted equipment', 'hightech')}
    </div>
  );
}

export function equipmentTabKeys(rows: { category: string }[]): string[] {
  const present = new Set(rows.map((r) => typeOf(r.category).key));
  return ['all', ...EQUIPMENT_TYPES.filter((t) => present.has(t.key)).map((t) => t.key)];
}

export function rowsForTab<T extends { category: string }>(rows: T[], tab: string): T[] {
  return tab === 'all' ? rows : rows.filter((r) => typeOf(r.category).key === tab);
}

export function filterEquipment<T extends { category: string; name?: string | null; model?: string | null; brand?: string | null }>(
  rows: T[],
  types: ReadonlySet<string>,
  search: string,
): T[] {
  const wanted = new Set(equipmentTabKeys(rows).filter((k) => k !== 'all' && types.has(k)));
  const q = search.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (!wanted.size || wanted.has(typeOf(r.category).key)) &&
      (!q || [r.name, r.model, r.brand].some((v) => v?.toLowerCase().includes(q))),
  );
}

export function EquipmentTabs({
  rows,
  active,
  onSelect,
}: {
  rows: { category: string }[];
  active: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div role="tablist" aria-label="Equipment types" className="flex flex-wrap gap-2">
      {equipmentTabKeys(rows).map((key) => {
        const label = key === 'all' ? 'All' : typeOf(key).label;
        const count = rowsForTab(rows, key).length;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active === key}
            data-active={active === key ? 'true' : undefined}
            className="neu-btn px-3 py-1.5 text-sm"
            onClick={() => onSelect(key)}
          >
            {label} <span className="text-[var(--neu-text-muted)]">{count}</span>
          </button>
        );
      })}
    </div>
  );
}

function FieldBox({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--neu-text)]">
      {label}
      {children}
    </label>
  );
}

function SpecInput({ field, value, prefs, onChange }: { field: SpecField; value: Specs[string] | undefined; prefs: UnitPrefs; onChange: (v: Specs[string]) => void }) {
  const id = `spec-${field.key}`;
  if (field.kind === 'multi') {
    const list = Array.isArray(value) ? value : [];
    return (
      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-sm font-medium text-[var(--neu-text)]">{field.label}</legend>
        <div className="flex flex-wrap gap-2">
          {field.options?.map((o) => (
            <label key={o} className={chip(list.includes(o))}>
              <input
                type="checkbox"
                name={id}
                value={o}
                checked={list.includes(o)}
                onChange={() => onChange(list.includes(o) ? list.filter((x) => x !== o) : [...list, o])}
              />
              <span>{o}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  if (field.kind === 'select') {
    return (
      <FieldBox label={field.label}>
        <select id={id} className="neu-inset w-full" value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">Choose…</option>
          {field.options?.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </FieldBox>
    );
  }
  if (field.kind === 'text') {
    return (
      <FieldBox label={field.label}>
        <input id={id} className="neu-inset w-full" value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} />
      </FieldBox>
    );
  }
  const unit = unitLabel(field.unit, prefs);
  const shown = typeof value === 'number' ? String(toDisplay(field.unit, value, prefs)) : '';
  return (
    <FieldBox label={unit ? `${field.label} (${unit})` : field.label}>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        className="neu-inset w-full"
        value={shown}
        onChange={(e) => onChange(e.target.value === '' ? null : fromDisplay(field.unit, Number(e.target.value), prefs))}
      />
    </FieldBox>
  );
}

export function EquipmentSpecFields({
  category,
  specs,
  prefs,
  onChange,
}: {
  category: string;
  specs: Specs;
  prefs: UnitPrefs;
  onChange: (specs: Specs) => void;
}) {
  const type = typeOf(category);
  if (!type.fields.length) return null;
  return (
    <section aria-label={`${type.label} details`} className="space-y-3">
      <h3 className="text-sm font-semibold text-[var(--neu-text)]">{type.label} details</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        {type.fields.map((f) => (
          <SpecInput key={f.key} field={f} value={specs[f.key]} prefs={prefs} onChange={(v) => onChange({ ...specs, [f.key]: v })} />
        ))}
      </div>
    </section>
  );
}

export function EquipmentTrackerEditor({
  category,
  trackers,
  onChange,
}: {
  category: string;
  trackers: Tracker[];
  onChange: (trackers: Tracker[]) => void;
}) {
  const defs = typeOf(category).trackers;
  if (!defs.length) return null;
  const set = (key: string, patch: Partial<Tracker>) => onChange(trackers.map((t) => (t.key === key ? { ...t, ...patch } : t)));
  return (
    <section aria-label="Maintenance and replacement" className="space-y-3">
      <h3 className="text-sm font-semibold text-[var(--neu-text)]">Maintenance &amp; replacement</h3>
      {defs.map((d) => {
        const t = trackers.find((x) => x.key === d.key);
        if (!t) return null;
        return (
          <div key={d.key} className="grid gap-3 sm:grid-cols-[1fr_8rem_10rem] sm:items-end">
            <div className="text-sm text-[var(--neu-text)]">
              <span className="text-xs uppercase tracking-wide text-[var(--neu-text-muted)]">
                {d.kind === 'maintenance' ? 'Maintenance' : 'Replacement'}
              </span>
              <div>{d.label}</div>
            </div>
            <FieldBox label="Every (days)">
              <input
                id={`tracker-${d.key}-days`}
                type="number"
                min={1}
                className="neu-inset w-full"
                value={String(t.interval_days)}
                disabled={t.weekday != null}
                onChange={(e) => set(d.key, { interval_days: Math.max(1, Math.round(Number(e.target.value) || 1)) })}
              />
            </FieldBox>
            {d.allowWeekday ? (
              <FieldBox label="Or every">
                <select
                  id={`tracker-${d.key}-weekday`}
                  className="neu-inset w-full"
                  value={t.weekday == null ? '' : String(t.weekday)}
                  onChange={(e) => set(d.key, { weekday: e.target.value === '' ? null : Number(e.target.value) })}
                >
                  <option value="">Interval</option>
                  {WEEKDAYS.map((w, i) => (
                    <option key={w} value={i}>
                      {w}
                    </option>
                  ))}
                </select>
              </FieldBox>
            ) : (
              <span />
            )}
          </div>
        );
      })}
    </section>
  );
}

export function trackerLevel(s: TrackerStatus): 'danger' | 'caution' | 'safe' {
  return s.overdue ? 'danger' : s.daysToDue <= 7 ? 'caution' : 'safe';
}

export function trackerText(s: TrackerStatus): string {
  if (s.overdue) return `overdue ${-s.daysToDue}d`;
  if (s.daysToDue === 0) return 'due today';
  return `due in ${s.daysToDue}d`;
}

export function EquipmentTrackerList({ statuses, onDone }: { statuses: TrackerStatus[]; onDone: (key: string) => void }) {
  if (!statuses.length) return null;
  return (
    <ul aria-label="Trackers" className="space-y-2">
      {statuses.map((s) => (
        <li key={s.key} className="neu-inset flex flex-wrap items-center justify-between gap-2 p-2 text-sm">
          <span className="min-w-0 flex-1">
            <span className="text-xs uppercase tracking-wide text-[var(--neu-text-muted)]">{s.kind}</span>{' '}
            <span className="text-[var(--neu-text)]">{s.label}</span>
          </span>
          <LevelBadge level={trackerLevel(s)}>{trackerText(s)}</LevelBadge>
          <button type="button" className="neu-btn px-3 py-1 text-sm" onClick={() => onDone(s.key)} aria-label={`Mark ${s.label} done`}>
            Done
          </button>
        </li>
      ))}
    </ul>
  );
}

export function placeOptions(tanks: { id: string; name: string }[]): { value: string; label: string }[] {
  return [
    ...tanks.map((t) => ({ value: placeValue({ kind: 'tank', tankId: t.id }), label: t.name })),
    { value: 'storeroom', label: 'Storeroom' },
    { value: 'pantry', label: 'Pantry' },
  ];
}

export function PlaceSelect({
  tanks,
  value,
  onChange,
  label = 'Location',
}: {
  tanks: { id: string; name: string }[];
  value: EquipmentPlace;
  onChange: (place: EquipmentPlace) => void;
  label?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-xs text-[var(--neu-text-muted)]">
      {label}
      <select className="neu-inset w-full text-sm text-[var(--neu-text)]" value={placeValue(value)} onChange={(e) => onChange(placeFromValue(e.target.value))}>
        {placeOptions(tanks).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
