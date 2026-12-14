import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';

import { analyzeTankPhoto, type TankDraft } from '../lib/ai';
import { tanksRepo } from '../lib/repos/tanks';
import { stockRepo } from '../lib/repos/stock';
import { fishCatalog, type FishSpecies } from '../lib/catalog';
import { candidatePrefill } from '../lib/fuzzy';
import { useUnits } from '../hooks/useUnits';
import { formatVolume } from '../lib/units';
import { Button } from '../components/ui/button';
import { FormActions } from '../components/ui/formActions';
import { FluidContainer, FormGrid, PageHeader } from '../components/ui/page';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';

interface FishRow {
  key: string;
  name: string;
}

function readImageBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function TankScanReview() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { volume } = useUnits();

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [litres, setLitres] = useState('');
  const [filterType, setFilterType] = useState('');
  const [hasPlants, setHasPlants] = useState(false);
  const [fishRows, setFishRows] = useState<FishRow[]>([]);

  const [catalog, setCatalog] = useState<FishSpecies[]>([]);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const rows = await fishCatalog();
      if (active) setCatalog(rows);
    })();
    return () => {
      active = false;
    };
  }, []);

  const runAnalyze = async (b64: string) => {
    setScanning(true);
    setScanError(null);
    try {
      const draft: TankDraft = await analyzeTankPhoto(b64);
      setLitres(draft.litres_estimate != null ? String(draft.litres_estimate) : '');
      setFilterType(draft.filter_type ?? '');
      setHasPlants(draft.has_plants);
      setFishRows(draft.fish.map((n) => ({ key: crypto.randomUUID(), name: n })));
    } catch (error) {
      setScanError(error instanceof Error ? error.message : 'Could not read the photo');
    } finally {
      setScanning(false);
    }
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target?.files?.[0];
    event.target.value = ''; // so picking the same photo again re-runs the scan
    if (!file) return;
    void runAnalyze(await readImageBase64(file));
  };

  const updateFish = (key: string, value: string) =>
    setFishRows((rows) => rows.map((r) => (r.key === key ? { ...r, name: value } : r)));
  const dropFish = (key: string) =>
    setFishRows((rows) => rows.filter((r) => r.key !== key));

  const hasDraft =
    litres !== '' || filterType !== '' || hasPlants || fishRows.length > 0 || name !== '';

  const estimate = litres.trim() === '' ? null : Number(litres);
  const litresToStore =
    estimate != null && Number.isFinite(estimate) && estimate > 0 ? estimate : null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      const tank = await tanksRepo.create({
        id: crypto.randomUUID(),
        name: name.trim() || 'Scanned tank',
        tank_kit_id: '',
        plants: hasPlants ? 'lightly' : 'none',
        is_quarantine: 0,
        is_breeding: 0,
        filtration_config: null,
        ledger_enabled: 0,
        vol_total_litres: litresToStore,
      });
      for (const row of fishRows) {
        const pre = candidatePrefill(row.name, catalog);
        if (pre) await stockRepo.add(tank.id, pre.species.name, pre.qty);
      }
      await queryClient.invalidateQueries({ queryKey: ['tanks'] });
      navigate(`/tank/${tank.id}`);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not create tank');
      setSaving(false);
    }
  };

  return (
    <FluidContainer>
      <PageHeader title="Scan a tank" />

      <div className={hasDraft ? 'grid grid-cols-1 items-start gap-3 xl:grid-cols-3' : undefined}>
        <Card size="sm">
          <CardHeader>
            <CardTitle>Add a tank from a photo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Take or choose a photo of a tank. A local vision model reads its size,
              filter and the fish in it; you confirm the result before the tank is added.
            </p>

            <label className="inline-block cursor-pointer rounded-lg border border-input px-3 py-1.5 text-sm">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFile}
                disabled={scanning}
              />
              Choose a photo…
            </label>

            {scanning && <p className="text-sm text-muted-foreground">Reading photo…</p>}
            {scanError && <p className="text-sm text-destructive">{scanError}</p>}

            {!hasDraft && !scanning && (
              <p className="text-sm text-muted-foreground">
                Choose a photo above to start.
              </p>
            )}
          </CardContent>
        </Card>

        {hasDraft && (
          <Card size="sm" className="min-w-0 xl:col-span-2">
            <CardContent>
            <form onSubmit={submit} className="space-y-3">
              <FormGrid cols={2}>
                <div className="space-y-1">
                  <Label htmlFor="scan-name">Tank name</Label>
                  <Input
                    id="scan-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Scanned tank"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="scan-litres">Volume (L)</Label>
                  <Input
                    id="scan-litres"
                    inputMode="decimal"
                    value={litres}
                    onChange={(e) => setLitres(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    {litresToStore != null
                      ? `Saved volume: ${formatVolume(litresToStore, volume)}`
                      : 'No size: set one later under Edit tank.'}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="scan-filter">Filter seen</Label>
                  <Input
                    id="scan-filter"
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Not saved: set the filter up under Filtration after the tank is added.
                  </p>
                </div>
                <label className="flex items-center gap-2 self-end pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={hasPlants}
                    onChange={(e) => setHasPlants(e.target.checked)}
                  />
                  <span>Planted (saved as light planting)</span>
                </label>
              </FormGrid>

              <div className="space-y-2">
                <Label>Detected fish</Label>
                {fishRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">None detected.</p>
                ) : (
                  fishRows.map((row) => {
                    const match = catalog.length ? candidatePrefill(row.name, catalog) : null;
                    return (
                      <div key={row.key} className="flex items-center gap-2">
                        <Input
                          value={row.name}
                          onChange={(e) => updateFish(row.key, e.target.value)}
                          className="flex-1"
                        />
                        <span className="w-40 shrink-0 text-xs text-muted-foreground">
                          {catalog.length === 0
                            ? '…'
                            : match
                              ? `→ ${match.species.name} · group ${match.qty}`
                              : 'No catalog match'}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => dropFish(row.key)}
                          aria-label="Remove"
                        >
                          Remove
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>

              {saveError && <p className="text-sm text-destructive">{saveError}</p>}

              <div className="flex gap-2">
                <Button type="submit" disabled={saving || !hasDraft}>
                  {saving ? 'Saving…' : 'Create tank'}
                </Button>
                <FormActions
                  isNew
                  disabled={saving}
                  onBack={() => navigate('/tanks')}
                  onDelete={() => navigate('/tanks')}
                />
              </div>
            </form>
            </CardContent>
          </Card>
        )}
      </div>
    </FluidContainer>
  );
}
