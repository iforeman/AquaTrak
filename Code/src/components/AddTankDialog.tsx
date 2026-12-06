import { useState } from 'react';
import { WaterProfileEditor } from './water/WaterProfileEditor';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { useCreateTank } from '../hooks/useTanks';
import { useUnits } from '../hooks/useUnits';
import { equipmentRepo } from '../lib/repos/equipment';
import { deleteTank } from '../lib/repos/tanks';
import { type TankInput } from '../lib/repos/tanks';
import {
  boxCm,
  dimsToCm,
  tankFields,
} from '../lib/aquacalcTank';
import {
  AquaCalcPro,
  type AquaCalcApplyPayload,
} from '../vendor/aquacalc-pro';
import { EquipmentTypePicker } from './equipment/EquipmentParts';
import { Button } from './ui/button';
import { FormActions } from './ui/formActions';
import { Input } from './ui/input';
import { Label } from './ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { GuideButton } from './guides/GuideButton';

export function AddTankEquipmentStep({
  selected,
  onChange,
  onSkip,
  onSave,
}: {
  selected: string[];
  onChange: (keys: string[]) => void;
  onSkip: () => void;
  onSave: () => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--neu-text)]">Which equipment does it have?</p>
      <EquipmentTypePicker selected={selected} onChange={onChange} />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onSkip}>
          Skip
        </Button>
        <Button onClick={onSave} disabled={selected.length === 0}>
          Add equipment
        </Button>
      </div>
    </div>
  );
}

interface AddTankDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AddTankDialog: React.FC<AddTankDialogProps> = ({
  open,
  onOpenChange,
}) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const createTank = useCreateTank();
  const { volume, length } = useUnits();

  const lenUnit = length === 'in' ? 'inch' : 'cm';
  const volUnit = volume === 'usgal' ? 'US Gal' : 'L';

  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [newTankId, setNewTankId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const reset = () => {
    setName('');
    setError(null);
    setNewTankId(null);
    setPicked([]);
  };

  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: ['tanks'] });
    reset();
    onOpenChange(false);
  };

  const onError = (err: unknown) => {
    setError(err instanceof Error ? err.message : 'Could not create tank');
  };

  const baseTankInput = (name: string, tank_kit_id: string): TankInput => ({
    id: crypto.randomUUID(),
    name,
    tank_kit_id,
    plants: '',
    is_quarantine: 0,
    is_breeding: 0,
    filtration_config: null,
    ledger_enabled: 0,
  });

  const apply = async (payload: AquaCalcApplyPayload) => {
    const aquarium = name.trim();
    if (!aquarium) {
      setError('Give the aquarium a name first.');
      return;
    }
    setError(null);
    try {
      const box = boxCm(payload.shape, dimsToCm(payload.dims, lenUnit));
      const { tank_kit_id: _kit, ...base } = baseTankInput(aquarium, '');
      const tank = await createTank.mutateAsync({
        kit: { brand: 'Custom', model: aquarium, ...box, litres: payload.results.volumeL },
        tank: { ...base, ...tankFields(payload, lenUnit) },
      });
      void queryClient.invalidateQueries({ queryKey: ['tanks'] });
      setNewTankId(tank.id);
    } catch (err) {
      onError(err);
    }
  };

  const saveEquipment = async () => {
    if (!newTankId) return;
    try {
      await equipmentRepo.addStarter(newTankId, picked);
      onSuccess();
      navigate(`/tank/${newTankId}/equipment`);
    } catch (err) {
      onError(err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-5xl sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Add an aquarium</DialogTitle>
          <DialogDescription>Name it, then measure it with AquaCalc Pro.</DialogDescription>
          <div><GuideButton guide="setup" /></div>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="font-semibold text-[var(--neu-text)]">
              Name
            </Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Living room tank"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <FormActions
            isNew={!newTankId}
            onBack={() => {
              reset();
              onOpenChange(false);
            }}
            onDelete={async () => {
              if (newTankId) {
                await deleteTank(newTankId);
                void queryClient.invalidateQueries({ queryKey: ['tanks'] });
              }
              reset();
              onOpenChange(false);
            }}
          />

          {newTankId ? (
            <div className="space-y-4">
              <WaterProfileEditor tankId={newTankId} />
              <AddTankEquipmentStep
              selected={picked}
              onChange={setPicked}
              onSkip={onSuccess}
              onSave={() => void saveEquipment()}
              />
            </div>
          ) : (
            <div className="h-[70vh] min-h-[520px]">
              <AquaCalcPro
                lenUnit={lenUnit}
                volUnit={volUnit}
                onApply={apply}
                onClose={() => onOpenChange(false)}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
