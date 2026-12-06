import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { InfoTip } from "../ui/infoTip";
import { useIndexView } from "./SpecimenIndex";
import { EXPORT_TIP, IMPORT_TIP, MAPPING_TIP } from "../../lib/aquadex/aquadexTips";
import { FIELDS, KINDS, autoMap, applyMapping, picturesFor, type Kind, type Mapping } from "../../lib/aquadex/transfer";
import { exportPackage, exportFileName, readImport, planImport, runImport, type ImportSource, type ImportResult } from "../../lib/aquadex/transferIO";

const sel = "neu-inset p-1 text-sm";

function download(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ExportDialog({ open, onOpenChange }: { open: boolean; onOpenChange(o: boolean): void }) {
  const { rows, list } = useIndexView();
  const [scope, setScope] = useState<"all" | "shown" | "chosen">("all");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [pictures, setPictures] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const matches = useMemo(() => rows.filter((r) => !q || r.commonName.toLowerCase().includes(q.toLowerCase()) || r.scientificName.toLowerCase().includes(q.toLowerCase())).slice(0, 300), [rows, q]);
  const count = scope === "all" ? rows.length : scope === "shown" ? list.length : chosen.size;

  const go = async () => {
    setMsg(null);
    try {
      const slugs = scope === "all" ? null : new Set(scope === "shown" ? list.map((r) => r.slug) : chosen);
      const r = await exportPackage(slugs, pictures, (d, t, what) => setBusy(`${d} of ${t}: ${what}`));
      download(r.bytes, exportFileName());
      setMsg(`Saved ${exportFileName()}: ${r.species} species, ${r.pictures} pictures${r.missed ? ` (${r.missed} pictures could not be read)` : ""}.`);
    } catch (e) {
      setMsg(`Stopped: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-3xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Export</DialogTitle>
          <DialogDescription>One .zip file: aquadex.json (every value), species.csv (for a spreadsheet), the pictures, and a README that explains the format.</DialogDescription>
        </DialogHeader>
        <fieldset className="space-y-2 text-sm">
          <legend className="mb-1 font-semibold">Which species</legend>
          <label className="flex items-center gap-2"><input type="radio" checked={scope === "all"} onChange={() => setScope("all")} /> The whole Aquadex ({rows.length})</label>
          <label className="flex items-center gap-2"><input type="radio" checked={scope === "shown"} onChange={() => setScope("shown")} /> The species in the list now, with your search and filters ({list.length})</label>
          <label className="flex items-center gap-2"><input type="radio" checked={scope === "chosen"} onChange={() => setScope("chosen")} /> Species I tick ({chosen.size})</label>
        </fieldset>
        {scope === "chosen" && (
          <div className="space-y-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" aria-label="Search species to tick" className="neu-inset w-full p-1 text-sm" />
            <ul className="neu-inset max-h-56 overflow-y-auto p-2 text-sm">
              {matches.map((r) => (
                <li key={r.slug}>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={chosen.has(r.slug)}
                      onChange={(e) => setChosen((p) => { const n = new Set(p); if (e.target.checked) n.add(r.slug); else n.delete(r.slug); return n; })}
                    />
                    {r.commonName} <span className="italic text-[var(--neu-text-muted)]">{r.scientificName}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={pictures} onChange={(e) => setPictures(e.target.checked)} />
          Include the pictures (the whole Aquadex with pictures is about 110 MB)
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="neu-btn-primary text-sm" disabled={!!busy || count === 0} onClick={() => void go()}>
            {busy ? "Exporting…" : `Export ${count} species`}
          </button>
          <button type="button" className="neu-btn text-sm" onClick={() => onOpenChange(false)}>Close</button>
        </div>
        {(busy || msg) && <p role="status" className="text-sm text-[var(--neu-text-muted)]">{busy ?? msg}</p>}
      </DialogContent>
    </Dialog>
  );
}

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange(o: boolean): void }) {
  const qc = useQueryClient();
  const { rows: index } = useIndexView();
  const [src, setSrc] = useState<ImportSource | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [defaultKind, setDefaultKind] = useState<Kind>("fish");
  const [tempUnit, setTempUnit] = useState<"C" | "F">("C");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const mapped = useMemo(() => (src ? applyMapping(src.rows, mapping, { defaultKind, tempUnit }) : null), [src, mapping, defaultKind, tempUnit]);
  const plan = useMemo(() => (mapped ? planImport(mapped.records, index) : []), [mapped, index]);
  const files = useMemo(() => (src ? [...src.pictures.keys()] : []), [src]);
  const withPics = useMemo(() => (mapped ? mapped.records.filter((r) => picturesFor(r, files).some((f) => !src?.builtin.has(f))).length : 0), [mapped, files, src]);

  const pick = async (list: FileList | null) => {
    if (!list?.length) return;
    setError(null);
    setResult(null);
    try {
      const s = await readImport([...list]);
      setSrc(s);
      setMapping(autoMap(s.headers));
    } catch (e) {
      setSrc(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const go = async () => {
    if (!src) return;
    try {
      const r = await runImport(plan, src, (d, t, what) => setBusy(`${d} of ${t}: ${what}`));
      setResult(r);
      await qc.invalidateQueries({ queryKey: ["aquadex-index"] });
      await qc.invalidateQueries({ queryKey: ["aquadex-spotlight"] });
      await qc.invalidateQueries({ queryKey: ["specimen-photos"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const adds = plan.filter((p) => p.action === "add").length;
  const close = (o: boolean) => { if (!o) { setSrc(null); setResult(null); setError(null); } onOpenChange(o); };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-5xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import</DialogTitle>
          <DialogDescription>
            An Aquadex .zip from Export, its aquadex.json, or a .csv from a spreadsheet. Pick the picture files with a .csv
            (or zip them together). Species already in the Aquadex are updated, new ones are added.
          </DialogDescription>
        </DialogHeader>

        <label className="neu-btn inline-block cursor-pointer text-sm">
          {src ? "Pick another file" : "Pick a file"}
          <input type="file" multiple accept=".zip,.json,.csv,.tsv,.txt,image/jpeg,image/png,image/webp" className="sr-only"
            onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
        </label>
        {error && <p role="alert" className="text-sm text-[var(--neu-bad)]">{error}</p>}

        {src && mapped && !result && (
          <>
            <p className="text-sm">
              <strong>{src.name}</strong>: {src.rows.length} rows, {src.pictures.size} pictures
              {src.kind === "package" ? " (an AquaTrak Aquadex package)" : src.kind === "my_species" ? " (an older My species file)" : ""}.
            </p>
            <section aria-label="Match the columns" className="space-y-2">
              <h3 className="inline-flex items-center text-sm font-semibold">
                Match the columns
                <InfoTip label="About matching the columns:" text={MAPPING_TIP} />
              </h3>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">Kind when blank
                  <select value={defaultKind} onChange={(e) => setDefaultKind(e.target.value as Kind)} className={sel}>
                    {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-2">Temperatures in the file
                  <select value={tempUnit} onChange={(e) => setTempUnit(e.target.value as "C" | "F")} className={sel}>
                    <option value="C">°C</option>
                    <option value="F">°F</option>
                  </select>
                </label>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-[var(--neu-text-muted)]">
                    <tr><th className="p-1">Aquadex field</th><th className="p-1">From column</th><th className="p-1">First row</th><th className="p-1">What it holds</th></tr>
                  </thead>
                  <tbody>
                    {FIELDS.map((f) => {
                      const col = mapping[f.key] ?? "";
                      return (
                        <tr key={f.key} className="border-t border-[var(--neu-shadow)]">
                          <td className="p-1 font-medium">{f.label}{f.required ? " *" : ""}</td>
                          <td className="p-1">
                            <select aria-label={`Column for ${f.label}`} value={col} onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value || null }))} className={`${sel} w-full max-w-56`}>
                              <option value="">(not imported)</option>
                              {src.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                            </select>
                          </td>
                          <td className="max-w-48 truncate p-1 text-[var(--neu-text-muted)]">{col ? src.rows[0]?.[col] : ""}</td>
                          <td className="p-1 text-xs text-[var(--neu-text-muted)]">{f.help}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-label="Preview" className="space-y-1 text-sm">
              <h3 className="font-semibold">Preview</h3>
              <p>{adds} new species, {plan.length - adds} updates, {withPics} with pictures.</p>
              {mapped.problems.length > 0 && (
                <ul className="max-h-32 overflow-y-auto text-xs text-[var(--neu-warn,var(--neu-text-muted))]">
                  {mapped.problems.slice(0, 50).map((p, i) => <li key={i}>Row {p.row}: {p.message}</li>)}
                </ul>
              )}
              <ul className="text-xs">
                {plan.slice(0, 8).map((p, i) => (
                  <li key={i}>{p.action === "add" ? "Add" : "Update"}: {p.rec.name} ({p.rec.kind}){picturesFor(p.rec as never, files).length ? `, ${picturesFor(p.rec as never, files).length} pictures` : ""}</li>
                ))}
              </ul>
            </section>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="neu-btn-primary text-sm" disabled={!!busy || !plan.length || !mapping.name} onClick={() => void go()}>
                {busy ? "Importing…" : `Import ${plan.length} species`}
              </button>
              <button type="button" className="neu-btn text-sm" onClick={() => close(false)}>Cancel</button>
              {busy && <span role="status" className="text-sm text-[var(--neu-text-muted)]">{busy}</span>}
            </div>
          </>
        )}

        {result && (
          <div role="status" className="space-y-1 text-sm">
            <p>Added {result.added} species, updated {result.updated}, added {result.pictures} pictures.</p>
            {result.failed.length > 0 && <ul className="text-xs text-[var(--neu-bad)]">{result.failed.map((f) => <li key={f}>{f}</li>)}</ul>}
            <button type="button" className="neu-btn text-sm" onClick={() => close(false)}>Done</button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function AquadexTransfer() {
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="inline-flex items-center">
        <button type="button" onClick={() => setExporting(true)} className="neu-btn text-sm">Export</button>
        <InfoTip label="About Export:" text={EXPORT_TIP} />
      </span>
      <span className="inline-flex items-center">
        <button type="button" onClick={() => setImporting(true)} className="neu-btn text-sm">Import</button>
        <InfoTip label="About Import:" text={IMPORT_TIP} />
      </span>
      {exporting && <ExportDialog open onOpenChange={setExporting} />}
      {importing && <ImportDialog open onOpenChange={setImporting} />}
    </div>
  );
}

export default AquadexTransfer;
