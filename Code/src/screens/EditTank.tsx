import { useEffect, useState } from 'react';
import { WaterProfileEditor } from '@/components/water/WaterProfileEditor';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { tanksRepo } from '../lib/repos/tanks';
import { kitsRepo } from '../lib/repos/kits';
import { Tank } from '../lib/types';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Switch } from '../components/ui/switch';
import { FormActions } from '../components/ui/formActions';
import { FluidContainer, FormGrid, PageHeader } from '../components/ui/page';
import { DeleteTankDialog } from '../components/DeleteTankDialog';
import TankDetailsForm, { type TankDetails } from '../components/TankDetailsForm';
import { boxCm, dimsToCm } from '../lib/aquacalcTank';
import type { AquaCalcApplyPayload, LenUnit } from '../vendor/aquacalc-pro';

const PLANT_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'lightly', label: 'Light' },
  { value: 'mid', label: 'Moderate' },
  { value: 'heavily', label: 'Heavy' },
] as const;

const isValidPlant = (p: string) => PLANT_OPTIONS.some((o) => o.value === p);

const LABEL = 'text-sm text-[var(--neu-text-muted)]';

const EMPTY_DETAILS: TankDetails = {
  tank_type: null,
  shape: null,
  status: null,
  setup_date: null,
  supplier_id: null,
  price: null,
  floor_type: null,
  substrate_height_cm: null,
  dims_json: null,
  vol_total_litres: null,
  vol_real_litres: null,
  vol_useful_litres: null,
  target_ph: null,
  target_gh: null,
  target_kh: null,
  target_temp: null,
  description: null,
  notes: null,
};

export function detailsOf(tank: Tank): TankDetails {
  const keys = Object.keys(EMPTY_DETAILS) as (keyof TankDetails)[];
  return Object.fromEntries(keys.map((k) => [k, tank[k]])) as TankDetails;
}

export default function EditTank() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tank, setTank] = useState<Tank | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [plants, setPlants] = useState('none');
  const [quarantine, setQuarantine] = useState(false);
  const [breeding, setBreeding] = useState(false);
  const [details, setDetails] = useState<TankDetails>(EMPTY_DETAILS);
  const [measured, setMeasured] = useState<{
    p: AquaCalcApplyPayload;
    lenUnit: LenUnit;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const got = await tanksRepo.get(id ?? '');
        if (!active) return;
        if (!got) return;
        setTank(got);
        setName(got.name);
        setPlants(isValidPlant(got.plants) ? got.plants : 'none');
        setQuarantine(got.is_quarantine === 1);
        setBreeding(got.is_breeding === 1);
        setDetails(detailsOf(got));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSave = async () => {
    if (!tank) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('Name is required');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await tanksRepo.update(tank.id, {
        name: trimmed,
        plants,
        is_quarantine: quarantine ? 1 : 0,
        is_breeding: breeding ? 1 : 0,
        ...details,
      });
      if (measured && tank.tank_kit_id) {
        await kitsRepo.updateSize(tank.tank_kit_id, {
          ...boxCm(measured.p.shape, dimsToCm(measured.p.dims, measured.lenUnit)),
          litres: measured.p.results.volumeL,
        });
      }
      await queryClient.invalidateQueries();
      navigate(`/tank/${tank.id}`);
    } catch {
      setFormError('Failed to save tank');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <FluidContainer>Loading tank…</FluidContainer>;
  }

  if (!tank) {
    return (
      <FluidContainer>
        <PageHeader title="Tank not found" />
        <Button variant="outline" onClick={() => navigate('/tanks')}>
          Back to tanks
        </Button>
      </FluidContainer>
    );
  }

  return (
    <FluidContainer>
      <PageHeader
        title="Edit tank"
        actions={
          <>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
            <FormActions
              onBack={() => navigate(`/tank/${tank.id}`)}
              onDelete={() => setDeleteOpen(true)}
              confirm={false}
              disabled={saving}
            />
          </>
        }
      />

      {formError && <p className="text-sm text-destructive">{formError}</p>}

      <div className="grid items-start gap-3 2xl:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Tank details</CardTitle>
              <CardDescription>Update this tank's name, plants and role.</CardDescription>
            </CardHeader>
            <CardContent>
              <FormGrid className="2xl:grid-cols-2 min-[1800px]:grid-cols-4">
                <div className="space-y-1">
                  <Label htmlFor="tankName" className={LABEL}>
                    Name
                  </Label>
                  <Input
                    id="tankName"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Living Room Tank"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="plants" className={LABEL}>
                    Plants
                  </Label>
                  <select
                    id="plants"
                    value={plants}
                    onChange={(e) => setPlants(e.target.value)}
                    className="neu-inset w-full"
                  >
                    {PLANT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="quarantine" className={LABEL}>
                    Quarantine tank
                  </Label>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="quarantine"
                      type="button"
                      aria-label="Quarantine tank"
                      aria-checked={quarantine}
                      data-state={quarantine ? 'checked' : 'unchecked'}
                      onClick={() => setQuarantine((v) => !v)}
                      className="shrink-0"
                    />
                    <p className="text-xs text-muted-foreground">
                      Flag this system as a quarantine tank.
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="breeding" className={LABEL}>
                    Breeding tank
                  </Label>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="breeding"
                      type="button"
                      aria-label="Breeding tank"
                      aria-checked={breeding}
                      data-state={breeding ? 'checked' : 'unchecked'}
                      onClick={() => setBreeding((v) => !v)}
                      className="shrink-0"
                    />
                    <p className="text-xs text-muted-foreground">
                      Flag this system as a breeding tank.
                    </p>
                  </div>
                </div>
              </FormGrid>
            </CardContent>
          </Card>

          <TankDetailsForm
            value={details}
            onChange={setDetails}
            onMeasured={(p, lenUnit) => setMeasured({ p, lenUnit })}
            className="2xl:grid-cols-2 min-[1800px]:grid-cols-4"
          />
        </div>

        <WaterProfileEditor tankId={tank.id} />
      </div>

      <DeleteTankDialog tank={tank} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </FluidContainer>
  );
}
