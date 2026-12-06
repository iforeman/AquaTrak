import { useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FluidContainer, PageHeader } from '@/components/ui/page';
import { FormActions } from '@/components/ui/formActions';
import { LevelBadge } from '@/components/ui/levelBadge';
import { analyzeTestStrip, type ReadingDraft } from '@/lib/ai';
import { useTankStock } from '@/hooks/useTankStock';
import { WaterChangeCalc } from '@/components/WaterChangeCalc';
import { WaterTestTable, WaterTestHistory, waterTestRows, generalLevel, type WaterTestField } from '@/components/water/WaterTestTable';
import { assessReading, type ReadingAssessment, type ReadingForAssessment } from '@/lib/waterGuide';
import { readingsRepo } from '@/lib/repos/readings';
import { stripKitsRepo } from '@/lib/repos/stripKits';
import { useUnits } from '@/hooks/useUnits';
import { useReadingLabels } from '@/hooks/useReadingLabels';
import {
  tempFromDisplay,
  hardnessFromDisplay,
  hardnessToDisplay,
  type TempUnit,
  type HardnessUnit,
} from '@/lib/units';
import { salinityToSg } from '@/lib/waterRanges';
import { useWaterProfile } from '@/hooks/useWaterProfile';
import {
  PARAM_INFO,
  fromDisplay,
  paramsOfTier,
  rangeText,
  targetStatus,
  targetText,
  toDisplay,
  unitOf,
  type DisplayUnits,
  type ProfileParam,
  type WaterProfile,
} from '@/lib/waterProfile';
import { freeAmmonia, nh3Level, NH3_LABEL } from '@/lib/ammonia';

export function tempInputToC(raw: string, unit: TempUnit): string {
  const n = Number(raw.trim());
  if (raw.trim() === '' || !Number.isFinite(n)) return raw;
  return String(Math.round(tempFromDisplay(n, unit) * 100) / 100);
}

export function hardnessInputToDh(raw: string, unit: HardnessUnit): string {
  const n = Number(raw.trim());
  if (raw.trim() === '' || !Number.isFinite(n)) return raw;
  return String(Math.round(hardnessFromDisplay(n, unit) * 100) / 100);
}

export function stripHardnessDisplay(dh: number, unit: HardnessUnit): string {
  return String(Math.round(hardnessToDisplay(dh, unit) * 100) / 100);
}

const STRIP_PADS = ['ammonia', 'nitrite', 'nitrate', 'ph', 'kh', 'gh'] as const;
export function mergeStripRead<T extends Record<(typeof STRIP_PADS)[number], string>>(
  prev: T,
  read: ReadingDraft,
): T {
  const next = { ...prev };
  for (const pad of STRIP_PADS) {
    const v = read[pad];
    if (v != null) next[pad] = String(v) as T[typeof pad];
  }
  return next;
}

