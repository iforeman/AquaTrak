import { useEffect, useState, type ClipboardEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { sexingRepo } from "../../lib/repos/sexing";
import { specimenExtrasRepo, type SpecimenPhoto } from "../../lib/repos/specimenExtras";
import { documentUrl } from "../../lib/documents";
import { showMessage } from "../../lib/confirm";

const PICTURE = /^image\/(jpeg|png|webp)$/;
const PICTURE_NAME = /\.(jpe?g|png|webp)$/i;

function Photo({ p }: { p: SpecimenPhoto }) {
  const [src, setSrc] = useState("");
  useEffect(() => { let on = true; documentUrl(p.photo_path).then((u) => on && setSrc(u)); return () => { on = false; }; }, [p.photo_path]);
  return src ? <img src={src} alt={p.caption ?? ""} className="h-24 w-24 rounded object-cover" /> : null;
}

export interface SexingFeatures { male_traits: string; female_traits: string; notes: string }

export default function SexingCard({ slug, speciesName, features, onFeatures, onPhotoAdded }: {
  slug: string | null;
  speciesName: string;
  features?: SexingFeatures;
  onFeatures?: (f: SexingFeatures) => void;
  onPhotoAdded?: (path: string) => void;
}) {
  const qc = useQueryClient();
  const key = ["sexing", slug];
  const { data } = useQuery({
    queryKey: key, enabled: !!slug,
    queryFn: async () => ({ info: await sexingRepo.get(slug!), photos: await sexingRepo.photos(slug!) }),
  });
  const [male, setMale] = useState<string | null>(null);
  const [female, setFemale] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [dragging, setDragging] = useState<"male" | "female" | null>(null);

  if (!slug) {
    return (
      <section className="neu-raised p-4 text-sm text-[var(--neu-text-muted)]" aria-label="Sexing">
        Pick {speciesName || "the species"} from the Aquadex to keep sexing photos and features.
      </section>
    );
  }
  const add = async (sex: "male" | "female", files: Iterable<File> | null | undefined) => {
    const pics = [...(files ?? [])].filter((f) => PICTURE.test(f.type) || PICTURE_NAME.test(f.name));
    if (!pics.length) {
      if (files && [...files].length) await showMessage("Only JPEG, PNG or WebP pictures can be added.");
      return;
    }
    try {
      for (const f of pics) {
        const path = await specimenExtrasRepo.addPhoto(slug, f, null, sex);
        onPhotoAdded?.(path);
      }
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The photo could not be saved.");
    }
  };
  const pasted = (e: ClipboardEvent<HTMLElement>): File[] => {
    const fromItems = [...e.clipboardData.items].filter((i) => i.kind === "file").map((i) => i.getAsFile()).filter((f): f is File => !!f);
    return fromItems.length ? fromItems : [...e.clipboardData.files];
  };
  const pasteButton = async (sex: "male" | "female") => {
    try {
      const files: File[] = [];
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => PICTURE.test(t));
        if (type) files.push(new File([await item.getType(type)], `pasted.${type.split("/")[1]}`, { type }));
      }
      if (!files.length) {
        await showMessage("The clipboard has no picture. Copy an image (in Preview, Photos or a browser) first, or drag the file in.");
        return;
      }
      await add(sex, files);
    } catch {
      await showMessage("AquaTrak could not read the clipboard. Click in the dashed box and press ⌘V, or drag the file in.");
    }
  };
  const controlled = !!onFeatures;
  const current: SexingFeatures = {
    male_traits: features?.male_traits ?? male ?? data?.info?.male_traits ?? "",
    female_traits: features?.female_traits ?? female ?? data?.info?.female_traits ?? "",
    notes: features?.notes ?? notes ?? data?.info?.notes ?? "",
  };
  const change = (k: keyof SexingFeatures, v: string) => {
    if (controlled) onFeatures!({ ...current, [k]: v });
    else ({ male_traits: setMale, female_traits: setFemale, notes: setNotes })[k](v);
  };
  const save = async () => {
    try {
      await sexingRepo.save(slug, {
        male_traits: male ?? data?.info?.male_traits ?? null,
        female_traits: female ?? data?.info?.female_traits ?? null,
        notes: notes ?? data?.info?.notes ?? null,
      });
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "The features could not be saved.");
    }
  };
  const area = "neu-inset w-full p-2 text-sm";
  const side = (sex: "male" | "female", title: string) => (
    <section aria-label={title} className="neu-inset grid content-start gap-2 p-3">
      <h4 className="text-sm font-medium">{title}</h4>
      <div className="flex flex-wrap gap-2">{data?.photos[sex].map((p) => <Photo key={p.id} p={p} />)}</div>
      <div
        role="group"
        aria-label={`${title} photo drop zone`}
        tabIndex={0}
        data-drag={dragging === sex ? "true" : undefined}
        className="grid justify-items-start gap-2 rounded-[12px] border-2 border-dashed border-[var(--neu-border)] p-3 text-xs text-[var(--neu-text-muted)] outline-none focus-visible:border-[var(--neu-accent)] data-[drag=true]:border-[var(--neu-accent)]"
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setDragging(sex); }}
        onDragLeave={() => setDragging(null)}
        onDrop={(e) => { e.preventDefault(); setDragging(null); void add(sex, e.dataTransfer.files); }}
        onPaste={(e) => { const f = pasted(e); if (f.length) { e.preventDefault(); void add(sex, f); } }}
      >
        <div className="flex flex-wrap gap-2">
          <label htmlFor={`sx-${sex}-photo`} className="neu-btn cursor-pointer text-sm">Add {sex} photo</label>
          <Button type="button" variant="outline" size="sm" onClick={() => void pasteButton(sex)}>Paste {sex} photo</Button>
        </div>
        <input id={`sx-${sex}-photo`} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { void add(sex, e.target.files); e.target.value = ""; }} />
        <span>or drop a picture here, or click here and press ⌘V</span>
      </div>
      <Label htmlFor={`sx-${sex}`}>{title} features</Label>
      <textarea id={`sx-${sex}`} className={area} rows={3} value={current[`${sex}_traits`]} onChange={(e) => change(`${sex}_traits`, e.target.value)} />
    </section>
  );
  return (
    <section className="neu-raised grid gap-3 p-4" aria-label="Sexing">
      <h3 className="font-medium">Sexing {speciesName}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {side("male", "Male")}
        {side("female", "Female")}
      </div>
      <Label htmlFor="sx-notes">Notes</Label>
      <textarea id="sx-notes" className={area} rows={2} value={current.notes} onChange={(e) => change("notes", e.target.value)} />
      {!controlled && <div><Button type="button" variant="outline" onClick={save}>Save features</Button></div>}
    </section>
  );
}
