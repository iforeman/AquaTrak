import { Fragment, useState, type ReactNode } from 'react';
import { rowTrackerStatuses, typeOf, type TrackerStatus } from '../../lib/equipmentTypes';
import { LevelBadge } from '../ui/levelBadge';
import { DenseTable } from '../ui/page';
import { Icon, icons } from '../icons';
import { trackerLevel, trackerText } from './EquipmentParts';

export interface EquipmentListRow {
  id: number;
  type: string;
  name: string;
  model: string;
  qty: number;
  place: string;
  due: TrackerStatus | null;
}

type ListSource = {
  id: number;
  category: string;
  name: string | null;
  model?: string | null;
  qty?: number | null;
  trackers_json?: string | null;
  purchase_date_iso: string | null;
  created_at: string;
};

export function equipmentListRow(r: ListSource, now: Date = new Date(), place = ''): EquipmentListRow {
  return {
    id: r.id,
    type: typeOf(r.category).label,
    name: r.name || 'Unnamed',
    model: r.model || '',
    qty: r.qty && r.qty > 0 ? r.qty : 1,
    place,
    due: rowTrackerStatuses(r, now)[0] ?? null,
  };
}

export type EquipmentSortKey = 'type' | 'name' | 'place' | 'model' | 'qty' | 'due';
export type SortDir = 'asc' | 'desc';

export const EQUIPMENT_COLUMNS: readonly { key: EquipmentSortKey; label: string }[] = [
  { key: 'type', label: 'Type' },
  { key: 'name', label: 'Name' },
  { key: 'model', label: 'Model' },
  { key: 'qty', label: 'QTY' },
  { key: 'due', label: 'Maintenance due' },
];
export const PLACE_COLUMN = { key: 'place', label: 'Aquarium' } as const;

export function equipmentColumns(withPlace: boolean): { key: EquipmentSortKey; label: string }[] {
  return withPlace ? [...EQUIPMENT_COLUMNS.slice(0, 2), PLACE_COLUMN, ...EQUIPMENT_COLUMNS.slice(2)] : [...EQUIPMENT_COLUMNS];
}

export function sortEquipmentRows(list: readonly EquipmentListRow[], key: EquipmentSortKey, dir: SortDir): EquipmentListRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  const blank = (r: EquipmentListRow) => (key === 'due' ? r.due === null : key === 'model' ? r.model === '' : false);
  return [...list].sort((a, b) => {
    const ba = blank(a), bb = blank(b);
    if (ba || bb) return ba === bb ? 0 : ba ? 1 : -1;
    const c =
      key === 'due' ? a.due!.daysToDue - b.due!.daysToDue
      : key === 'qty' ? a.qty - b.qty
      : a[key].localeCompare(b[key], undefined, { sensitivity: 'base' });
    return c * sign;
  });
}

export function EquipmentTable<T extends ListSource>({
  rows,
  now,
  expanded,
  onToggle,
  renderDetail,
  subtitle,
  place,
}: {
  rows: readonly T[];
  now: Date;
  expanded: ReadonlySet<number>;
  onToggle: (id: number) => void;
  renderDetail: (item: T) => ReactNode;
  subtitle?: (item: T) => string;
  place?: (item: T) => string;
}) {
  const [sort, setSort] = useState<{ key: EquipmentSortKey; dir: SortDir } | null>(null);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const columns = equipmentColumns(!!place);
  const list = rows.map((r) => equipmentListRow(r, now, place?.(r) ?? ''));
  const shown = sort ? sortEquipmentRows(list, sort.key, sort.dir) : list;
  const sortBy = (key: EquipmentSortKey) =>
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  return (
    <DenseTable label="Equipment" cols={place ? ['11%', '28%', '14%', '9%', '5%', '33%'] : ['13%', '32%', '12%', '7%', '36%']}>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key} scope="col" aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
              <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-[var(--neu-text)]" onClick={() => sortBy(c.key)}>
                {c.label}
                {sort?.key === c.key ? <Icon icon={sort.dir === 'asc' ? icons.caretUp : icons.caretDown} className="size-3" /> : null}
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {shown.map((r) => {
          const item = byId.get(r.id)!;
          const open = expanded.has(r.id);
          const sub = subtitle?.(item);
          return (
            <Fragment key={r.id}>
              <tr>
                <td className="text-[var(--neu-text-muted)]">{r.type}</td>
                <td>
                  <div className="line-clamp-2" title={sub || undefined}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => onToggle(r.id)}
                      className="mr-1.5 inline-flex max-w-full items-center gap-1 align-bottom text-left font-semibold text-[var(--neu-text)] hover:underline"
                    >
                      <Icon icon={open ? icons.caretUp : icons.caretDown} className="size-3 shrink-0 text-[var(--neu-text-muted)]" />
                      <span className={open ? 'min-w-0' : 'truncate'} title={r.name}>{r.name}</span>
                    </button>
                    {sub ? <span className="text-xs text-[var(--neu-text-muted)]">· {sub}</span> : null}
                  </div>
                </td>
                {place ? <td>{r.place}</td> : null}
                <td>{r.model || '—'}</td>
                <td className="tabular-nums">{r.qty}</td>
                <td>
                  {r.due ? (
                    <div className="flex items-center gap-2">
                      <LevelBadge level={trackerLevel(r.due)} className="shrink-0 whitespace-nowrap">{trackerText(r.due)}</LevelBadge>
                      <span className="flex min-w-0 text-xs text-[var(--neu-text-muted)]" title={`${r.due.label} · ${r.due.dueIso}`}>
                        <span className="truncate">{r.due.label}</span>
                        <span className="shrink-0 whitespace-pre"> · {r.due.dueIso}</span>
                      </span>
                    </div>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
              {open ? (
                <tr>
                  <td colSpan={columns.length}>{renderDetail(item)}</td>
                </tr>
              ) : null}
            </Fragment>
          );
        })}
      </tbody>
    </DenseTable>
  );
}

export default EquipmentTable;
