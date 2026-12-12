import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Fish,
  Wrench,
  Droplets,
  CalendarCheck,
  NotebookPen,
  type LucideIcon,
} from 'lucide-react';

export type TankPage = { label: string; path: string };
export type TankGroup = { label: string; Icon: LucideIcon; pages: TankPage[] };

export function tankGroups(id: string): TankGroup[] {
  return [
    {
      label: 'Aquarium',
      Icon: LayoutDashboard,
      pages: [
        { label: 'Overview', path: `/tank/${id}` },
        { label: 'Statistics', path: `/tank/${id}/stats` },
        { label: 'Scape', path: `/tank/${id}/scape` },
      ],
    },
    {
      label: 'Livestock',
      Icon: Fish,
      pages: [
        { label: 'Stock', path: `/stock/${id}` },
        { label: 'Plants', path: `/tank/${id}/plants` },
      ],
    },
    {
      label: 'Equipment',
      Icon: Wrench,
      pages: [
        { label: 'Equipment', path: `/tank/${id}/equipment` },
        { label: 'Storeroom', path: `/tank/${id}/storeroom` },
        { label: 'Pantry', path: `/tank/${id}/pantry` },
      ],
    },
    {
      label: 'Water values',
      Icon: Droplets,
      pages: [
        { label: 'Water tests', path: `/tank/${id}/test` },
        { label: 'Cycle', path: `/tank/${id}/cycle` },
        { label: 'Fix', path: `/tank/${id}/fix` },
        { label: 'Fertiliser', path: `/tank/${id}/fertiliser` },
      ],
    },
    {
      label: 'Tasks schedule',
      Icon: CalendarCheck,
      pages: [
        { label: 'Care', path: `/care/${id}` },
      ],
    },
    {
      label: 'Notes',
      Icon: NotebookPen,
      pages: [
        { label: 'Logbook', path: `/tank/${id}/log` },
      ],
    },
  ];
}

export function tankIdFromPath(pathname: string): string | null {
  if (pathname === '/tank/scan' || pathname.startsWith('/tank/scan/')) return null;
  for (const prefix of ['/tank/', '/stock/', '/care/']) {
    if (pathname.startsWith(prefix)) {
      const id = pathname.slice(prefix.length).split('/')[0];
      return id || null;
    }
  }
  return null;
}

export function pathForTank(pathname: string, id: string): string | null {
  const current = tankIdFromPath(pathname);
  if (!current || current === id) return null;
  const parts = pathname.split('/'); // the id is always the second segment
  parts[2] = id;
  return parts.join('/');
}

export default function TankTabs({ pathname }: { pathname: string }) {
  const id = tankIdFromPath(pathname);
  if (!id || pathname.endsWith('/edit')) return null;

  const groups = tankGroups(id);
  const current = groups.find((g) => g.pages.some((p) => p.path === pathname));

  return (
    <div data-tank-tabs>
      <nav
        aria-label="Tank sections"
        className="mb-1 flex max-w-full gap-2 overflow-x-auto p-1"
      >
        {groups.map(({ label, Icon, pages }) => (
          <Link
            key={label}
            to={pages[0]?.path ?? ''}
            aria-current={current?.label === label ? 'page' : undefined}
            className="neu-btn shrink-0 rounded-xl px-3 py-1.5 text-sm text-[var(--neu-text-muted)] aria-[current=page]:text-[var(--neu-accent-ink)]"
          >
            <Icon size={16} aria-hidden className="text-[var(--neu-accent)]" />
            {label}
          </Link>
        ))}
      </nav>

      {current && current.pages.length > 1 && (
        <nav
          aria-label={`${current.label} pages`}
          className="mt-1 mb-2 flex gap-5 border-b border-[var(--neu-shadow)]"
        >
          {current.pages.map((page) => (
            <Link
              key={page.path}
              to={page.path}
              aria-current={page.path === pathname ? 'page' : undefined}
              className="-mb-px border-b-3 border-transparent pb-1.5 text-sm font-semibold text-[var(--neu-text-muted)] aria-[current=page]:border-[var(--neu-accent)] aria-[current=page]:text-[var(--neu-accent-ink)]"
            >
              {page.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
