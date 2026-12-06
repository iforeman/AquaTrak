import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useUnits } from '../hooks/useUnits';
import { useUIStore } from '../state/ui';
import { formatVolume, type VolumeUnit } from '../lib/units';
import { useTanks } from '../hooks/useTanks';
import { Tank } from '../lib/types';
import { getDefaultTankId, setDefaultTankId } from '../lib/defaultTank';
import { Plus } from 'lucide-react';
import { Button } from '../components/ui/button';
import { FluidContainer, PageHeader } from '../components/ui/page';
import RecordToolbar from '../components/RecordToolbar';
import { AddTankDialog } from '../components/AddTankDialog';
import { DeleteTankDialog } from '../components/DeleteTankDialog';
import TankStatistics from '../components/TankStatistics';
import { Equipment } from './Equipment';

const PLANT_LABEL: Record<string, string> = { none: 'None', lightly: 'Light', mid: 'Moderate', heavily: 'Heavy' };

export function tankSizeLabel(tank: { vol_total_litres: number | null }, unit: VolumeUnit): string {
  return tank.vol_total_litres == null ? 'No size set' : formatVolume(tank.vol_total_litres, unit);
}

export function filterTanks(tanks: Tank[], search: string): Tank[] {
  const q = search.toLowerCase();
  return tanks.filter((t) => t.name.toLowerCase().includes(q));
}

export function recordAt(rows: Tank[], i: number): string | undefined {
  return rows[Math.max(0, Math.min(rows.length - 1, i))]?.id;
}

const HEADERS = ['Name', 'Volume', 'Plants', 'Type', 'Set up'];

