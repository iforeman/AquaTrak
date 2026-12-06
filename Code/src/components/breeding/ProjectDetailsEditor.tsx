import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Undo2 } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { breedingRepo } from "../../lib/repos/breeding";
import { sexingRepo } from "../../lib/repos/sexing";
import { specimenExtrasRepo } from "../../lib/repos/specimenExtras";
import { askConfirm, showMessage } from "../../lib/confirm";
import type { BreedingProject } from "../../lib/breeding";
import SexingCard, { type SexingFeatures } from "./SexingCard";

type Draft = { title: string; species_name: string; scientific_name: string } & SexingFeatures;
type Step = { kind: "draft"; prev: Draft | null; field: keyof Draft } | { kind: "photo"; path: string };

export default function ProjectDetailsEditor({ project }: { project: BreedingProject }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const slug = project.species_slug;
  const { data } = useQuery({
    queryKey: ["sexing", slug], enabled: !!slug,
    queryFn: async () => ({ info: await sexingRepo.get(slug!), photos: await sexingRepo.photos(slug!) }),
  });
  const saved: Draft = {
    title: project.title, species_name: project.species_name, scientific_name: project.scientific_name ?? "",
    male_traits: data?.info?.male_traits ?? "", female_traits: data?.info?.female_traits ?? "", notes: data?.info?.notes ?? "",
  };
  const [draft, setDraft] = useState<Draft | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(false);
  const cur = draft ?? saved;
  const dirty = draft !== null && (Object.keys(saved) as (keyof Draft)[]).some((k) => draft[k] !== saved[k]);

  const edit = (patch: Partial<Draft>) => {
    const field = Object.keys(patch)[0] as keyof Draft;
    const last = steps[steps.length - 1];
    if (!(last?.kind === "draft" && last.field === field)) setSteps((s) => [...s, { kind: "draft", prev: draft, field }]);
    setDraft({ ...cur, ...patch });
  };

  const undo = async () => {
    const last = steps[steps.length - 1];
    if (!last) return;
    setSteps((s) => s.slice(0, -1));
    if (last.kind === "draft") { setDraft(last.prev); return; }
    try {
      const photo = slug ? [...(await sexingRepo.photos(slug)).male, ...(await sexingRepo.photos(slug)).female].find((p) => p.photo_path === last.path) : undefined;
      if (photo) await specimenExtrasRepo.removePhoto(photo.id);
      await qc.invalidateQueries({ queryKey: ["sexing", slug] });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The photo could not be removed.");
    }
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      if (draft.title !== saved.title || draft.species_name !== saved.species_name || draft.scientific_name !== saved.scientific_name) {
        await breedingRepo.updateDetails(project.id, { title: draft.title, species_name: draft.species_name, scientific_name: draft.scientific_name });
      }
      if (slug && (draft.male_traits !== saved.male_traits || draft.female_traits !== saved.female_traits || draft.notes !== saved.notes)) {
        await sexingRepo.save(slug, { male_traits: draft.male_traits || null, female_traits: draft.female_traits || null, notes: draft.notes || null });
      }
      await Promise.all([qc.invalidateQueries({ queryKey: ["breeding-projects"] }), qc.invalidateQueries({ queryKey: ["sexing", slug] })]);
      setDraft(null);
      setSteps([]);
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The changes could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const back = async () => {
    if (dirty && !(await askConfirm("Leave without saving your changes?"))) return;
    nav("/breeding");
  };

  return (
    <div className="grid content-start gap-4">
      <section aria-label="Project details" className="neu-raised grid gap-3 p-4">
        <div role="toolbar" aria-label="Project edits" className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void back()}><ArrowLeft size={16} aria-hidden /> Back</Button>
          <Button type="button" variant="outline" size="sm" disabled={!steps.length || busy} onClick={() => void undo()}><Undo2 size={16} aria-hidden /> Undo</Button>
          <Button type="button" size="sm" disabled={!dirty || busy} onClick={() => void save()}><Save size={16} aria-hidden /> Save</Button>
          {dirty && <span className="text-xs text-[var(--neu-warn)]">Unsaved changes</span>}
        </div>
        <div className="grid gap-1">
          <Label htmlFor="pd-title">Title</Label>
          <Input id="pd-title" value={cur.title} onChange={(e) => edit({ title: e.target.value })} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <Label htmlFor="pd-common">Common name</Label>
            <Input id="pd-common" value={cur.species_name} onChange={(e) => edit({ species_name: e.target.value })} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="pd-scientific">Scientific name</Label>
            <Input id="pd-scientific" className="italic" value={cur.scientific_name} onChange={(e) => edit({ scientific_name: e.target.value })} />
          </div>
        </div>
      </section>
      <SexingCard
        slug={slug}
        speciesName={cur.species_name}
        features={{ male_traits: cur.male_traits, female_traits: cur.female_traits, notes: cur.notes }}
        onFeatures={(f) => {
          const field = (Object.keys(f) as (keyof SexingFeatures)[]).find((k) => f[k] !== cur[k]) ?? "notes";
          edit({ [field]: f[field] });
        }}
        onPhotoAdded={(path) => setSteps((s) => [...s, { kind: "photo", path }])}
      />
    </div>
  );
}
