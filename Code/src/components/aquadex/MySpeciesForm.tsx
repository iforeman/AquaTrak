import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useUnits } from "../../hooks/useUnits";
import { FormActions } from "../ui/formActions";
import { askConfirm, showMessage } from "../../lib/confirm";
import { CANT_READ, NO_PICTURE, PICTURE, pastedFiles, readClipboardPictures } from "../../lib/clipboardImage";
import { tempFromDisplay, tempToDisplay, type TempUnit } from "../../lib/units";
import {
  mySpeciesRepo,
  type MySpecies,
  type MySpeciesInput,
} from "../../lib/repos/mySpecies";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";

export type Kind = "fish" | "invert" | "plant";

const TEXT = [
  "name", "scientific_name", "other_names", "family", "origin", "notes",
  "swim_zone", "temperament", "care_level", "diet", "lifespan_years",
  "placement", "light", "growth",
] as const;
const NUM = [
  "max_size_cm", "ph_min", "ph_max", "gh_min", "gh_max", "kh_min", "kh_max", "tds_min", "tds_max",
  "min_tank_l", "group_min",
] as const;
type DraftKey = (typeof TEXT)[number] | (typeof NUM)[number] | "temp_min" | "temp_max";

export type Draft = Record<DraftKey, string> & { kind: Kind; co2: boolean; photo: string | null };

const s = (v: unknown) => (v == null ? "" : String(v));

export function draftFrom(row: Partial<MySpecies> | undefined, unit: TempUnit): Draft {
  const d = { kind: (row?.kind as Kind) ?? "fish", co2: !!row?.co2_required, photo: row?.photo_data ?? null } as Draft;
  for (const k of [...TEXT, ...NUM]) d[k] = s(row?.[k]);
  const t = (c: number | null | undefined) => (c == null ? "" : String(Math.round(tempToDisplay(c, unit) * 10) / 10));
  d.temp_min = t(row?.temp_min_c);
  d.temp_max = t(row?.temp_max_c);
  return d;
}

export function draftToInput(d: Draft, unit: TempUnit, id?: number): MySpeciesInput {
  const num = (v: string) => (v.trim() === "" || Number.isNaN(Number(v)) ? null : Number(v));
  const txt = (v: string) => v.trim() || null;
  const plant = d.kind === "plant";
  const out: MySpeciesInput = { id, kind: d.kind, name: d.name.trim(), notes: d.notes.trim() };
  for (const k of TEXT) if (k !== "name" && k !== "notes") out[k] = txt(d[k]);
  for (const k of NUM) out[k] = num(d[k]);
  const tmin = num(d.temp_min), tmax = num(d.temp_max);
  out.temp_min_c = tmin == null ? null : tempFromDisplay(tmin, unit);
  out.temp_max_c = tmax == null ? null : tempFromDisplay(tmax, unit);
  out.photo_data = d.photo;
  if (plant) {
    out.co2_required = d.co2 ? 1 : 0;
    for (const k of ["swim_zone", "temperament", "diet", "lifespan_years",
      "gh_min", "gh_max", "kh_min", "kh_max", "min_tank_l", "group_min"] as const) out[k] = null; // plants keep care level and max height
  } else {
    out.co2_required = null;
    out.placement = out.light = out.growth = null;
  }
  if (d.kind !== "invert") out.tds_min = out.tds_max = null;
  return out;
}

function shrinkPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 600 / img.width);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block min-w-0 text-xs text-[var(--neu-text)] ${wide ? "col-span-full" : ""}`}>
      <span className="mb-0.5 block">{label}</span>
      {children}
    </label>
  );
}

export interface MySpeciesFormProps {
  initial?: MySpecies;
  onSaved(): void;
  onCancel(): void;
  onDeleted?(): void;
}

export function MySpeciesForm({ initial, onSaved, onCancel, onDeleted }: MySpeciesFormProps) {
  const { temp } = useUnits();
  const [d, setD] = useState<Draft>(() => draftFrom(initial, temp));
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Draft>) => setD((p) => ({ ...p, ...patch }));
  const takePhoto = (f: File) => void shrinkPhoto(f).then((photo) => set({ photo })).then(() => setError(null)).catch(() => setError("Couldn't read that image."));
  const plant = d.kind === "plant";

  const input = (k: DraftKey, type: "text" | "number" = "text") => (
    <input
      type={type}
      step={type === "number" ? "any" : undefined}
      value={d[k]}
      onChange={(e) => set({ [k]: e.target.value } as Partial<Draft>)}
      className="neu-inset w-full p-1 text-sm"
    />
  );
  const select = (k: DraftKey, options: string[]) => (
    <select value={d[k]} onChange={(e) => set({ [k]: e.target.value } as Partial<Draft>)} className="neu-inset w-full p-1 text-sm">
      <option value=""></option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );

  const save = async () => {
    if (!d.name.trim()) return setError("Give it a name.");
    try {
      await mySpeciesRepo.save(draftToInput(d, temp, initial?.id));
      setError(null);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div
      className="neu-raised space-y-3 p-4"
      onPaste={(e) => {
        const f = pastedFiles(e.clipboardData).find((x) => PICTURE.test(x.type));
        if (f) {
          e.preventDefault();
          takePhoto(f);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4 lg:grid-cols-4">
        <Field label="Kind">
          <select value={d.kind} onChange={(e) => set({ kind: e.target.value as Kind })} className="neu-inset w-full p-1 text-sm">
            <option value="fish">Fish</option>
            <option value="invert">Invertebrate</option>
            <option value="plant">Plant</option>
          </select>
        </Field>
        <Field label="Name">{input("name")}</Field>
        <Field label="Scientific name">{input("scientific_name")}</Field>
        <Field label="Other names">{input("other_names")}</Field>
        <Field label="Family">{input("family")}</Field>
        <Field label="Origin">{input("origin")}</Field>
        <Field label="pH min">{input("ph_min", "number")}</Field>
        <Field label="pH max">{input("ph_max", "number")}</Field>
        <Field label={`Temperature min (°${temp})`}>{input("temp_min", "number")}</Field>
        <Field label={`Temperature max (°${temp})`}>{input("temp_max", "number")}</Field>
        {plant ? (
          <>
            <Field label="Placement">{select("placement", ["Foreground", "Mid-ground", "Background", "Floating"])}</Field>
            <Field label="Light">{select("light", ["Low", "Medium", "High"])}</Field>
            <Field label="Growth">{select("growth", ["Slow", "Medium", "Fast"])}</Field>
            <Field label="CO₂">
              <select value={d.co2 ? "yes" : "no"} onChange={(e) => set({ co2: e.target.value === "yes" })} className="neu-inset w-full p-1 text-sm">
                <option value="no">Not needed</option>
                <option value="yes">Needed</option>
              </select>
            </Field>
            <Field label="Care level">{select("care_level", ["Easy", "Moderate", "Difficult"])}</Field>
            <Field label="Max height (cm)">{input("max_size_cm", "number")}</Field>
          </>
        ) : (
          <>
            <Field label="Max size (cm)">{input("max_size_cm", "number")}</Field>
            <Field label="GH min">{input("gh_min", "number")}</Field>
            <Field label="GH max">{input("gh_max", "number")}</Field>
            <Field label="KH min">{input("kh_min", "number")}</Field>
            <Field label="KH max">{input("kh_max", "number")}</Field>
            {d.kind === "invert" && (
              <>
                <Field label="TDS min">{input("tds_min", "number")}</Field>
                <Field label="TDS max">{input("tds_max", "number")}</Field>
              </>
            )}
            <Field label="Swim zone">{select("swim_zone", ["top", "mid", "bottom"])}</Field>
            <Field label="Temperament">{select("temperament", ["Peaceful", "Semi-Aggressive", "Aggressive"])}</Field>
            <Field label="Care level">{select("care_level", ["Easy", "Moderate", "Difficult"])}</Field>
            <Field label="Diet">{input("diet")}</Field>
            <Field label="Minimum tank (litres)">{input("min_tank_l", "number")}</Field>
            <Field label="Group of at least">{input("group_min", "number")}</Field>
            <Field label="Lifespan (years)">{input("lifespan_years")}</Field>
          </>
        )}
        <Field label="Notes" wide>
          <textarea value={d.notes} onChange={(e) => set({ notes: e.target.value })} rows={3} className="neu-inset w-full p-1 text-sm" />
        </Field>
        <Field label="Photo" wide>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) takePhoto(f);
            }}
            className="text-sm"
          />
        </Field>
        <div className="col-span-full">
          <button
            type="button"
            className="neu-btn text-xs"
            onClick={async () => {
              try {
                const [f] = await readClipboardPictures();
                if (f) takePhoto(f);
                else setError(NO_PICTURE);
              } catch {
                setError(CANT_READ);
              }
            }}
          >
            Paste a photo
          </button>
        </div>
        {d.photo && (
          <div className="col-span-full flex items-end gap-2">
            <img src={d.photo} alt="" className="max-h-32 rounded-lg" />
            <button type="button" onClick={() => set({ photo: null })} className="neu-btn text-xs">Remove</button>
          </div>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-[var(--neu-bad)]">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => void save()} className="neu-btn-primary text-sm">Save</button>
        <FormActions
          isNew={!initial}
          onBack={onCancel}
          onDelete={async () => {
            if (!initial) return onCancel();
            try {
              await mySpeciesRepo.remove(initial.id);
              (onDeleted ?? onSaved)();
            } catch (e) {
              await showMessage(`Could not delete: ${e instanceof Error ? e.message : String(e)}`);
            }
          }}
        />
      </div>
    </div>
  );
}

export function useRefreshAquadex() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["aquadex-index"] });
    void qc.invalidateQueries({ queryKey: ["aquadex-spotlight"] });
  };
}

export function MySpeciesDialog({ open, onOpenChange, initial, onDeleted }: { open: boolean; onOpenChange(o: boolean): void; initial?: MySpecies; onDeleted?(): void }) {
  const refresh = useRefreshAquadex();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-5xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? `Edit ${initial.name}` : "Add to Aquadex"}</DialogTitle>
          <DialogDescription>A new species for the Aquadex. It is listed, searched and used in your aquariums like every other one.</DialogDescription>
        </DialogHeader>
        {open && (
          <MySpeciesForm
            initial={initial}
            onSaved={() => { refresh(); onOpenChange(false); }}
            onCancel={() => onOpenChange(false)}
            onDeleted={() => { refresh(); onOpenChange(false); onDeleted?.(); }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export function MySpeciesActions({ name }: { name: string }) {
  const [editing, setEditing] = useState(false);
  const refresh = useRefreshAquadex();
  const navigate = useNavigate();
  const { data: row } = useQuery({
    queryKey: ["aquadex-spotlight", "mine-row", name],
    queryFn: async () => (await mySpeciesRepo.list()).find((r) => r.name === name) ?? null,
  });
  if (!row) return null;
  const remove = async () => {
    if (!(await askConfirm(`Delete ${row.name}? Aquariums that keep it will show it as unknown.`, { confirmLabel: "Delete", danger: true }))) return;
    try {
      await mySpeciesRepo.remove(row.id);
      refresh();
      navigate("/aquadex");
    } catch (e) {
      await showMessage(`Could not delete: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  return (
    <div className="flex gap-2">
      <button type="button" onClick={() => setEditing(true)} className="neu-btn text-sm">Edit</button>
      <button type="button" onClick={() => void remove()} className="neu-btn text-sm text-[var(--neu-bad)]">Delete</button>
      <MySpeciesDialog open={editing} onOpenChange={setEditing} initial={row} onDeleted={() => navigate("/aquadex")} />
    </div>
  );
}
