import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { FormActions } from '@/components/ui/formActions';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DenseTable, FluidContainer, FormGrid, PageHeader } from '@/components/ui/page';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { tapRepo, compareTap } from '@/lib/repos/tap';
import { readingsRepo } from '@/lib/repos/readings';
import { useTanks } from '@/hooks/useTanks';
import { useUIStore } from '@/state/ui';
import { useUnits } from '@/hooks/useUnits';
import {
  formatHardness,
  hardnessLabel,
  hardnessFromDisplay,
  type HardnessUnit,
} from '@/lib/units';
import type { TapKind, TapReading } from '@/lib/types';
import { GuideButton } from '../components/guides/GuideButton';

type TapParam = 'ammonia' | 'nitrite' | 'nitrate' | 'ph' | 'kh' | 'gh';

const FIXED_PARAMS: { key: TapParam; label: string; step: string }[] = [
  { key: 'ammonia', label: 'Ammonia (ppm)', step: '0.01' },
  { key: 'nitrite', label: 'Nitrite (ppm)', step: '0.01' },
  { key: 'nitrate', label: 'Nitrate (ppm)', step: '0.01' },
  { key: 'ph', label: 'pH', step: '0.1' },
];
const buildParams = (hardness: HardnessUnit): { key: TapParam; label: string; step: string }[] => [
  ...FIXED_PARAMS,
  { key: 'kh', label: `KH (${hardnessLabel(hardness, 'kh')})`, step: '0.1' },
  { key: 'gh', label: `GH (${hardnessLabel(hardness, 'gh')})`, step: '0.1' },
];

type TapFormState = Record<TapParam | 'date', string>;
const initialForm: TapFormState = {
  date: '',
  ammonia: '',
  nitrite: '',
  nitrate: '',
  ph: '',
  kh: '',
  gh: '',
};

const toNum = (s: string): number | null => {
  const t = s.trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

const toDh = (s: string, unit: HardnessUnit): number | null => {
  const n = toNum(s);
  return n == null ? null : hardnessFromDisplay(n, unit);
};

const fmt = (n?: number | null): string => (n == null ? '—' : String(n));

const TapForm = ({
  kind,
  title,
  latest,
  hardness,
}: {
  kind: TapKind;
  title: string;
  latest?: TapReading;
  hardness: HardnessUnit;
}) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<TapFormState>(initialForm);
  const [error, setError] = useState<string | null>(null);
  const params = buildParams(hardness);

  const handleField = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await tapRepo.add(kind, {
        date_iso: form.date || undefined,
        ammonia: toNum(form.ammonia),
        nitrite: toNum(form.nitrite),
        nitrate: toNum(form.nitrate),
        ph: toNum(form.ph),
        kh: toDh(form.kh, hardness),
        gh: toDh(form.gh, hardness),
      });
      setForm(initialForm);
      await queryClient.invalidateQueries({ queryKey: ['tap-latest', kind] });
      await queryClient.invalidateQueries({ queryKey: ['tap-compare'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="neu-raised space-y-3 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {latest && (
          <span className="text-xs text-[var(--neu-text-muted)] whitespace-nowrap">last logged {latest.date_iso}</span>
        )}
      </div>

      <FormGrid className="items-end">
        <div className="xl:col-span-2">
          <Label htmlFor={`${kind}-date`}>Date</Label>
          <Input
            id={`${kind}-date`}
            name="date"
            type="date"
            value={form.date}
            onChange={handleField}
            className="mt-1 px-2"
          />
        </div>
        {params.map((p) => (
          <div key={p.key}>
            <Label htmlFor={`${kind}-${p.key}`}>{p.label}</Label>
            <Input
              id={`${kind}-${p.key}`}
              name={p.key}
              type="number"
              step={p.step}
              value={form[p.key]}
              onChange={handleField}
              className="mt-1"
            />
          </div>
        ))}
      </FormGrid>

      {error && <p role="alert" className="neu-pressed p-3 text-sm text-[var(--neu-bad)]">{error}</p>}

      <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
        <FormActions
          isNew
          onBack={() => window.history.back()}
          onDelete={() => {
            setForm(initialForm);
            setError(null);
          }}
        />
        <Button type="submit" className="flex-1">Save {title}</Button>
      </div>
    </form>
  );
};

