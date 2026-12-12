import { useId, type ComponentProps, type ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { ChevronDown, Search } from 'lucide-react';
import { cn } from 'cn';
import { InfoTip } from './infoTip';

export function FluidContainer({ className, ...props }: ComponentProps<'div'>) {
  return <div data-page className={cn('w-full min-w-0 space-y-3', className)} {...props} />;
}

export function PageHeader({
  title,
  info,
  badges,
  toolbar,
  actions,
  level = 1,
}: {
  title: ReactNode;
  info?: string;
  badges?: ReactNode;
  toolbar?: ReactNode;
  actions?: ReactNode;
  level?: 1 | 2;
}) {
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <div data-page-header className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 xl:max-h-14 xl:flex-nowrap">
      <div className="flex min-w-0 items-center gap-2">
        <Heading className="neu-heading truncate text-[length:var(--neu-h1-size)] leading-7 font-bold tracking-tight text-[var(--neu-text)]">{title}</Heading>
        {info ? <InfoTip text={info} label="About this page:" /> : null}
      </div>
      {badges ? <div className="flex shrink-0 items-center gap-2">{badges}</div> : null}
      {toolbar}
      {actions ? <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2 xl:flex-nowrap">{actions}</div> : null}
    </div>
  );
}

export function FilterToolbar({
  search,
  children,
  actions,
}: {
  search?: { value: string; onChange: (value: string) => void; label: string };
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div
      data-filter-toolbar
      role="group"
      aria-label="Filters"
      className="flex min-w-0 flex-1 flex-wrap items-center gap-2 xl:flex-nowrap"
    >
      {search ? (
        <div className="neu-inset flex h-9 min-w-40 max-w-64 flex-1 items-center gap-2">
          <Search size={16} aria-hidden className="shrink-0 text-[var(--neu-text-muted)]" />
          <input
            type="search"
            aria-label={search.label}
            placeholder={search.label}
            value={search.value}
            onChange={(e) => search.onChange(e.target.value)}
            className="w-full min-w-0 bg-transparent text-sm text-[var(--neu-text)] outline-none"
          />
        </div>
      ) : null}
      {children}
      {actions ? <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export type FilterOption = { value: string; label: string; count?: number };

export function FilterMenu({
  label,
  groups,
  selected,
  onChange,
  emptyMeansAll = false,
}: {
  label: string;
  groups: { label?: string; options: FilterOption[] }[];
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
  emptyMeansAll?: boolean;
}) {
  const id = useId();
  const all = groups.flatMap((g) => g.options.map((o) => o.value));
  const on = all.filter((v) => selected.has(v)).length;
  const summary = on === all.length || (on === 0 && emptyMeansAll) ? 'All' : on === 0 ? 'None' : `${on} of ${all.length}`;
  const toggle = (value: string) => {
    const next = new Set(selected);
    if (!next.delete(value)) next.add(value);
    onChange(next);
  };
  return (
    <Popover.Root>
      <Popover.Trigger type="button" className="neu-btn h-9 shrink-0 gap-1 px-3 py-0 text-sm whitespace-nowrap">
        {label}: {summary}
        <ChevronDown size={14} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={16} className="z-50">
          <Popover.Popup
            aria-label={label}
            className="ac-popup max-h-[min(28rem,var(--available-height))] min-w-56 overflow-y-auto p-3 text-sm text-[var(--neu-text)]"
          >
            <div className="mb-2 flex gap-2">
              <button type="button" className="neu-btn px-2 py-1 text-xs" onClick={() => onChange(new Set(emptyMeansAll ? [] : all))}>
                Show all
              </button>
              {emptyMeansAll ? null : (
                <button type="button" className="neu-btn px-2 py-1 text-xs" onClick={() => onChange(new Set())}>
                  Clear
                </button>
              )}
            </div>
            {groups.map((g, gi) => (
              <fieldset key={g.label ?? gi} className="mb-2 last:mb-0">
                {g.label ? <legend className="text-xs font-bold text-[var(--neu-text-muted)]">{g.label}</legend> : null}
                {g.options.map((o) => (
                  <label key={o.value} htmlFor={`${id}-${o.value}`} className="flex min-h-7 items-center gap-2">
                    <input
                      id={`${id}-${o.value}`}
                      type="checkbox"
                      checked={selected.has(o.value)}
                      onChange={() => toggle(o.value)}
                      className="accent-[var(--neu-accent)]"
                    />
                    <span className="flex-1">{o.label}</span>
                    {o.count != null ? <span className="text-xs tabular-nums text-[var(--neu-text-muted)]">{o.count}</span> : null}
                  </label>
                ))}
              </fieldset>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function DenseTable({
  label,
  cols,
  minWidth = '42rem',
  className,
  children,
}: {
  label: string;
  cols: readonly string[];
  minWidth?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className={cn('dense-table w-full table-fixed text-left text-sm', className)} style={{ minWidth }}>
        <colgroup>
          {cols.map((width, i) => (
            <col key={i} style={{ width }} />
          ))}
        </colgroup>
        {children}
      </table>
    </div>
  );
}

export function FormGrid({ cols = 4, className, ...props }: ComponentProps<'div'> & { cols?: 2 | 3 | 4 }) {
  const xl = { 2: '', 3: 'xl:grid-cols-3', 4: 'xl:grid-cols-4' }[cols];
  return <div className={cn('grid grid-cols-1 gap-3 md:grid-cols-2', xl, className)} {...props} />;
}
