import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fishCatalog, FishSpecies } from "../lib/catalog";
import { evaluate, overlap, toCompatSpecies, type CompatSpecies, type Level, type Verdict } from "../lib/compatibility";
import { formatTemp } from "../lib/units";
import { useUnits } from "../hooks/useUnits";
import { loadScale, DEFAULT_PX_PER_MM, saveScale } from "../lib/screenCal";
import SizeCompare, { SizeEntry } from "../components/SizeCompare";
import { checkerVerdict } from "../lib/compatChecker";
import { FluidContainer, PageHeader } from "../components/ui/page";

const toCompat = (sp: FishSpecies | undefined): CompatSpecies => (sp ? toCompatSpecies(sp) : { name: "?" });

const VERDICT_STYLE: Record<Level, { label: string; cls: string }> = {
  ok: { label: "Good match", cls: "text-[var(--neu-ok)]" },
  warn: { label: "Possible with care", cls: "text-[var(--neu-warn)]" },
  bad: { label: "Not recommended", cls: "text-[var(--neu-bad)]" },
  unknown: { label: "Not enough data", cls: "text-[var(--neu-text)]" },
};

const SpeciesPicker: React.FC<{
  list: FishSpecies[];
  value: string;
  onPick: (name: string) => void;
  label: string;
  placeholder?: string;
}> = ({ list, value, onPick, label, placeholder }) => {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => setQuery(value), [value]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 12).map((s) => s.name);
    const starts: string[] = [];
    const rest: string[] = [];
    for (const s of list) {
      const n = s.name.toLowerCase();
      if (n.startsWith(q)) starts.push(s.name);
      else if (n.includes(q)) rest.push(s.name);
    }
    return [...starts, ...rest].slice(0, 12);
  }, [list, query]);

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const n = items[cursor];
      if (n) {
        onPick(n);
        setOpen(false);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const pick = (n: string) => {
    setQuery(n);
    onPick(n);
    setOpen(false);
  };

  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      <input
        type="text"
        value={query}
        placeholder={placeholder}
        className="neu-inset w-full"
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setCursor(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
      />
      {open && items.length > 0 && (
        <ul
          ref={listRef}
          className="neu-pressed p-1 mt-1 max-h-60 overflow-auto text-sm"
          onBlur={() => setOpen(false)}
        >
          {items.map((n, i) => (
            <li
              key={n}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(n)}
              className={`cursor-pointer px-2 py-1 ${i === cursor ? "neu-pressed [--neu-radius:8px]" : "hover:text-[var(--neu-accent-ink)]"}`}
            >
              {n}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const RangeBar: React.FC<{ kind: string; a: FishSpecies | undefined; b: FishSpecies | undefined }> = ({
  kind,
  a,
  b,
}) => {
  const { temp } = useUnits(); // hook called unconditionally; `temp` is a "C"/"F" string
  const isTemp = kind === "temperature";
  const aR = isTemp ? [a?.tempMinC, a?.tempMaxC] : [a?.phMin, a?.phMax];
  const bR = isTemp ? [b?.tempMinC, b?.tempMaxC] : [b?.phMin, b?.phMax];
  const aLo = aR?.[0] ?? 0;
  const aHi = aR?.[1] ?? aR?.[0] ?? 0;
  const bLo = bR?.[0] ?? 0;
  const bHi = bR?.[1] ?? bR?.[0] ?? 0;
  const lo = Math.min(isTemp ? 5 : 3, aLo, bLo);
  const hi = Math.max(isTemp ? 40 : 10, aHi, bHi);
  const span = Math.max(1, hi - lo);
  const pct = (v: number) => `${Math.max(0, Math.min(100, ((v - lo) / span) * 100))}%`;
  const ov = overlap(aLo, aHi, bLo, bHi);
  const overlapRange =
    ov && ov > 0
      ? { lo: Math.max(aLo, bLo), hi: Math.min(aHi, bHi) }
      : null;
  const label = (v: number) => (isTemp ? formatTemp(v, temp) : v.toFixed(1));
  return (
    <div className="mb-2">
      <div className="flex justify-between text-xs text-[var(--neu-text-muted)] mb-1">
        <span className="uppercase tracking-wide">{isTemp ? "Temperature" : "pH"}</span>
        <span>{overlapRange ? `${label(overlapRange.lo)}–${label(overlapRange.hi)}` : "No overlap"}</span>
      </div>
      <div className="relative h-3 overflow-hidden neu-pressed [--neu-radius:6px]">
        <div className="absolute top-0 left-0 bottom-0 bg-[var(--neu-accent)]/60" style={{ left: pct(aLo), right: `calc(100% - ${pct(aHi)})` }} />
        <div className="absolute top-0 left-0 bottom-0 bg-[var(--neu-warn)]/60" style={{ left: pct(bLo), right: `calc(100% - ${pct(bHi)})` }} />
        {overlapRange && (
          <div
            className="absolute top-0 bottom-0 bg-[var(--neu-ok)]/75"
            style={{ left: pct(overlapRange.lo), right: `calc(100% - ${pct(overlapRange.hi)})` }}
          />
        )}
      </div>
      <div className="flex gap-3 text-[11px] text-[var(--neu-text-muted)] mt-1">
        <span className="text-[var(--neu-accent-ink)]">● {a?.name ?? "—"}: {label(aLo)}–{label(aHi)}</span>
        <span className="text-[var(--neu-warn)]">● {b?.name ?? "—"}: {label(bLo)}–{label(bHi)}</span>
      </div>
    </div>
  );
};

const CompatChecker: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const [list, setList] = useState<FishSpecies[]>([]);
  const [nameA, setNameA] = useState("");
  const [nameB, setNameB] = useState("");
  const [pxPerMm, setPxPerMm] = useState(DEFAULT_PX_PER_MM);
  const [boot, setBoot] = useState(true);
  const bootRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fishCatalog(), loadScale()])
      .then(([data, scale]) => {
        if (cancelled) return;
        setList(data);
        setPxPerMm(scale.pxPerMm);
        bootRef.current = true;
        const na = params.get("a");
        const nb = params.get("b");
        if (na) {
          const hit = data.find((s) => s.name.toLowerCase() === na.toLowerCase());
          if (hit) setNameA(hit.name);
        }
        if (nb) {
          const hit = data.find((s) => s.name.toLowerCase() === nb.toLowerCase());
          if (hit) setNameB(hit.name);
        }
        setBoot(false);
      })
      .catch((error) => {
        console.error("Failed to load compatibility list:", error);
        setBoot(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const next = new URLSearchParams();
    if (nameA) next.set("a", nameA);
    if (nameB) next.set("b", nameB);
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nameA, nameB]);

  const spA = list.find((s) => s.name === nameA);
  const spB = list.find((s) => s.name === nameB);

  const verdict: Verdict | null = useMemo(
    () => (spA && spB ? evaluate(toCompat(spA), toCompat(spB)) : null),
    [spA, spB],
  );

  const checker = useMemo(
    () => (spA && spB ? checkerVerdict(spA as any, spB as any) : null),
    [spA, spB],
  );

  const sizeA: SizeEntry | undefined = spA ? { name: spA.name, maxSizeCm: spA.maxSizeCm || 0, body: spA.body } : undefined;
  const sizeB: SizeEntry | undefined = spB ? { name: spB.name, maxSizeCm: spB.maxSizeCm || 0, body: spB.body } : undefined;

  const onCalibrate = (v: number) => {
    setPxPerMm(v);
    void saveScale(v);
  };

  return (
    <FluidContainer>
      <PageHeader
        title="Compatibility"
        info="Pick two species and the engine checks temperament, fin-nipping, size, temperature and pH."
      />

      {boot ? (
        <p className="text-[var(--neu-text-muted)]">Loading species…</p>
      ) : (
        <>
          <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_auto]">
            <SpeciesPicker
              label="Species A"
              list={list}
              value={nameA}
              onPick={setNameA}
              placeholder="Search species A…"
            />
            <SpeciesPicker
              label="Species B"
              list={list}
              value={nameB}
              onPick={setNameB}
              placeholder="Search species B…"
            />
            <button
              type="button"
              onClick={() => {
                setNameA("");
                setNameB("");
              }}
              className="neu-btn h-9 text-sm"
            >
              Clear
            </button>
          </div>

          {!spA || !spB ? (
            <p className="text-[var(--neu-text-muted)]">Choose two species to check their compatibility.</p>
          ) : (
            <div className="grid items-start gap-3 xl:grid-cols-2">
              <div className="space-y-3">
              <VerdictPanel verdict={verdict} a={nameA} b={nameB} />

              {checker && checker.notes.length > 0 && (
                <div className="neu-raised p-4">
                  <h3 className="font-medium mb-2">Keep in mind</h3>
                  <ul className="pl-1 text-sm space-y-1">
                    {checker.notes.map((n, i) => (
                      <li key={i} className={n.sev === 2 ? "text-[var(--neu-bad)]" : n.sev === 1 ? "text-[var(--neu-warn)]" : "text-[var(--neu-text)]"}>
                        <span className="font-medium">{n.title}</span>
                        {n.detail ? <span className="opacity-80"> — {n.detail}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              </div>

              <div className="space-y-3">
              <div className="neu-raised p-4">
                <h3 className="font-medium mb-3">Water parameter overlap</h3>
                <RangeBar kind="temperature" a={spA} b={spB} />
                <RangeBar kind="ph" a={spA} b={spB} />
              </div>

              <div>
                <h3 className="font-medium mb-2">Life size</h3>
                {sizeA && sizeB && <SizeCompare a={sizeA} b={sizeB} pxPerMm={pxPerMm} onCalibrate={onCalibrate} />}
              </div>
              </div>
            </div>
          )}
        </>
      )}
    </FluidContainer>
  );
};

const VerdictPanel: React.FC<{ verdict: Verdict | null; a: string; b: string }> = ({ verdict, a, b }) => {
  if (!verdict) return null;
  const style = VERDICT_STYLE[verdict.level];
  return (
    <div className={`neu-raised p-4 ${style.cls}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg font-bold">{style.label}</span>
        <span className="text-sm opacity-80">
          {a} vs {b}
        </span>
        {verdict.unsure && (
          <span className="ml-auto neu-chip text-[var(--neu-text-muted)]">Some data unsure</span>
        )}
      </div>
      {verdict.reason && <p className="mt-2 text-sm">{verdict.reason}</p>}
      {verdict.fix && <p className="mt-1 text-sm font-medium">⚠ {verdict.fix}</p>}
    </div>
  );
};

export { CompatChecker };
export default CompatChecker;
