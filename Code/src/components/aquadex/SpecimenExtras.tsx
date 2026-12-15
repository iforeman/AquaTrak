import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { specimenExtrasRepo } from "../../lib/repos/specimenExtras";
import { usePortraitPlan, photosKey } from "./SpecimenPortrait";
import type { Specimen } from "../../lib/aquadex/specimen";
import {
  diffEdits, draftOf, applyEdits, EDIT_TEXT, EDIT_NUM, EDIT_RANGE, TEMPERAMENTS, EASES, RANGE_LABEL, FIELD_LABEL,
  type EditDraft, type SpecimenEdits,
} from "../../lib/aquadex/specimenEdits";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { FormActions } from "../ui/formActions";
import { askConfirm, showMessage } from "../../lib/confirm";
import { CANT_READ, NO_PICTURE, PICTURE, pastedFiles, readClipboardPictures } from "../../lib/clipboardImage";

export { photosKey };
export const editsKey = (slug: string) => ["aquadex-spotlight", "edits", slug] as const;

export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

export function SpecimenGallery({ specimen }: { specimen: Pick<Specimen, "slug" | "name" | "category" | "photo"> }) {
  const { slug, name } = specimen;
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { more: photos, from } = usePortraitPlan(specimen);
  const refresh = () => void qc.invalidateQueries({ queryKey: photosKey(slug) });

  const add = async (file: File) => {
    setBusy(true);
    setMsg(null);
    try {
      const wasEmpty = from === "none";
      await specimenExtrasRepo.addPhoto(slug, file);
      setMsg(wasEmpty ? "Saved as a high-resolution WebP and used as the portrait." : "Saved as a high-resolution WebP.");
      refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const paste = async () => {
    try {
      const [f] = await readClipboardPictures();
      if (f) await add(f);
      else setMsg(NO_PICTURE);
    } catch {
      setMsg(CANT_READ);
    }
  };

  return (
    <section
      aria-label={`More pictures of ${name}`}
      tabIndex={-1}
      className="w-full space-y-2 outline-none"
      onPaste={(e) => {
        const f = pastedFiles(e.clipboardData).find((x) => PICTURE.test(x.type));
        if (f && !busy) {
          e.preventDefault();
          void add(f);
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold uppercase text-[var(--neu-text)]">More pictures</h3>
        <label className={`neu-btn cursor-pointer text-sm ${busy ? "opacity-60" : ""}`}>
          {busy ? "Saving…" : "Add a picture"}
          <input
            type="file"
            accept={PHOTO_ACCEPT}
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void add(f);
            }}
          />
        </label>
        <button type="button" className="neu-btn text-sm" disabled={busy} onClick={() => void paste()}>
          Paste a picture
        </button>
        {msg && <span role="status" className="text-xs text-[var(--neu-text-muted)]">{msg}</span>}
      </div>
      {photos.length ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
          {photos.map((p) => (
            <li key={p.id} className="neu-raised space-y-1 p-2">
              <a href={p.src} target="_blank" rel="noreferrer">
                <img src={p.src} alt={p.caption ?? `${name} photo`} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" />
              </a>
              <button
                type="button"
                className="neu-btn text-xs text-[var(--neu-bad)]"
                onClick={async () => {
                  if (!(await askConfirm("Remove this picture?", { confirmLabel: "Remove", danger: true }))) return;
                  try {
                    await specimenExtrasRepo.removePhoto(p.id);
                    refresh();
                  } catch (e) {
                    await showMessage(`Could not remove the picture: ${e instanceof Error ? e.message : String(e)}`);
                  }
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-[var(--neu-text-muted)]">
          {from === "none" ? "No picture yet: the first one you add fills the portrait. " : from === "added" ? "Your first picture is the portrait. " : "No extra pictures yet. "}
          JPEG, PNG or WebP, or paste one with ⌘V; each is saved as a WebP up to 2560 px.
        </p>
      )}
    </section>
  );
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block min-w-0 text-xs text-[var(--neu-text)] ${wide ? "col-span-full" : ""}`}>
      <span className="mb-0.5 block">{label}</span>
      {children}
    </label>
  );
}

export function SpecimenEditForm({
  base,
  edits,
  onSave,
  onReset,
  onCancel,
}: {
  base: Specimen;
  edits: SpecimenEdits;
  onSave(edits: SpecimenEdits): Promise<void> | void;
  onReset(): Promise<void> | void;
  onCancel(): void;
}) {
  const [d, setD] = useState<EditDraft>(() => draftOf(applyEdits(base, edits), edits.notes ?? ""));
  const [errors, setErrors] = useState<string[]>([]);
  const set = (k: keyof EditDraft, v: string) => setD((p) => ({ ...p, [k]: v }));
  const input = (k: keyof EditDraft, type: "text" | "number" = "text") => (
    <input
      type={type}
      step={type === "number" ? "any" : undefined}
      value={d[k]}
      onChange={(e) => set(k, e.target.value)}
      className="neu-inset w-full p-1 text-sm"
    />
  );
  const plant = base.category === "plant";
  const text = EDIT_TEXT.filter((k) => (plant ? !["diet"].includes(k) : !["placement", "lighting", "growthRate"].includes(k)));
  const nums = EDIT_NUM.filter((k) => !plant || k === "maxSizeCm");
  const ranges = EDIT_RANGE.filter((k) => !plant || k === "ph" || k === "tempC");

  const save = async () => {
    const r = diffEdits(base, d);
    setErrors(r.errors);
    if (!r.errors.length) await onSave(r.edits);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {text.map((k) => (
          <Field key={k} label={FIELD_LABEL[k]} wide={k === "appearance" || k === "habitat"}>{input(k)}</Field>
        ))}
        {nums.map((k) => (
          <Field key={k} label={FIELD_LABEL[k]}>{input(k, "number")}</Field>
        ))}
        {!plant && (
          <>
            <Field label="Temperament">
              <select value={d.temperamentLabel} onChange={(e) => set("temperamentLabel", e.target.value)} className="neu-inset w-full p-1 text-sm">
                <option value=""></option>
                {TEMPERAMENTS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
          </>
        )}
        <Field label="Care level">
          <select value={d.easeLabel} onChange={(e) => set("easeLabel", e.target.value)} className="neu-inset w-full p-1 text-sm">
            <option value=""></option>
            {EASES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        {ranges.map((k) => (
          <div key={k} className="col-span-2 grid grid-cols-2 gap-2">
            <Field label={`${RANGE_LABEL[k]} min`}>{input(`${k}Min`, "number")}</Field>
            <Field label={`${RANGE_LABEL[k]} max`}>{input(`${k}Max`, "number")}</Field>
          </div>
        ))}
        <Field label="My notes" wide>
          <textarea value={d.notes} onChange={(e) => set("notes", e.target.value)} rows={3} className="neu-inset w-full p-1 text-sm" />
        </Field>
      </div>
      {errors.length > 0 && (
        <ul role="alert" className="text-sm text-[var(--neu-bad)]">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void save()} className="neu-btn-primary text-sm">Save</button>
        <button type="button" onClick={() => void onReset()} className="neu-btn text-sm">Reset to original</button>
        <FormActions isNew onBack={onCancel} onDelete={onCancel} />
      </div>
    </div>
  );
}

export function SpecimenEditButton({ slug, base }: { slug: string; base: Specimen }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const { data: edits = {} } = useQuery({ queryKey: editsKey(slug), queryFn: () => specimenExtrasRepo.getEdits(slug) });
  const done = () => {
    void qc.invalidateQueries({ queryKey: editsKey(slug) });
    setOpen(false);
  };
  const changed = Object.keys(edits).length > 0;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => setOpen(true)} className="neu-btn text-sm">Edit</button>
      {changed && <span className="text-xs text-[var(--neu-text-muted)]">Shows your edits</span>}
      {open && (
      <Dialog open onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-5xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit {base.name}</DialogTitle>
            <DialogDescription>
              Your values replace the ones on this page. Reset to original puts them back.
            </DialogDescription>
          </DialogHeader>
          <SpecimenEditForm
            base={base}
            edits={edits}
            onSave={async (e) => {
              try { await specimenExtrasRepo.saveEdits(slug, e); done(); }
              catch (err) { await showMessage(`Could not save: ${err instanceof Error ? err.message : String(err)}`); }
            }}
            onReset={async () => {
              try { await specimenExtrasRepo.clearEdits(slug); done(); }
              catch (err) { await showMessage(`Could not reset: ${err instanceof Error ? err.message : String(err)}`); }
            }}
            onCancel={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
      )}
    </div>
  );
}
