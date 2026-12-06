import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { DenseTable, FilterMenu, FilterToolbar, FluidContainer, PageHeader } from '@/components/ui/page';
import AddLogEntry from '@/components/AddLogEntry';
import { ledgerRepo } from '@/lib/repos/ledger';
import { LOG_GROUPS, ALL_KINDS, kindOf, filterEvents } from '@/lib/logbook';
import { isInvertebrate } from '@/lib/catalog';
import { formatDate } from '@/lib/money';
import { photoSrc } from '@/lib/tankPhotos';

const TYPE_GROUPS = LOG_GROUPS.map((g) => ({
  label: g.label,
  options: g.kinds.map((k) => ({ value: k.kind, label: k.label })),
}));

function Thumbnail({ photoPath }: { photoPath: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    photoSrc(photoPath).then((u) => {
      if (alive) setSrc(u);
    });
    return () => {
      alive = false;
    };
  }, [photoPath]);
  if (!src) return null;
  return <img src={src} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />;
}

function Note({ note }: { note: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      aria-expanded={open}
      title={note}
      onClick={() => setOpen((v) => !v)}
      className="min-w-0 flex-1 text-left"
    >
      <span className={`whitespace-pre-wrap ${open ? 'block' : 'line-clamp-2'}`}>{note}</span>
    </button>
  );
}

const Logbook = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [shown, setShown] = useState<Set<string>>(() => new Set(ALL_KINDS));
  const [notes, setNotes] = useState(true);
  const [search, setSearch] = useState('');

  const { data: events } = useQuery({
    queryKey: ['logbook', id],
    queryFn: () => ledgerRepo.listByTank(id || ''),
    enabled: Boolean(id),
  });

  const needle = search.trim().toLowerCase();
  const rows = filterEvents(
    (events ?? []).map((e) => ({ ...e, kind: kindOf(e, isInvertebrate(e.source_id ?? '')) })),
    shown,
  ).filter((e) => !needle || [e.title, e.subtitle, e.note].some((text) => text?.toLowerCase().includes(needle)));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['logbook', id] });

  return (
    <FluidContainer>
      <PageHeader
        level={2}
        title="Logbook"
        badges={<span className="neu-chip text-[var(--neu-text-muted)]">{rows.length} entries</span>}
        actions={<AddLogEntry tankId={id ?? ''} onSaved={refresh} />}
      />

      <FilterToolbar
        search={{ value: search, onChange: setSearch, label: 'Search entries' }}
        actions={
          <Button variant="outline" size="sm" onClick={refresh}>
            Refresh
          </Button>
        }
      >
        <FilterMenu label="Type" groups={TYPE_GROUPS} selected={shown} onChange={setShown} />
        <label className="flex items-center gap-2 text-sm whitespace-nowrap">
          <input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} />
          View the notes
        </label>
      </FilterToolbar>

      {rows.length === 0 ? (
        <p className="neu-pressed rounded-2xl p-4 text-[var(--neu-text-muted)]">No events to show.</p>
      ) : (
        <DenseTable label="Logbook entries" cols={['8rem', '26%', '24%', 'auto']}>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Event</th>
              <th scope="col">Details</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap text-[var(--neu-text-muted)]">{formatDate(e.occurred_at)}</td>
                <td className="font-semibold text-[var(--neu-text)]">{e.title}</td>
                <td className="text-[var(--neu-text-muted)]">{e.subtitle}</td>
                <td className="text-[var(--neu-text)]">
                  <div className="flex items-center gap-2">
                    {notes && e.note ? <Note note={e.note} /> : null}
                    {e.photo_path ? <Thumbnail photoPath={e.photo_path} /> : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </DenseTable>
      )}
    </FluidContainer>
  );
};

export default Logbook;
