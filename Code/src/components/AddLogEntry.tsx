import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';

import { LOG_GROUPS } from '../lib/logbook';
import { localIsoDate } from '../lib/money';
import { loadPresets } from '../lib/logPresets';
import { logbookRepo } from '../lib/repos/ledger';
import { tanksRepo } from '../lib/repos/tanks';
import { type TankPhotoMeta } from '../lib/tankPhotos';
import { Button } from './ui/button';
import { FormActions } from './ui/formActions';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { SectionTitle } from './ui/sectionTitle';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

export interface AddLogEntryProps {
  tankId: string;
  onSaved: () => void;
}

function labelFor(kind: string): string {
  for (const g of LOG_GROUPS) {
    const k = g.kinds.find((x) => x.kind === kind);
    if (k) return k.label;
  }
  return kind;
}

const NO_ITEM_KINDS = new Set(['water_test', 'expense', 'income', 'task']);

export const MAINTENANCE_KINDS = new Set(['water_change', 'fert_dose', 'filter_clean', 'gravel_clean', 'note']);

export interface MaintenanceDetail {
  litres: number | null;
  percent: number | null;
  dose: number | null;
}

export function maintenanceTitle(kind: string, label: string, detail: MaintenanceDetail): string {
  const base = label.trim() || kind;
  if (kind === 'water_change') {
    const bits: string[] = [];
    if (detail.litres) bits.push(`${detail.litres} L`);
    if (detail.percent) bits.push(`(${detail.percent}%)`);
    return bits.length ? `${base} ${bits.join(' ')}` : base;
  }
  if (kind === 'fert_dose') {
    return detail.dose ? `${base} ${detail.dose} ml` : base;
  }
  return base;
}

export function entryTitle(kindLabel: string, qty: number, item: string): string {
  const it = item.trim();
  return it === '' ? kindLabel : `${kindLabel}: ${qty} × ${it}`;
}

export function hasStockEffect(kind: string): boolean {
  return kind === 'fish_birth' || kind === 'invert_birth' || kind === 'plant_multiplied';
}

function extFromName(name: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return m?.[1] ? m[1].toLowerCase() : 'jpg';
}