export const MyTanks = () => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const navigate = useNavigate();
  const { volume } = useUnits();
  const setSelectedTankId = useUIStore((s) => s.setSelectedTankId);
  const selectedTankId = useUIStore((s) => s.selectedTankId);
  const { data: tanks, isLoading, isError } = useTanks();
  const queryClient = useQueryClient();
  const { data: defaultId } = useQuery<string | null>({
    queryKey: ['default-tank'],
    queryFn: () => getDefaultTankId(),
  });

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'tanks' | 'statistics' | 'equipment'>('tanks');

  if (isLoading) {
    return (
      <FluidContainer>
        <div className="neu-pressed p-4">Loading tanks...</div>
      </FluidContainer>
    );
  }

  if (isError) {
    return (
      <FluidContainer>
        <div className="neu-pressed p-4 text-[var(--neu-bad)]">Error loading tanks</div>
      </FluidContainer>
    );
  }

  const hasTanks = !!tanks && tanks.length > 0;
  const filtered = filterTanks(tanks ?? [], search);
  const currentIndex = filtered.findIndex((t) => t.id === selectedTankId);
  const goTo = (i: number) => {
    const id = recordAt(filtered, i);
    if (id) setSelectedTankId(id);
  };
  const open = (id: string) => {
    setSelectedTankId(id);
    navigate(`/tank/${id}`);
  };
  const onSetDefault = async () => {
    if (selectedTankId == null) return;
    if (selectedTankId === defaultId) {
      await setDefaultTankId(null);
    } else {
      await setDefaultTankId(selectedTankId);
    }
    await queryClient.invalidateQueries({ queryKey: ['default-tank'] });
  };

  return (
    <FluidContainer>
      <PageHeader
        title="Aquariums"
        badges={
          <span className="neu-chip whitespace-nowrap text-[var(--neu-text-muted)]">
            {tanks?.length ?? 0} aquarium{tanks?.length === 1 ? '' : 's'}
          </span>
        }
        actions={
          <button
            type="button"
            data-variant="primary"
            className="neu-btn h-9 gap-2 px-4 py-0 text-sm font-semibold text-[var(--neu-accent)]"
            onClick={() => setIsDialogOpen(true)}
          >
            <Plus size={16} aria-hidden />
            Add aquarium
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <RecordToolbar
          onFirst={() => goTo(0)}
          onPrev={() => goTo(currentIndex === -1 ? 0 : currentIndex - 1)}
          onNext={() => goTo(currentIndex === -1 ? 0 : currentIndex + 1)}
          onLast={() => goTo(filtered.length - 1)}
          onScan={() => navigate('/tank/scan')}
          onOpen={() => selectedTankId && navigate(`/tank/${selectedTankId}`)}
          onEdit={() => selectedTankId && navigate(`/tank/${selectedTankId}/edit`)}
          onSetDefault={onSetDefault}
          onDelete={() => setDeleteOpen(true)}
          isDefault={selectedTankId === defaultId && selectedTankId != null}
          hasSelection={selectedTankId != null}
          search={search}
          onSearch={setSearch}
        />

        <div role="tablist" aria-label="Aquariums views" className="flex gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tanks'}
            data-active={activeTab === 'tanks' ? 'true' : undefined}
            className="neu-btn h-9 px-3 py-0 text-sm"
            onClick={() => setActiveTab('tanks')}
          >
            Aquarium
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'statistics'}
            data-active={activeTab === 'statistics' ? 'true' : undefined}
            className="neu-btn h-9 px-3 py-0 text-sm"
            onClick={() => setActiveTab('statistics')}
          >
            Statistics
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'equipment'}
            data-active={activeTab === 'equipment' ? 'true' : undefined}
            className="neu-btn h-9 px-3 py-0 text-sm"
            onClick={() => setActiveTab('equipment')}
          >
            Equipment
          </button>
        </div>
      </div>

      {activeTab === 'equipment' ? (selectedTankId ? <Equipment tankId={selectedTankId} /> : <Equipment scope="all" embedded />) : null}

      {activeTab === 'tanks' ? (
        hasTanks ? (
          <div role="tabpanel" aria-label="Aquarium" className="neu-pressed p-2 overflow-x-auto">
            <table role="grid" aria-label="Aquarium" className="dense-table w-full min-w-[36rem] table-fixed text-sm">
              <colgroup>
                <col style={{ width: 'auto' }} />
                {['16%', '14%', '14%', '14%'].map((width, i) => (
                  <col key={i} style={{ width }} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  {HEADERS.map((h) => (
                    <th key={h} className="text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((tank) => {
                  const selected = tank.id === selectedTankId;
                  const type = tank.is_quarantine
                    ? 'Quarantine'
                    : tank.is_breeding
                      ? 'Breeding'
                      : 'Display';
                  return (
                    <tr
                      key={tank.id}
                      tabIndex={0}
                      aria-selected={selected}
                      className={
                        selected
                          ? 'cursor-pointer neu-raised text-[var(--neu-accent-ink)] font-semibold'
                          : 'cursor-pointer'
                      }
                      onClick={() => setSelectedTankId(tank.id)}
                      onDoubleClick={() => open(tank.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') open(tank.id);
                      }}
                    >
                      <td>
                        {tank.name}
                        {tank.id === defaultId && (
                          <span className="neu-chip ml-2 whitespace-nowrap text-[var(--neu-text-muted)]">Default</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">{tankSizeLabel(tank, volume)}</td>
                      <td>{PLANT_LABEL[tank.plants] ?? 'None'}</td>
                      <td>{type}</td>
                      <td className="whitespace-nowrap">{new Date(tank.created_at).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={HEADERS.length} className="p-4 text-center text-[var(--neu-text-muted)]">
                      No tanks match "{search}"
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="neu-pressed p-4 text-center">
            <p className="text-[var(--neu-text-muted)] mb-3">No aquariums yet</p>
            <Button onClick={() => setIsDialogOpen(true)}>Add your first aquarium</Button>
          </div>
        )
      ) : activeTab === 'statistics' ? (
        <div role="tabpanel" aria-label="Statistics">
          <TankStatistics />
        </div>
      ) : null}

      <AddTankDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} />
      <DeleteTankDialog
        tank={tanks?.find((t) => t.id === selectedTankId) ?? null}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </FluidContainer>
  );
};
