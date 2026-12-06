import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { FluidContainer, PageHeader } from '@/components/ui/page';
import { stripKitsRepo, parsePads, type Pad, type StripKit } from '@/lib/repos/stripKits';

const KITS_KEY = ['strip-kits'] as const;
const ACTIVE_KEY = ['strip-kit', 'active'] as const;

export const KitCard = ({
  kit,
  isActive,
  onSetActive,
}: {
  kit: StripKit;
  isActive: boolean;
  onSetActive: (id: string) => void;
}) => {
  const queryClient = useQueryClient();
  const [pads, setPads] = useState<Pad[]>(() => parsePads(kit.pads_json));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changeHex = (padIndex: number, stepIndex: number, hex: string) => {
    setPads((prev) =>
      prev.map((pad, pi) =>
        pi === padIndex
          ? { ...pad, scale: pad.scale.map((s, si) => (si === stepIndex ? { ...s, hex } : s)) }
          : pad,
      ),
    );
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await stripKitsRepo.save({ id: kit.id, name: kit.name, pads });
      setDirty(false);
      await queryClient.invalidateQueries({ queryKey: KITS_KEY });
      await queryClient.invalidateQueries({ queryKey: ACTIVE_KEY });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{kit.name}</CardTitle>
            <CardDescription>
              {pads.length} pad{pads.length === 1 ? '' : 's'} · {pads.flatMap((p) => p.scale).length} value steps
            </CardDescription>
          </div>
          {isActive ? (
            <span className="neu-chip text-[var(--neu-accent-ink)]">
              Active kit
            </span>
          ) : (
            <Button size="sm" variant="outline" onClick={() => onSetActive(kit.id)}>
              Make active
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {pads.length === 0 && (
          <p className="text-sm text-[var(--neu-text-muted)]">This kit has no pads. Add a profile with pads to scan it.</p>
        )}
        <div className="grid grid-cols-1 gap-x-4 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
          {pads.map((pad, pi) => (
            <div key={pad.order} className="min-w-0">
              <div className="mb-1 text-sm font-medium capitalize">{pad.param}</div>
              <div className="flex gap-1">
                {pad.scale.map((step, si) => (
                  <label key={si} className="flex min-w-0 max-w-10 flex-1 flex-col items-center gap-1 text-xs">
                    <input
                      type="color"
                      value={step.hex}
                      onChange={(e) => changeHex(pi, si, e.target.value)}
                      aria-label={`${pad.param} at ${step.value}`}
                      className="h-8 w-full max-w-8 cursor-pointer rounded border"
                    />
                    <span className="text-[var(--neu-text)]">{step.value}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        {pads.length > 0 && (
          <Button size="sm" onClick={save} disabled={!dirty || saving}>
            {saving ? 'Saving…' : 'Save colours'}
          </Button>
        )}
        {error && <p role="alert" className="neu-pressed p-3 text-[var(--neu-bad)] text-sm">{error}</p>}
      </CardContent>
    </Card>
  );
};

export const StripKits = () => {
  const queryClient = useQueryClient();
  const { data: kits } = useQuery({ queryKey: KITS_KEY, queryFn: () => stripKitsRepo.list() });
  const { data: activeKit } = useQuery({
    queryKey: ACTIVE_KEY,
    queryFn: () => stripKitsRepo.getActive(),
  });

  const selectActive = async (id: string) => {
    try {
      await stripKitsRepo.setActive(id);
      await queryClient.invalidateQueries({ queryKey: ACTIVE_KEY });
    } catch (err) {
      console.error('Failed to set the active kit:', err);
    }
  };

  if (!kits) {
    return <FluidContainer>Loading test kits…</FluidContainer>;
  }

  return (
    <FluidContainer>
      <PageHeader
        title="Test Kit Profiles"
        info="Choose the kit the Water Test strip scan reads against, then fine-tune the swatch each value should look like."
        badges={activeKit ? <span className="neu-chip">Active kit “{activeKit.name}”</span> : null}
      />

      <div className="grid grid-cols-1 items-start gap-3 2xl:grid-cols-2">
        {kits.map((kit) => (
          <KitCard
            key={kit.id}
            kit={kit}
            isActive={activeKit?.id === kit.id}
            onSetActive={selectActive}
          />
        ))}
      </div>
    </FluidContainer>
  );
};

export default StripKits;
