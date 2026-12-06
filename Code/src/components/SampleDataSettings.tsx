import { useContext, useEffect, useState } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { Button } from "./ui/button";
import { InfoTip } from "./ui/infoTip";
import { clearSampleData, loadSampleData, sampleTankCount } from "../lib/sampleData";
import { askConfirm } from "../lib/confirm";

export const SAMPLE_TIP =
  "Eight example aquariums so you can try every part of AquaTrak without typing anything in: a planted high-tech " +
  "display, an Amazon biotope, a nano, a community tank, an angelfish breeder, a shrimp breeder, a livebearer " +
  "grow-out and a quarantine tank.\n\nEach has six months of water tests, care tasks and a logbook, its fish, " +
  "plants and equipment (every equipment type, plus spares in the Storeroom and Pantry), budget entries, " +
  "fertiliser plans and a scape.\n\nLoad sample data replaces only the sample aquariums, dated from today. " +
  "Clear sample data removes them. Your own aquariums, species and settings are never touched.";

export function SampleDataSettings() {
  const qc = useContext(QueryClientContext); // absent in the Settings layout tests
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    sampleTankCount().then(setCount).catch(() => setCount(null));
  }, []);

  const act = async (kind: "load" | "clear") => {
    const ask = kind === "load"
      ? "Load the 8 sample aquariums? Any sample aquariums already here are replaced; your own data stays."
      : "Remove the sample aquariums and everything that belongs to them? Your own data stays.";
    if (!(await askConfirm(ask, { confirmLabel: kind === "load" ? "Load sample data" : "Clear sample data", danger: kind === "clear" }))) return;
    setMsg(null);
    try {
      const progress = (d: number, t: number) => setBusy(`${kind === "load" ? "Loading" : "Clearing"}… ${Math.round((d / t) * 100)}%`);
      if (kind === "load") await loadSampleData(progress);
      else await clearSampleData(progress);
      const n = await sampleTankCount();
      setCount(n);
      setMsg(kind === "load" ? `Loaded ${n} sample aquariums.` : "Sample data cleared.");
      await qc?.invalidateQueries();
    } catch (e) {
      setMsg(`Stopped: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="neu-raised p-6">
      <h2 className="text-xl font-semibold mb-1 inline-flex items-center">
        Sample data
        <InfoTip label="About Sample data:" text={SAMPLE_TIP} />
      </h2>
      <p className="mb-4 text-sm text-[var(--neu-text-muted)]">
        {count == null ? "" : count ? `${count} sample aquariums are loaded.` : "No sample aquariums are loaded."}
      </p>
      <div className="flex flex-col gap-2">
        <Button onClick={() => void act("load")} disabled={!!busy} className="w-full">Load sample data</Button>
        <Button onClick={() => void act("clear")} disabled={!!busy || count === 0} variant="outline" className="w-full">
          Clear sample data
        </Button>
      </div>
      {(busy || msg) && <p role="status" className="mt-3 text-sm text-[var(--neu-text-muted)]">{busy ?? msg}</p>}
    </div>
  );
}