export default function AddLogEntry({ tankId, onSaved }: AddLogEntryProps) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState(LOG_GROUPS[0]?.kinds[0]?.kind ?? '');
  const [item, setItem] = useState('');
  const [qty, setQty] = useState('1');
  const [date, setDate] = useState(localIsoDate());
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [titleInput, setTitleInput] = useState('');
  const [litres, setLitres] = useState('');
  const [percent, setPercent] = useState('');
  const [dose, setDose] = useState('');
  const [presets, setPresets] = useState<string[]>([]);
  const [tankVolume, setTankVolume] = useState<number | null>(null);

  const isMaintenance = MAINTENANCE_KINDS.has(kind);
  const showItem = !NO_ITEM_KINDS.has(kind) && !isMaintenance;

  useEffect(() => {
    let alive = true;
    loadPresets()
      .then((list) => alive && setPresets(list))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!tankId) return;
    let alive = true;
    tanksRepo
      .get(tankId)
      .then((t) => {
        if (alive && t) setTankVolume(t.vol_real_litres ?? t.vol_useful_litres ?? t.vol_total_litres);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [tankId]);

  const onLitres = (v: string) => {
    setLitres(v);
    if (tankVolume && tankVolume > 0) {
      const p = Math.round((parseFloat(v) / tankVolume) * 100);
      if (Number.isFinite(p)) setPercent(String(p));
    }
  };
  const onPercent = (v: string) => {
    setPercent(v);
    if (tankVolume && tankVolume > 0) {
      const l = Math.round((parseFloat(v) / 100) * tankVolume * 10) / 10;
      if (Number.isFinite(l)) setLitres(String(l));
    }
  };

  const reset = () => {
    setKind(LOG_GROUPS[0]?.kinds[0]?.kind ?? '');
    setItem('');
    setQty('1');
    setDate(localIsoDate());
    setNote('');
    setFile(null);
    setTitleInput('');
    setLitres('');
    setPercent('');
    setDose('');
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFile(e.target.files?.[0] ?? null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const label = labelFor(kind);
      const qtyNum = Math.max(1, parseInt(qty, 10) || 1);
      const itemT = item.trim();
      const noteT = note.trim();

      let title: string;
      let payload: string | undefined;
      if (isMaintenance) {
        const base = titleInput.trim() || label;
        let detail: MaintenanceDetail = { litres: null, percent: null, dose: null };
        if (kind === 'water_change') {
          const l = parseFloat(litres);
          const p = parseFloat(percent);
          detail = {
            litres: Number.isFinite(l) ? l : null,
            percent: Number.isFinite(p) ? p : null,
            dose: null,
          };
          payload = JSON.stringify({ litres: detail.litres, percent: detail.percent });
        } else if (kind === 'fert_dose') {
          const d = parseFloat(dose);
          detail = { litres: null, percent: null, dose: Number.isFinite(d) ? d : null };
          payload = JSON.stringify({ dose: detail.dose });
        }
        title = maintenanceTitle(kind, base, detail);
      } else {
        title = entryTitle(label, qtyNum, itemT);
      }

      if (file) {
        const stockName = hasStockEffect(kind) ? await logbookRepo.resolveStockItem(kind, itemT) : null;
        const meta: TankPhotoMeta = {
          tank_id: tankId,
          event_type: kind,
          title,
          occurred_at: date,
          ext: extFromName(file.name),
          note: noteT || undefined,
        };
        await logbookRepo.addPhotoEntryWithEffect(meta, file, kind, stockName, qtyNum);
      } else {
        await logbookRepo.addEntry(tankId, {
          kind,
          title,
          note: noteT || null,
          occurredAt: date,
          qty: qtyNum,
          itemName: itemT,
          payload,
        });
      }

      reset();
      setOpen(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add entry');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Button onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden />
        Add entry
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add entry</DialogTitle>
            <DialogDescription>Log an event to the tank's ledger.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <SectionTitle>Entry</SectionTitle>
            <div className="space-y-2">
              <Label htmlFor="log-event" className="font-semibold text-[var(--neu-text)]">
                Event
              </Label>
              <select
                id="log-event"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                className="neu-inset w-full text-base"
              >
                {LOG_GROUPS.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.kinds.map((k) => (
                      <option key={k.kind} value={k.kind}>
                        {k.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {showItem && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="log-item" className="font-semibold text-[var(--neu-text)]">
                    Item
                  </Label>
                  <Input
                    id="log-item"
                    value={item}
                    onChange={(e) => setItem(e.target.value)}
                    placeholder="e.g. Neon tetra"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="log-qty" className="font-semibold text-[var(--neu-text)]">
                    Quantity
                  </Label>
                  <Input
                    id="log-qty"
                    type="number"
                    min="1"
                    step="1"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                  />
                </div>
              </div>
            )}

            {isMaintenance && (
              <div className="space-y-2">
                <Label htmlFor="log-title" className="font-semibold text-[var(--neu-text)]">
                  Title
                </Label>
                <Input
                  id="log-title"
                  list="log-presets"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="e.g. Water change"
                />
                <datalist id="log-presets">
                  {presets.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>

                {kind === 'water_change' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="log-litres" className="font-semibold text-[var(--neu-text)]">
                        Litres
                      </Label>
                      <Input
                        id="log-litres"
                        type="number"
                        min="0"
                        step="0.1"
                        value={litres}
                        onChange={(e) => onLitres(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="log-percent" className="font-semibold text-[var(--neu-text)]">
                        %
                      </Label>
                      <Input
                        id="log-percent"
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={percent}
                        onChange={(e) => onPercent(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {kind === 'fert_dose' && (
                  <div className="space-y-2">
                    <Label htmlFor="log-dose" className="font-semibold text-[var(--neu-text)]">
                      Dose (ml)
                    </Label>
                    <Input
                      id="log-dose"
                      type="number"
                      min="0"
                      step="0.1"
                      value={dose}
                      onChange={(e) => setDose(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}

            <SectionTitle>When and notes</SectionTitle>
            <div className="space-y-2">
              <Label htmlFor="log-date" className="font-semibold text-[var(--neu-text)]">
                Date
              </Label>
              <Input
                id="log-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="log-notes" className="font-semibold text-[var(--neu-text)]">
                Notes
              </Label>
              <textarea
                id="log-notes"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="neu-inset w-full text-base"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="log-photo" className="font-semibold text-[var(--neu-text)]">
                Photo
              </Label>
              <input
                id="log-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFile}
                className="text-sm text-[var(--neu-text-muted)]"
              />
              {file && (
                <p className="text-xs text-[var(--neu-text-muted)]">{file.name}</p>
              )}
            </div>

            {error && <p className="text-sm text-[var(--neu-bad)]">{error}</p>}

            <DialogFooter>
              <FormActions
                isNew
                onBack={() => setOpen(false)}
                onDelete={() => {
                  reset();
                  setOpen(false);
                }}
              />
              <Button type="submit" disabled={saving}>
                {saving ? 'Adding…' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
