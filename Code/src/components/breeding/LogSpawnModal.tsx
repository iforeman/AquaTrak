import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { useBreedingMutation } from "../../hooks/useBreeding";
import { readingsRepo } from "../../lib/repos/readings";
import { breedingRepo } from "../../lib/repos/breeding";
import { INTERVENTIONS, SPAWN_TRIGGERS, label, type Intervention, type SpawnTrigger } from "../../lib/breeding";
import type { BreedingPreset } from "../../lib/breedingPresets";
import { showMessage } from "../../lib/confirm";

const today = () => new Date().toISOString().slice(0, 10);
const str = (v: number | null | undefined) => (v == null ? "" : String(v));
const numOrNull = (v: string): number | null => (v.trim() === "" || Number.isNaN(Number(v)) ? null : Number(v));

type Props = { projectId: string; tankId: string; open: boolean; onOpenChange: (o: boolean) => void; preset?: BreedingPreset };

export default function LogSpawnModal({ projectId, tankId, open, onOpenChange, preset }: Props) {
  const { data: readings } = useQuery({ queryKey: ["readings", tankId], queryFn: () => readingsRepo.listByTank(tankId), enabled: open && !!tankId });
  const [date, setDate] = useState(today());
  const [triggers, setTriggers] = useState<SpawnTrigger[]>(preset?.triggers ?? []);
  const [w, setW] = useState({ temp: "", ph: "", gh: "", kh: "", tds: "" });
  const [snap, setSnap] = useState<{ ammonia: number | null; nitrite: number | null; nitrate: number | null }>({ ammonia: null, nitrite: null, nitrate: null });
  const [substrate, setSubstrate] = useState("");
  const [count, setCount] = useState("");
  const [viability, setViability] = useState("");
  const [intervention, setIntervention] = useState<Intervention>(preset?.defaultIntervention ?? INTERVENTIONS[0]);
  const [antifungal, setAntifungal] = useState(preset?.defaultAntifungal ?? "");
  const [recDays, setRecDays] = useState(""); // 36-breed-01
  const [recNotes, setRecNotes] = useState("");

  useEffect(() => {
    if (!readings || readings.length === 0) return;
    const latest = readings.reduce((a, b) => (b.date_iso > a.date_iso ? b : a));
    setW({ temp: str(latest.temperature), ph: str(latest.ph), gh: str(latest.gh), kh: str(latest.kh), tds: str(latest.tds) });
    setSnap({ ammonia: latest.ammonia ?? null, nitrite: latest.nitrite ?? null, nitrate: latest.nitrate ?? null });
  }, [readings]);

  const m = useBreedingMutation((i: Parameters<typeof breedingRepo.logSpawningEvent>[0]) => breedingRepo.logSpawningEvent(i));
  const toggle = (t: SpawnTrigger) => setTriggers((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]));
  const set = (k: keyof typeof w) => (e: React.ChangeEvent<HTMLInputElement>) => setW((c) => ({ ...c, [k]: e.target.value }));

  const save = async () => {
    const notes = [viability.trim() && `Egg viability: ${viability.trim()}`, antifungal.trim() && `Antifungal: ${antifungal.trim()}`]
      .filter(Boolean).join("\n");
    try {
      await m.mutateAsync({
        project_id: projectId,
        spawn_date: date,
        triggers: SPAWN_TRIGGERS.filter((t) => triggers.includes(t)),
        water_params: { temp_c: numOrNull(w.temp), ph: numOrNull(w.ph), gh: numOrNull(w.gh), kh: numOrNull(w.kh), tds: numOrNull(w.tds), ...snap },
        spawning_substrate: substrate.trim() || null,
        estimated_egg_or_fry_count: numOrNull(count),
        intervention_taken: intervention,
        notes: notes || null,
        parent_recovery_days: numOrNull(recDays),
        parent_recovery_notes: recNotes.trim() || null,
      });
      onOpenChange(false);
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The spawn could not be saved.");
    }
  };

  const nums: [keyof typeof w, string][] = [["temp", "Temp (°C)"], ["ph", "pH"], ["gh", "GH"], ["kh", "KH"], ["tds", "TDS"]];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Log spawn</DialogTitle></DialogHeader>
        <div className="grid gap-1">
          <Label htmlFor="ls-date">Spawn date</Label>
          <Input id="ls-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="grid grid-cols-5 gap-2">
          {nums.map(([k, text]) => (
            <div key={k} className="grid gap-1">
              <Label htmlFor={`ls-${k}`}>{text}</Label>
              <Input id={`ls-${k}`} type="number" step="any" value={w[k]} onChange={set(k)} />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Triggers">
          {SPAWN_TRIGGERS.map((t) => (
            <button key={t} type="button" aria-pressed={triggers.includes(t)} onClick={() => toggle(t)}
              className={`${triggers.includes(t) ? "neu-pressed" : "neu-chip"} px-2 py-1 text-xs text-[var(--neu-text)]`}>
              {label(t)}
            </button>
          ))}
        </div>
        <div className="grid gap-1">
          <Label htmlFor="ls-substrate">Spawning substrate</Label>
          <Input id="ls-substrate" value={substrate} onChange={(e) => setSubstrate(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="ls-count">Estimated egg or fry count</Label>
          <Input id="ls-count" type="number" value={count} onChange={(e) => setCount(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="ls-viability">Egg viability notes</Label>
          <Input id="ls-viability" value={viability} onChange={(e) => setViability(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="ls-intervention">Intervention</Label>
          <select id="ls-intervention" className="neu-inset" value={intervention} onChange={(e) => setIntervention(e.target.value as Intervention)}>
            {INTERVENTIONS.map((i) => <option key={i} value={i}>{label(i)}</option>)}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="ls-antifungal">Antifungal treatment</Label>
          <Input id="ls-antifungal" value={antifungal} onChange={(e) => setAntifungal(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="ls-recdays">Parent recovery (days)</Label>
          <Input id="ls-recdays" type="number" min={0} value={recDays} onChange={(e) => setRecDays(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="ls-recnotes">Parent recovery notes</Label>
          <Input id="ls-recnotes" value={recNotes} onChange={(e) => setRecNotes(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Back</Button>
          <Button type="button" onClick={save} disabled={m.isPending}>Save</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
