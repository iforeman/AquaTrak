import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { useBreedingMutation } from "../../hooks/useBreeding";
import { breedingRepo } from "../../lib/repos/breeding";
import {
  CULL_ACTIONS, FRY_STAGES, PAYMENT_TYPES, SEPARATION_METHODS, WEANING_STATUSES, label,
  type CullAction, type DietItem, type PaymentType, type FryStage, type ProjectDetail, type SeparationMethod, type WeaningStatus,
} from "../../lib/breeding";
import { showMessage } from "../../lib/confirm";

const today = () => new Date().toISOString().slice(0, 10);
const field = "grid gap-1";
const num = (v: string): number => (v.trim() === "" || Number.isNaN(Number(v)) ? 0 : Number(v));

type Props = { open: boolean; onClose: () => void; detail: ProjectDetail };

function Shell({ title, open, onClose, onSave, busy, children }: {
  title: string; open: boolean; onClose: () => void; onSave: () => void; busy: boolean; children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        {children}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Back</Button>
          <Button type="button" onClick={onSave} disabled={busy}>Save</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function useSaver<I>(run: (i: I) => Promise<unknown>, onClose: () => void) {
  const m = useBreedingMutation(run);
  const save = async (input: I) => {
    try {
      await m.mutateAsync(input);
      onClose();
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "That could not be saved.");
    }
  };
  return { save, busy: m.isPending };
}

function Select({ id, text, value, onChange, children }: { id: string; text: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <div className={field}>
      <Label htmlFor={id}>{text}</Label>
      <select id={id} className="neu-inset" value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
    </div>
  );
}

const ClutchSelect = ({ id, detail, value, onChange }: { id: string; detail: ProjectDetail; value: string; onChange: (v: string) => void }) => (
  <Select id={id} text="Batch" value={value} onChange={onChange}>
    <option value="">Choose a batch</option>
    {detail.clutches.map((c) => <option key={c.id} value={c.id}>{c.batch_code}</option>)}
  </Select>
);

export function ConditioningDialog({ open, onClose, detail }: Props) {
  const [start, setStart] = useState(today());
  const [method, setMethod] = useState<SeparationMethod>("None");
  const [diet, setDiet] = useState<DietItem[]>([{ food_type: "", food_name: "", frequency_per_day: 1 }]);
  const [notes, setNotes] = useState("");
  const { save, busy } = useSaver(breedingRepo.logConditioning, onClose);
  const set = (i: number, p: Partial<DietItem>) => setDiet(diet.map((d, j) => (j === i ? { ...d, ...p } : d)));
  return (
    <Shell title="Log conditioning" open={open} onClose={onClose} busy={busy} onSave={() =>
      save({
        project_id: detail.project.id, start_date: start, separation_method: method,
        diet_regimen: diet.filter((d) => d.food_name.trim()), conditioning_notes: notes.trim() || null,
      })}>
      <div className={field}><Label htmlFor="cd-start">Start date</Label><Input id="cd-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div>
      <Select id="cd-sep" text="Separation" value={method} onChange={(v) => setMethod(v as SeparationMethod)}>
        {SEPARATION_METHODS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </Select>
      <div className="grid gap-2" role="group" aria-label="Diet items">
        {diet.map((d, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_5rem_auto] gap-2">
            <Input aria-label="Food type" placeholder="Type" value={d.food_type} onChange={(e) => set(i, { food_type: e.target.value })} />
            <Input aria-label="Food name" placeholder="Name" value={d.food_name} onChange={(e) => set(i, { food_name: e.target.value })} />
            <Input aria-label="Per day" type="number" min={0} value={d.frequency_per_day} onChange={(e) => set(i, { frequency_per_day: num(e.target.value) })} />
            <Button type="button" variant="outline" onClick={() => setDiet(diet.filter((_, j) => j !== i))}>Remove</Button>
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => setDiet([...diet, { food_type: "", food_name: "", frequency_per_day: 1 }])}>Add diet item</Button>
      </div>
      <div className={field}><Label htmlFor="cd-notes">Notes</Label><Input id="cd-notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
    </Shell>
  );
}

export function ClutchDialog({ open, onClose, detail }: Props) {
  const [spawnId, setSpawnId] = useState(detail.spawns[0]?.id ?? "");
  const [code, setCode] = useState("");
  const [hatch, setHatch] = useState("");
  const [free, setFree] = useState("");
  const [count, setCount] = useState("");
  const { save, busy } = useSaver(breedingRepo.createClutch, onClose);
  return (
    <Shell title="New clutch from a spawn" open={open} onClose={onClose} busy={busy} onSave={async () => {
      if (!spawnId || !code.trim()) { await showMessage("Choose a spawn and give the batch a code."); return; }
      save({
        spawning_event_id: spawnId, batch_code: code.trim(), initial_count: count ? num(count) : null,
        current_estimated_count: num(count), hatch_date: hatch || null, free_swimming_date: free || null,
      });
    }}>
      <Select id="cl-spawn" text="Spawn" value={spawnId} onChange={setSpawnId}>
        <option value="">Choose a spawn</option>
        {detail.spawns.map((s) => <option key={s.id} value={s.id}>{s.spawn_date.slice(0, 10)}</option>)}
      </Select>
      <div className={field}><Label htmlFor="cl-code">Batch code</Label><Input id="cl-code" value={code} onChange={(e) => setCode(e.target.value)} /></div>
      <div className={field}><Label htmlFor="cl-hatch">Hatch date</Label><Input id="cl-hatch" type="date" value={hatch} onChange={(e) => setHatch(e.target.value)} /></div>
      <div className={field}><Label htmlFor="cl-free">Free-swimming date</Label><Input id="cl-free" type="date" value={free} onChange={(e) => setFree(e.target.value)} /></div>
      <div className={field}><Label htmlFor="cl-count">Count</Label><Input id="cl-count" type="number" min={0} value={count} onChange={(e) => setCount(e.target.value)} /></div>
    </Shell>
  );
}

export function MetricsDialog({ open, onClose, detail }: Props) {
  const [id, setId] = useState(detail.clutches[0]?.id ?? "");
  const cur = detail.clutches.find((c) => c.id === id);
  const [count, setCount] = useState("");
  const [hatch, setHatch] = useState("");
  const [free, setFree] = useState("");
  const [lost, setLost] = useState("");
  const [cause, setCause] = useState("");
  const [mDate, setMDate] = useState(today());
  const { save, busy } = useSaver((a: { id: string; patch: Parameters<typeof breedingRepo.updateClutchMetrics>[1] }) => breedingRepo.updateClutchMetrics(a.id, a.patch), onClose);
  return (
    <Shell title="Clutch metrics" open={open} onClose={onClose} busy={busy} onSave={async () => {
      if (!id) { await showMessage("Choose a batch."); return; }
      const patch: Parameters<typeof breedingRepo.updateClutchMetrics>[1] = {};
      if (count) patch.current_estimated_count = num(count);
      if (hatch) patch.hatch_date = hatch;
      if (free) patch.free_swimming_date = free;
      if (num(lost) > 0) patch.mortality = { date: mDate, count_lost: num(lost), suspected_cause: cause.trim() || "Unknown" };
      save({ id, patch });
    }}>
      <ClutchSelect id="mt-batch" detail={detail} value={id} onChange={setId} />
      {cur && <p className="text-xs text-[var(--neu-text-muted)]">Now {cur.current_estimated_count} alive.</p>}
      <div className={field}><Label htmlFor="mt-count">Count</Label><Input id="mt-count" type="number" min={0} value={count} onChange={(e) => setCount(e.target.value)} /></div>
      <div className={field}><Label htmlFor="mt-hatch">Hatch date</Label><Input id="mt-hatch" type="date" value={hatch} onChange={(e) => setHatch(e.target.value)} /></div>
      <div className={field}><Label htmlFor="mt-free">Free-swimming date</Label><Input id="mt-free" type="date" value={free} onChange={(e) => setFree(e.target.value)} /></div>
      <div className={field}><Label htmlFor="mt-date">Mortality date</Label><Input id="mt-date" type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} /></div>
      <div className={field}><Label htmlFor="mt-lost">Lost</Label><Input id="mt-lost" type="number" min={0} value={lost} onChange={(e) => setLost(e.target.value)} /></div>
      <div className={field}><Label htmlFor="mt-cause">Suspected cause</Label><Input id="mt-cause" value={cause} onChange={(e) => setCause(e.target.value)} /></div>
    </Shell>
  );
}

export function FeedingDialog({ open, onClose, detail }: Props) {
  const [id, setId] = useState(detail.clutches[0]?.id ?? "");
  const [stage, setStage] = useState<FryStage>("Yolk_Sac_Absorption");
  const [start, setStart] = useState(today());
  const [foods, setFoods] = useState("");
  const [perDay, setPerDay] = useState("");
  const [weaning, setWeaning] = useState<WeaningStatus>("Not_Started");
  const { save, busy } = useSaver(breedingRepo.logFryFeedingStage, onClose);
  return (
    <Shell title="Log a feeding stage" open={open} onClose={onClose} busy={busy} onSave={async () => {
      if (!id) { await showMessage("Choose a batch."); return; }
      save({
        batch_id: id, stage, start_date: start, primary_foods: foods.split(",").map((f) => f.trim()).filter(Boolean),
        feedings_per_day: perDay ? num(perDay) : null, weaning_success_status: weaning,
      });
    }}>
      <ClutchSelect id="fd-batch" detail={detail} value={id} onChange={setId} />
      <Select id="fd-stage" text="Stage" value={stage} onChange={(v) => setStage(v as FryStage)}>
        {FRY_STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </Select>
      <div className={field}><Label htmlFor="fd-start">Start date</Label><Input id="fd-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div>
      <div className={field}><Label htmlFor="fd-foods">Foods (comma separated)</Label><Input id="fd-foods" value={foods} onChange={(e) => setFoods(e.target.value)} /></div>
      <div className={field}><Label htmlFor="fd-per">Feedings per day</Label><Input id="fd-per" type="number" min={0} value={perDay} onChange={(e) => setPerDay(e.target.value)} /></div>
      <Select id="fd-wean" text="Weaning status" value={weaning} onChange={(v) => setWeaning(v as WeaningStatus)}>
        {WEANING_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </Select>
    </Shell>
  );
}

export function CullingDialog({ open, onClose, detail }: Props) {
  const [id, setId] = useState(detail.clutches[0]?.id ?? "");
  const [date, setDate] = useState(today());
  const [action, setAction] = useState<CullAction>("Sold_LFS");
  const [qty, setQty] = useState("");
  const [notes, setNotes] = useState("");
  const [trait, setTrait] = useState(""); // 36-breed-01
  const [price, setPrice] = useState("");
  const [pay, setPay] = useState<PaymentType>("None");
  const { save, busy } = useSaver(breedingRepo.logCullingDistribution, onClose);
  return (
    <Shell title="Culling / distribution" open={open} onClose={onClose} busy={busy} onSave={async () => {
      if (!id || num(qty) <= 0) { await showMessage("Choose a batch and enter how many."); return; }
      save({ batch_id: id, log_date: date, action_type: action, quantity: num(qty), notes: notes.trim() || null,
        trait: trait.trim() || null, unit_price: price ? num(price) : null, payment_type: pay });
    }}>
      <ClutchSelect id="cu-batch" detail={detail} value={id} onChange={setId} />
      <div className={field}><Label htmlFor="cu-date">Date</Label><Input id="cu-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <Select id="cu-action" text="Action" value={action} onChange={(v) => setAction(v as CullAction)}>
        {CULL_ACTIONS.map((a) => <option key={a} value={a}>{label(a)}</option>)}
      </Select>
      <div className={field}><Label htmlFor="cu-qty">Quantity</Label><Input id="cu-qty" type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} /></div>
      <div className={field}><Label htmlFor="cu-trait">Trait</Label><Input id="cu-trait" value={trait} onChange={(e) => setTrait(e.target.value)} /></div>
      <div className={field}><Label htmlFor="cu-price">Unit price</Label><Input id="cu-price" type="number" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
      <Select id="cu-pay" text="Payment" value={pay} onChange={(v) => setPay(v as PaymentType)}>
        {PAYMENT_TYPES.map((a) => <option key={a} value={a}>{label(a)}</option>)}
      </Select>
      <div className={field}><Label htmlFor="cu-notes">Notes</Label><Input id="cu-notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
    </Shell>
  );
}

export function RecoveryDialog({ open, onClose, detail }: Props) {
  const [spawnId, setSpawnId] = useState(detail.spawns[0]?.id ?? "");
  const cur = detail.spawns.find((s) => s.id === spawnId);
  const [days, setDays] = useState(cur?.parent_recovery_days != null ? String(cur.parent_recovery_days) : "");
  const [notes, setNotes] = useState(cur?.parent_recovery_notes ?? "");
  const { save, busy } = useSaver(
    (a: { id: string; parent_recovery_days: number | null; parent_recovery_notes: string | null }) =>
      breedingRepo.updateSpawnRecovery(a.id, { parent_recovery_days: a.parent_recovery_days, parent_recovery_notes: a.parent_recovery_notes }), onClose);
  return (
    <Shell title="Parent recovery" open={open} onClose={onClose} busy={busy} onSave={async () => {
      if (!spawnId) { await showMessage("Choose a spawn."); return; }
      save({ id: spawnId, parent_recovery_days: days ? num(days) : null, parent_recovery_notes: notes.trim() || null });
    }}>
      <Select id="rc-spawn" text="Spawn" value={spawnId} onChange={(v) => {
        setSpawnId(v);
        const s = detail.spawns.find((x) => x.id === v);
        setDays(s?.parent_recovery_days != null ? String(s.parent_recovery_days) : "");
        setNotes(s?.parent_recovery_notes ?? "");
      }}>
        <option value="">Choose a spawn</option>
        {detail.spawns.map((s) => <option key={s.id} value={s.id}>{s.spawn_date.slice(0, 10)}</option>)}
      </Select>
      <div className={field}><Label htmlFor="rc-days">Parent recovery (days)</Label><Input id="rc-days" type="number" min={0} value={days} onChange={(e) => setDays(e.target.value)} /></div>
      <div className={field}><Label htmlFor="rc-notes">Parent recovery notes</Label><Input id="rc-notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
    </Shell>
  );
}

export function GrowthDialog({ open, onClose, detail }: Props) {
  const [id, setId] = useState(detail.clutches[0]?.id ?? "");
  const [date, setDate] = useState(today());
  const [len, setLen] = useState("");
  const [sample, setSample] = useState("");
  const [count, setCount] = useState("");
  const [notes, setNotes] = useState("");
  const { save, busy } = useSaver(breedingRepo.logGrowth, onClose);
  return (
    <Shell title="Log growth" open={open} onClose={onClose} busy={busy} onSave={async () => {
      if (!id) { await showMessage("Choose a batch."); return; }
      save({
        batch_id: id, log_date: date, avg_length_mm: len ? num(len) : null, sample_size: sample ? num(sample) : null,
        count_estimate: count ? num(count) : null, notes: notes.trim() || null,
      });
    }}>
      <ClutchSelect id="gr-batch" detail={detail} value={id} onChange={setId} />
      <div className={field}><Label htmlFor="gr-date">Date</Label><Input id="gr-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className={field}><Label htmlFor="gr-len">Average length (mm)</Label><Input id="gr-len" type="number" min={0} step="any" value={len} onChange={(e) => setLen(e.target.value)} /></div>
      <div className={field}><Label htmlFor="gr-sample">Sample size</Label><Input id="gr-sample" type="number" min={0} value={sample} onChange={(e) => setSample(e.target.value)} /></div>
      <div className={field}><Label htmlFor="gr-count">Count estimate</Label><Input id="gr-count" type="number" min={0} value={count} onChange={(e) => setCount(e.target.value)} /></div>
      <div className={field}><Label htmlFor="gr-notes">Notes</Label><Input id="gr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
    </Shell>
  );
}

export function ExpenseDialog({ open, onClose, detail }: Props) {
  const [text, setText] = useState("");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("1");
  const [date, setDate] = useState(today());
  const { save, busy } = useSaver((e: Parameters<typeof breedingRepo.addProjectExpense>[1]) => breedingRepo.addProjectExpense(detail.project.id, e), onClose);
  return (
    <Shell title="Log an expense" open={open} onClose={onClose} busy={busy} onSave={async () => {
      if (!text.trim() || num(price) <= 0) { await showMessage("Give the expense a label and a price."); return; }
      save({ label: text.trim(), unit_price: num(price), quantity: num(qty) || 1, date_iso: date });
    }}>
      <div className={field}><Label htmlFor="ex-label">Label</Label><Input id="ex-label" value={text} onChange={(e) => setText(e.target.value)} /></div>
      <div className={field}><Label htmlFor="ex-price">Price</Label><Input id="ex-price" type="number" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
      <div className={field}><Label htmlFor="ex-qty">Quantity</Label><Input id="ex-qty" type="number" min={0} step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
      <div className={field}><Label htmlFor="ex-date">Date</Label><Input id="ex-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
    </Shell>
  );
}