const TapWater = () => {
  const selectedTankId = useUIStore((s) => s.selectedTankId);
  const { data: tanks } = useTanks();
  const { hardness } = useUnits();

  const { data: fresh } = useQuery({
    queryKey: ['tap-latest', 'tap'],
    queryFn: () => tapRepo.latest('tap'),
  });
  const { data: aged } = useQuery({
    queryKey: ['tap-latest', 'tap_24h'],
    queryFn: () => tapRepo.latest('tap_24h'),
  });
  const notes = fresh && aged ? compareTap(fresh, aged) : [];

  const { data: tankReadings } = useQuery({
    queryKey: ['readings', selectedTankId],
    queryFn: () => readingsRepo.listByTank(selectedTankId as string),
    enabled: Boolean(selectedTankId),
  });
  const tankLatest = tankReadings && tankReadings.length > 0 ? tankReadings[0] : undefined;
  const tankName = tanks?.find((t) => t.id === selectedTankId)?.name;

  const fmtH = (dh: number | null | undefined, kind: "kh" | "gh"): string =>
    dh == null ? "—" : formatHardness(dh, hardness, kind);
  const sideBySide: { label: string; tap: string; tank: string }[] = [
    { label: 'Ammonia (ppm)', tap: fmt(fresh?.ammonia), tank: fmt(tankLatest?.ammonia) },
    { label: 'Nitrite (ppm)', tap: fmt(fresh?.nitrite), tank: fmt(tankLatest?.nitrite) },
    { label: 'Nitrate (ppm)', tap: fmt(fresh?.nitrate), tank: fmt(tankLatest?.nitrate) },
    { label: 'pH', tap: fmt(fresh?.ph), tank: fmt(tankLatest?.ph) },
    { label: `KH (${hardnessLabel(hardness, "kh")})`, tap: fmtH(fresh?.kh, "kh"), tank: fmtH(tankLatest?.kh, "kh") },
    { label: `GH (${hardnessLabel(hardness, "gh")})`, tap: fmtH(fresh?.gh, "gh"), tank: fmtH(tankLatest?.gh, "gh") },
  ];

  return (
    <FluidContainer>
      <PageHeader
        title="Tap Water"
        actions={<GuideButton guide="tap-water" />}
        info="Log a fresh draw, then the same water after 24h, to catch a pH swing or free ammonia before it reaches the tank."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <TapForm kind="tap" title="Fresh tap" latest={fresh} hardness={hardness} />
        <TapForm kind="tap_24h" title="After 24h (aged)" latest={aged} hardness={hardness} />
      </div>

      <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-2">
      <Card size="sm">
        <CardHeader>
          <CardTitle>24-hour test</CardTitle>
        </CardHeader>
        <CardContent>
          {!fresh || !aged ? (
            <p className="text-sm text-[var(--neu-text-muted)]">
              Log both a fresh draw and a 24h-aged sample to compare them.
            </p>
          ) : notes.length === 0 ? (
            <p className="text-sm text-[var(--neu-ok)]">
              Stable: pH held and no free ammonia appeared over 24h. Safe to dose.
            </p>
          ) : (
            <ul className="space-y-2">
              {notes.map((n, i) => (
                <li
                  key={i}
                  className="neu-pressed p-2 text-sm text-[var(--neu-warn)]"
                >
                  {n}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>{tankName ? `Tap vs ${tankName}` : 'Tap vs tank'}</CardTitle>
          {selectedTankId ? (
            <CardDescription>Latest tank reading next to the fresh tap draw.</CardDescription>
          ) : (
            <CardDescription>Select a tank from the sidebar to compare.</CardDescription>
          )}
        </CardHeader>
        <CardContent>
          <DenseTable label={tankName ? `Tap vs ${tankName}` : 'Tap vs tank'} cols={['40%', '30%', '30%']} minWidth="20rem">
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Fresh tap</th>
                <th>Tank (latest)</th>
              </tr>
            </thead>
            <tbody>
              {sideBySide.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td className="whitespace-nowrap tabular-nums">{row.tap}</td>
                  <td className="whitespace-nowrap tabular-nums">{row.tank}</td>
                </tr>
              ))}
            </tbody>
          </DenseTable>
        </CardContent>
      </Card>
      </div>
    </FluidContainer>
  );
};

export default TapWater;
