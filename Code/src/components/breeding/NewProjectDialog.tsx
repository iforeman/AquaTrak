import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { useTanks } from "../../hooks/useTanks";
import { useBreedingMutation } from "../../hooks/useBreeding";
import { breedingRepo, type ProjectInput } from "../../lib/repos/breeding";
import { BREEDING_PRESETS, presetById, type Span } from "../../lib/breedingPresets";
import { BREEDING_TYPES, FRY_STAGES, label, type BreedingType } from "../../lib/breeding";
import { showMessage } from "../../lib/confirm";
import SpeciesPicker, { type SpeciesPick } from "./SpeciesPicker";

const span = (s?: Span) => (s ? `${s.min}–${s.max} ${s.unit}${s.note ? ` (${s.note})` : ""}` : null);
const today = () => new Date().toISOString().slice(0, 10);

export default function NewProjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: tanks } = useTanks();
  const create = useBreedingMutation((i: ProjectInput) => breedingRepo.createProject(i), { tanks: true });
  const [presetId, setPresetId] = useState("");
  const [title, setTitle] = useState("");
  const [species, setSpecies] = useState<SpeciesPick | null>(null);
  const [common, setCommon] = useState("");
  const [scientific, setScientific] = useState("");
  const pickSpecies = (v: SpeciesPick) => { setSpecies(v); setCommon(v.name); setScientific(v.scientificName ?? ""); };
  const [type, setType] = useState<BreedingType>("Egg_Scatterer");
  const [tankId, setTankId] = useState("");
  const [growId, setGrowId] = useState("");
  const [start, setStart] = useState(today());
  const [goals, setGoals] = useState("");
  const preset = presetById(presetId);

  const pickPreset = (id: string) => {
    setPresetId(id);
    const p = presetById(id);
    if (p) setType(p.breedingType);
  };
  const save = async () => {
    const commonName = common.trim() || species?.name || "";
    if (!title.trim() || !commonName || !tankId) {
      await showMessage("Give the project a title and the species' common name, and choose the breeding tank.");
      return;
    }
    try {
      await create.mutateAsync({
        title: title.trim(), species_name: commonName, scientific_name: scientific.trim() || null,
        species_slug: species?.slug ?? null, preset_template_id: presetId || null, breeding_type: type,
        start_date: start, primary_tank_id: tankId, growout_tank_id: growId || null,
        parents: [], target_goals: goals.trim() || null,
      });
      onClose();
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The project could not be saved.");
    }
  };

  const field = "grid gap-1";
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>New project from preset</DialogTitle></DialogHeader>
        <div className={field}>
          <Label htmlFor="bp-preset">Preset</Label>
          <select id="bp-preset" className="neu-inset" value={presetId} onChange={(e) => pickPreset(e.target.value)}>
            <option value="">Blank (no preset)</option>
            {BREEDING_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        <div className={field}><Label htmlFor="bp-title">Title</Label><Input id="bp-title" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className={field}><Label>Species (search the Aquadex)</Label><SpeciesPicker value={species} onChange={pickSpecies} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={field}><Label htmlFor="bp-common">Common name</Label><Input id="bp-common" value={common} onChange={(e) => setCommon(e.target.value)} /></div>
          <div className={field}><Label htmlFor="bp-scientific">Scientific name</Label><Input id="bp-scientific" className="italic" value={scientific} onChange={(e) => setScientific(e.target.value)} /></div>
        </div>
        <div className={field}>
          <Label htmlFor="bp-type">Breeding type</Label>
          <select id="bp-type" className="neu-inset" value={type} onChange={(e) => setType(e.target.value as BreedingType)}>
            {BREEDING_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}
          </select>
        </div>
        <div className={field}>
          <Label htmlFor="bp-tank">Breeding tank</Label>
          <select id="bp-tank" className="neu-inset" value={tankId} onChange={(e) => setTankId(e.target.value)}>
            <option value="">Choose a tank</option>
            {(tanks ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div className={field}>
          <Label htmlFor="bp-grow">Grow-out tank (optional)</Label>
          <select id="bp-grow" className="neu-inset" value={growId} onChange={(e) => setGrowId(e.target.value)}>
            <option value="">None</option>
            {(tanks ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div className={field}><Label htmlFor="bp-start">Start date</Label><Input id="bp-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div>
        <div className={field}><Label htmlFor="bp-goals">Target goals</Label><Input id="bp-goals" value={goals} onChange={(e) => setGoals(e.target.value)} /></div>
        {preset && (
          <div className="neu-inset grid gap-1 p-3 text-xs text-[var(--neu-text-muted)]" aria-label="Preset preview">
            <p><strong className="text-[var(--neu-text)]">Triggers:</strong> {preset.triggers.map(label).join(", ")}</p>
            <p>
              <strong className="text-[var(--neu-text)]">Timeline:</strong>{" "}
              {[span(preset.hatch) && `hatch ${span(preset.hatch)}`, span(preset.freeSwimming) && `free swimming ${span(preset.freeSwimming)}`,
                span(preset.gestation) && `gestation ${span(preset.gestation)}`].filter(Boolean).join("; ") || "—"}
            </p>
            <p>
              <strong className="text-[var(--neu-text)]">Feeding stages:</strong>{" "}
              {preset.feedingStages.map((s) => `${label(FRY_STAGES.find((x) => x === s.stage) ?? s.stage)}: ${s.foods.join(", ")}`).join(" · ")}
            </p>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Back</Button>
          <Button type="button" onClick={save} disabled={create.isPending}>Create</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