const toNum = (s: string): number | null => {
  const t = s.trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

export const EVENT_TAGS = ['Water Change', 'Fertilizer Dosed', 'Filter Cleaned', 'CO₂ Adjusted'] as const;

export function localDateTime(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function visibleFields(
  order: readonly WaterTestField[],
  regular: readonly string[],
  added: readonly string[],
): { main: WaterTestField[]; extra: WaterTestField[] } {
  return {
    main: order.filter((f) => regular.includes(f)),
    extra: order.filter((f) => added.includes(f) && !regular.includes(f)),
  };
}

export function liveStatus(
  field: WaterTestField,
  raw: string,
  profile: WaterProfile,
  units: DisplayUnits,
): 'ok' | 'low' | 'high' | null {
  const v = toNum(raw);
  if (v == null) return null;
  const p = field as ProfileParam;
  return targetStatus(profile[p], fromDisplay(p, v, units));
}

const WaterTest = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    ammonia: '',
    nitrite: '',
    nitrate: '',
    ph: '',
    temperature: '',
    tds: '',
    phosphate: '',
    chlorine: '',
    conductivity: '',
    co2: '',
    iron: '',
    calcium: '',
    magnesium: '',
    copper: '',
    oxygen: '',
    salinity: '',
    iodine: '',
    kh: '',
    gh: ''
  });
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [calcOpen, setCalcOpen] = useState(false);
  const [testedAt, setTestedAt] = useState(localDateTime);
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [added, setAdded] = useState<WaterTestField[]>([]);
  const { profile } = useWaterProfile(id || '');
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { temp: tempUnit, hardness } = useUnits();
  const { labels } = useReadingLabels();
  const tempC = tempInputToC(formData.temperature, tempUnit);

  const { data: stockData } = useTankStock(id || "");

  const { data: readings } = useQuery({
    queryKey: ["readings", id],
    queryFn: () => readingsRepo.listByTank(id || ""),
    enabled: Boolean(id),
  });

  const { data: activeKit } = useQuery({
    queryKey: ["strip-kit", "active"],
    queryFn: () => stripKitsRepo.getActive(),
  });
  const latestNitrate = readings && readings.length > 0 ? readings[0]?.nitrate ?? null : null;
  const species = stockData?.stock.map((s) => s.fish) ?? [];
  const reading: ReadingForAssessment = {
    ammonia: toNum(formData.ammonia),
    nitrite: toNum(formData.nitrite),
    nitrate: toNum(formData.nitrate),
    ph: toNum(formData.ph),
    temperature: toNum(tempC),
  };
  const byParam: Record<string, ReadingAssessment | undefined> = {};
  for (const a of assessReading(reading, species)) byParam[a.param.toLowerCase()] = a;

  const nh3 = freeAmmonia(toNum(formData.ammonia), toNum(formData.ph), toNum(tempC));
  const nh3LevelName = nh3 == null ? null : nh3Level(nh3);
  const nh3Color =
    nh3LevelName == null
      ? ""
      : nh3LevelName === "ok"
        ? "text-[var(--neu-ok)]"
        : nh3LevelName === "toxic" || nh3LevelName === "deadly"
          ? "text-[var(--neu-bad)]"
          : "text-[var(--neu-warn)]";

  const badgeFor = (field: string) => {
    const a = byParam[field];
    if (!a) return null;
    return <LevelBadge level={a.level} title={a.text} />;
  };

  const testRows = waterTestRows(
    { temperature: labels.temperature.label, kh: labels.kh.label, conductivity: labels.conductivity, salinity: labels.salinity },
    tempUnit,
    hardness,
  );
  const units = { temp: tempUnit, hardness };
  const statusFor = (field: WaterTestField) => {
    const stock = badgeFor(field);
    const st = liveStatus(field, formData[field], profile, units);
    if (st) {
      const target = st === 'ok'
        ? <LevelBadge level="safe" data-target="ok">✓ In range</LevelBadge>
        : <LevelBadge level="caution" data-target={st}>{st === 'low' ? 'Low' : 'High'}</LevelBadge>;
      return <span className="flex flex-wrap gap-1">{target}{stock}</span>;
    }
    if (stock) return stock;
    const dh = field === 'kh' || field === 'gh' ? hardnessInputToDh(formData[field], hardness) : undefined;
    const level = generalLevel(field, formData[field], dh);
    return level ? <LevelBadge level={level} /> : null;
  };

  const lastFor = (field: WaterTestField): string | null => {
    const r = readings?.find((x) => typeof x[field] === 'number');
    if (!r) return null;
    const p = field as ProfileParam;
    const unit = unitOf(p, units);
    return `Last: ${toDisplay(p, r[field] as number, units)}${unit ? ` ${unit}` : ''}`;
  };
  const noteFor = (field: WaterTestField) => {
    const hint = [targetText(field as ProfileParam, profile[field as ProfileParam], units), lastFor(field)].filter(Boolean).join(' · ');
    let extra: React.ReactNode = null;
    if (field === 'ammonia' && nh3 != null && nh3LevelName) {
      extra = <span className={nh3Color}>Free ammonia (NH3): {nh3} ppm · {NH3_LABEL[nh3LevelName]}</span>;
    } else if (field === 'salinity' && formData.salinity) {
      extra = <span className="text-[var(--neu-text-muted)]">SG {salinityToSg(Number(formData.salinity))}</span>;
    }
    if (!hint && !extra) return null;
    return (
      <>
        {hint ? <span className="mr-2 text-[var(--neu-text-muted)]">{hint}</span> : null}
        {extra}
      </>
    );
  };

  const rows = testRows.map((r) => {
    const p = r.name as ProfileParam;
    const set = profile[p];
    const t = rangeText(set.min == null ? null : toDisplay(p, set.min, units), set.max == null ? null : toDisplay(p, set.max, units));
    return { ...r, safe: t ? `${t}${r.unit ? ` ${r.unit}` : ''}` : '' };
  });
  const regular = paramsOfTier(profile, 'regular');
  const { main, extra } = visibleFields(rows.map((r) => r.name), regular, added);
  const adhocChoices = paramsOfTier(profile, 'adhoc').filter((p) => !added.includes(p as WaterTestField));
  const addTest = (f: WaterTestField) => setAdded((a) => (a.includes(f) ? a : [...a, f]));
  const removeTest = (f: WaterTestField) => {
    setAdded((a) => a.filter((x) => x !== f));
    setFormData((prev) => ({ ...prev, [f]: '' }));
  };

  const handleScan = async () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-picking the same photo
    if (!file) return;

    setIsScanning(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const result = await analyzeTestStrip(
        dataUrl.split(',')[1] ?? '',
        activeKit ? JSON.stringify(activeKit) : null,
      );
      setFormData((prev) => {
        const next = mergeStripRead(prev, result);
        if (result.kh != null) next.kh = stripHardnessDisplay(result.kh, hardness);
        if (result.gh != null) next.gh = stripHardnessDisplay(result.gh, hardness);
        return next;
      });
      for (const pad of STRIP_PADS) if (result[pad] != null && !regular.includes(pad)) addTest(pad);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsScanning(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    try {
      const shown = new Set<string>([...main, ...extra]);
      const form = Object.fromEntries(
        Object.entries(formData).map(([k, v]) => [k, shown.has(k) ? v : '']),
      ) as typeof formData;
      await readingsRepo.createFromForm(
        id,
        {
          ...form,
          kh: hardnessInputToDh(form.kh, hardness),
          gh: hardnessInputToDh(form.gh, hardness),
          temperature: tempInputToC(form.temperature, tempUnit),
        },
        { testedAt, notes, tags },
      );
      await queryClient.invalidateQueries({ queryKey: ['readings', id] });
      navigate(`/tank/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <FluidContainer>
      <PageHeader
        level={2}
        title="Log water test"
        info={`Upload a photo of your test strip for automatic reading${activeKit ? `\nReading as “${activeKit.name}” — choose kit` : ''}`}
        toolbar={
          activeKit ? (
            <p className="flex min-w-0 gap-1 text-sm text-[var(--neu-text-muted)]">
              <span className="truncate" title={`Reading as “${activeKit.name}”`}>Reading as “{activeKit.name}”</span>
              <span className="shrink-0">
                —{' '}
                <button type="button" className="underline hover:text-[var(--neu-text)]" onClick={() => navigate('/water/kits')}>
                  choose kit
                </button>
              </span>
            </p>
          ) : null
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setCalcOpen(true)}>
              Water change calculator
            </Button>
            <Button
              size="sm"
              onClick={handleScan}
              data-active={isScanning}
              disabled={isScanning}
              variant="outline"
              className="data-[active=true]:shadow-[var(--neu-pressed-sm)]"
            >
              <Camera className="text-[var(--neu-accent)]" />
              {isScanning ? 'Scanning...' : 'Scan Strip'}
            </Button>
          </>
        }
      />
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />
      {error && <p role="alert" className="neu-pressed p-3 text-sm text-[var(--neu-bad)]">{error}</p>}

      <form onSubmit={handleSubmit} className="neu-raised p-3 md:p-4 space-y-3">
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--neu-text)]">
          Date and time
          <input
            type="datetime-local"
            aria-label="Date and time"
            value={testedAt}
            max={localDateTime()}
            onChange={(e) => setTestedAt(e.target.value)}
            className="neu-inset px-2 py-1 text-sm font-normal"
          />
        </label>

        {main.length ? (
          <WaterTestTable rows={rows.filter((r) => main.includes(r.name))} values={formData} onChange={handleChange} status={statusFor} note={noteFor} />
        ) : (
          <p className="text-sm text-[var(--neu-text-muted)]">This aquarium has no Regular tests. Add one below, or choose them in Edit Tank.</p>
        )}

        {extra.length ? (
          <div aria-label="Ad-Hoc tests in this log" role="group">
            <WaterTestTable
              rows={rows.filter((r) => extra.includes(r.name))}
              values={formData}
              onChange={handleChange}
              status={statusFor}
              note={noteFor}
              onRemove={removeTest}
            />
          </div>
        ) : null}

        {adhocChoices.length ? (
          <div role="group" aria-label="Add Ad-Hoc Test" className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[var(--neu-text)]">+ Add Ad-Hoc Test</span>
            {adhocChoices.map((p) => (
              <button key={p} type="button" className="neu-btn text-xs" onClick={() => addTest(p as WaterTestField)}>
                + {rows.find((r) => r.name === p)?.label ?? PARAM_INFO[p].label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="grid items-start gap-3 xl:grid-cols-2">
          <div role="group" aria-label="Event tags" className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[var(--neu-text)]">Events</span>
            {EVENT_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tags.includes(t)}
                onClick={() => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}
                className="neu-btn text-xs aria-pressed:shadow-[var(--neu-pressed-sm)] aria-pressed:text-[var(--neu-accent)]"
              >
                {t}
              </button>
            ))}
          </div>
          <textarea
            aria-label="Notes"
            placeholder="Notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="neu-inset w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end space-x-3">
          <FormActions
            isNew
            onBack={() => navigate(`/tank/${id}`)}
            onDelete={() => navigate(`/tank/${id}`)}
          />
          <Button type="submit">Save Results</Button>
        </div>
      </form>

      <details className="neu-pressed rounded-2xl p-3">
        <summary className="font-semibold text-[var(--neu-text)]">Target ranges for this aquarium</summary>
        <ul className="mt-2 grid gap-x-3 gap-y-1 text-sm text-[var(--neu-text-muted)] md:grid-cols-2 xl:grid-cols-4">
          {rows.filter((r) => r.safe).map((r) => (
            <li key={r.name}>{r.label}: {r.safe}</li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-[var(--neu-text-muted)]">
          Change them, and which tests are Regular or Ad-Hoc, in{' '}
          <button type="button" className="underline hover:text-[var(--neu-text)]" onClick={() => navigate(`/tank/${id}/edit`)}>
            Edit Tank
          </button>
          .
        </p>
      </details>

      <section aria-labelledby="past-tests" className="neu-raised p-3 md:p-4 space-y-3">
        <h2 id="past-tests" className="text-lg font-semibold text-[var(--neu-text)]">Past tests</h2>
        <WaterTestHistory readings={readings ?? []} rows={testRows} tempUnit={tempUnit} hardness={hardness} />
      </section>

      <WaterChangeCalc
        open={calcOpen}
        onOpenChange={setCalcOpen}
        litres={stockData?.litres ?? 0}
        currentNitrate={latestNitrate}
      />
    </FluidContainer>
  );
};

export default WaterTest;