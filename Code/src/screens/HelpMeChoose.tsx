import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { setupCatalog, fishCatalog } from "../lib/catalog";
import { useUIStore } from "../state/ui";
import { useUnits } from "../hooks/useUnits";
import { FluidContainer, PageHeader } from "../components/ui/page";
import { formatVolume, formatTemp, type TempUnit, type VolumeUnit } from "../lib/units";

import {
  buildFbn, rank, gaugeColor, fitWord, whyBits,
  EXPERIENCE_OPTIONS, MAINTENANCE_OPTIONS, BUDGET_OPTIONS, STYLE_OPTIONS,
  LITRE_CHIPS, TIMELINE, applySetup, type Answers, type Setup,
} from "../lib/helpMeChoose";
import { GuideButton } from '../components/guides/GuideButton';

type Step =
  | { kind: "litres" }
  | { kind: "opt"; label: string; key: "experience" | "maintenance" | "budget" | "style"; options: { value: string; label: string; sub?: string; icon?: string }[] };

const LITRES: number[] = [...LITRE_CHIPS];
const withLabels = <V extends string>(opts: { value: V; label: string | undefined }[]) =>
  opts.map((o) => ({ value: o.value as string, label: o.label ?? o.value }));
const STEPS: Step[] = [
  { kind: "litres" },
  { kind: "opt", label: "How experienced are you?", key: "experience", options: withLabels(EXPERIENCE_OPTIONS) },
  { kind: "opt", label: "How often will you be able to look after it?", key: "maintenance", options: withLabels(MAINTENANCE_OPTIONS) },
  { kind: "opt", label: "What kind of setup do you have in mind?", key: "budget", options: BUDGET_OPTIONS },
  { kind: "opt", label: "What style of look do you want in the tank?", key: "style", options: withLabels(STYLE_OPTIONS) },
];
export function volumeOption(litres: number, unit: VolumeUnit): { label: string; sub: string } {
  return { label: formatVolume(litres, unit), sub: unit === "L" ? "" : `${litres} L` };
}

export default function HelpMeChoose() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const selectedTankId = useUIStore((s) => s.selectedTankId);

  const [fbn, setFbn] = useState<ReturnType<typeof buildFbn>>({});
  useEffect(() => {
    void fishCatalog().then((fish) => setFbn(buildFbn(fish)));
  }, []);

  const { volume, setVolume, temp } = useUnits();
  const volumeOpts = LITRES.map((v) => ({ ...volumeOption(v, volume), value: v }));

  const [volIdx, setVolIdx] = useState(2);
  const [ans, setAns] = useState<Answers>({
    litres: LITRES[2] ?? 100,
    experience: "beginner",
    maintenance: "medium",
    budget: "budget",
    style: "community",
  });
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<null | ReturnType<typeof rank>[0]>(null);
  const [top, setTop] = useState<ReturnType<typeof rank>>([]);
  const alts: Setup[] = top.filter((t) => t !== result).slice(0, 2).map((t) => t.setup);

  const run = () => {
    const scored = rank(setupCatalog() as any, fbn, ans, ans.litres);
    const scoredSorted = [...scored].sort((a, b) => b.score - a.score);
    setTop(scoredSorted.slice(0, 3));
    setResult(scoredSorted[0] ?? null);
  };

  if (result) {
    const r = result;
    const gaugePct = Math.min(100, Math.round((r.ratio || 10) * 10));
    return (
      <FluidContainer>
        <PageHeader title="Help me choose" />
        <div className="neu-raised p-4">
          <h2 className="text-2xl font-semibold text-[var(--neu-text)] mb-2">{r.setup.name}</h2>
          <p className="text-muted-foreground mb-4">{r.setup.blurb}</p>
          <div className="grid items-start gap-x-6 xl:grid-cols-2">
          <div>
          <div className="flex flex-wrap gap-3 mb-6 text-sm">
            <div className="neu-raised p-3 [--neu-radius:16px] flex-1 min-w-[120px]">
              <div className="text-muted-foreground text-xs uppercase">Capacity</div>
              <div className="text-[var(--neu-accent-ink)] font-semibold text-lg">{formatVolume(ans.litres, volume)}</div>
            </div>
            <div className="neu-raised p-3 [--neu-radius:16px] flex-1 min-w-[120px]">
              <div className="text-muted-foreground text-xs uppercase">Stock ratio</div>
              <div className={`font-semibold text-lg ${(r.ratio || 0) < 1 ? "text-[var(--neu-ok)]" : (r.ratio || 0) > 1.34 ? "text-[var(--neu-bad)]" : "text-[var(--neu-warn)]"}`}>
                {r.ratio!.toFixed(2)}×
              </div>
            </div>
          </div>
          <div className="mb-6">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Bioload gauge</span>
              <span>{fitWord(r.ratio)}</span>
            </div>
            <div className="h-2 neu-pressed [--neu-radius:999px] overflow-hidden">
              <div className={`h-2 ${gaugeColor(r.ratio)}`} style={{ width: `${gaugePct}%` }} />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {(r.ratio || 0) >= 3.5
                ? `That's ${(r.ratio || 0).toFixed(1)}× your volume — overstocked, add a bigger tank or fewer fish.`
                : (r.ratio || 0) > 1.34
                  ? `${(r.ratio || 0).toFixed(1)}× — you can just about make this work with good filtration and frequent water changes.`
                  : "Comfortable — you'll have room to grow a little as the school gets confident."}
            </p>
          </div>
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-3 uppercase">What to keep ({formatVolume(ans.litres, volume)})</h2>
            <div className="space-y-2">
              {r.scaled.map(([name, qty]) => (
                <div key={name} className="flex items-center gap-2 neu-raised p-3 [--neu-radius:16px]">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">{name}</div>
                    <div className="text-xs text-muted-foreground">{qty} fish</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          </div>
          <div>
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-3 uppercase">What you'll need</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {r.kit.map((item, i) => (
                <div key={i} className="flex gap-2 neu-raised p-3 [--neu-radius:16px]">
                  <span className="text-lg">{icon(item)}</span>
                  <div>
                    <div className="font-medium text-sm">{label(item)}</div>
                    <div className="text-xs text-muted-foreground">{desc(item, temp)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-3 uppercase">6-month timeline</h2>
            <div className="space-y-3">
              {TIMELINE.map(([when, text]) => (
                <div key={when} className="flex gap-2">
                  <span className="w-20 text-xs font-semibold text-[var(--neu-accent-ink)] shrink-0">{when}</span>
                  <span className="text-sm text-[var(--neu-text)]">{text}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mb-6">
            <h2 className="text-xs font-semibold text-[var(--neu-text)] mb-3 uppercase">Why this matched</h2>
            <ul className="list-disc list-inside text-sm text-[var(--neu-text)] space-y-1">
              {whyBits(ans).map((b, i) => <li key={i}>{b}</li>)}
            </ul>
          </div>
          </div>
          </div>
        </div>

        <div className="neu-raised p-4 border-dashed">
          <h3 className="text-sm font-semibold mb-2 text-[var(--neu-text)]">Also worth a look</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {alts.map((alt) => (
              <button key={alt.id} onClick={() => setResult(top.find((t) => t.setup === alt) ?? null)}
                className="text-left neu-raised p-3 [--neu-radius:16px]">
                <div className="font-medium text-sm text-[var(--neu-text)]">{alt.name}</div>
                <div className="text-xs text-muted-foreground line-clamp-2">{alt.blurb}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <button onClick={() => setResult(null)} className="neu-btn flex-1">
            Try a different setup
          </button>
          <button
            onClick={async () => {
              if (!selectedTankId) return;
              try {
                await applySetup(selectedTankId, r.scaled as [string, number][]);
                await qc.invalidateQueries({ queryKey: ["stock", selectedTankId] });
                nav(`/stock/${selectedTankId}`);
              } catch (error) {
                console.error("Failed to apply setup:", error);
              }
            }}
            className="neu-btn-primary flex-1"
          >
            {selectedTankId ? "Apply to tank" : "No tank linked yet"}
          </button>
        </div>
      </FluidContainer>
    );
  }

  const current = STEPS[step];
  if (!current) return null;
  const litresNow = LITRES[volIdx] ?? 0;
  return (
    <FluidContainer>
      <PageHeader title="Help me choose" actions={<GuideButton guide="setup" />} />
      <div className="flex gap-2">
        {STEPS.map((_, i) => <div key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-[var(--neu-accent)]" : "bg-[var(--neu-shadow)]"}`} />)}
      </div>
      <div className="neu-raised p-4">
        <div className="mb-1 text-xs font-semibold text-[var(--neu-accent-ink)] uppercase">{step + 1} / {STEPS.length}</div>

        {current.kind === "litres" ? (
          <>
            <h2 className="text-2xl font-semibold text-[var(--neu-text)] mb-2">What size tank are you working with?</h2>
            <p className="text-muted-foreground mb-4">This is the most important question. It decides everything else.</p>
            <div className="grid grid-cols-2 gap-2 mb-4 md:grid-cols-3 xl:grid-cols-6">
              {volumeOpts.map((o, i) => (
                <button key={o.value} onClick={() => { setVolIdx(i); setAns((a) => ({ ...a, litres: o.value })); }}
                  aria-pressed={volIdx === i}
                  className={`p-3 text-center ${volIdx === i ? "neu-pressed" : "neu-raised"}`}>
                  <div className="text-lg font-bold text-[var(--neu-text)]">{o.label}</div>
                  <div className="text-xs text-muted-foreground">{o.sub}</div>
                </button>
              ))}
            </div>
            <p className="text-sm font-medium mb-1">Or slide to set it:</p>
            <input type="range" min={30} max={450} step={5} value={litresNow}
              onChange={(e) => {
                const v = Number(e.target.value);
                const idx = LITRES.reduce((best, x, i) => (Math.abs(x - v) < Math.abs((LITRES[best] ?? 0) - v) ? i : best), 0);
                setVolIdx(idx);
                setAns((a) => ({ ...a, litres: v }));
              }}
              className="neu-range mb-1"
            />
            <div className="text-xs text-center text-muted-foreground">{formatVolume(litresNow, volume)}</div>

            <div className="mt-6 flex items-center justify-between gap-3 border-t pt-4">
              <span className="text-xs uppercase text-muted-foreground font-medium">Show volumes in</span>
              <div className="neu-pressed flex gap-1 p-1 [--neu-radius:16px]">
                {(["L", "usgal", "ukgal"] as VolumeUnit[]).map((u) => (
                  <button key={u} onClick={() => setVolume(u)}
                    aria-pressed={volume === u}
                    className={`px-2.5 py-1 text-sm ${volume === u ? "neu-raised font-medium text-[var(--neu-text)]" : "text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"}`}>
                    {u === "L" ? "Litres" : u === "usgal" ? "US gal" : "Imp gal"}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-semibold text-[var(--neu-text)] mb-4">{current.label}</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {current.options.map((o) => (
                <button
                  key={o.value}
                  onClick={() => {
                    setAns((a) => ({ ...a, [current.key]: o.value }));
                    if (step === STEPS.length - 1) run();
                    else setStep((s) => s + 1);
                  }}
                  aria-pressed={ans[current.key] === o.value}
                  className={`text-left p-4 ${ans[current.key] === o.value ? "neu-pressed" : "neu-raised"}`}
                >
                  <div className="text-lg mb-1">{o.icon}</div>
                  <div className="font-medium">{o.label}</div>
                  {o.sub && <div className="text-xs text-muted-foreground">{o.sub}</div>}
                </button>
              ))}
            </div>
            <div className="flex justify-between mt-8">
              <button onClick={() => setStep((s) => s - 1)} className="neu-btn">Back</button>
              <span className="text-xs text-muted-foreground self-center">{step + 1} / {STEPS.length}</span>
            </div>
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground text-center">
        Answers are used only to rank the presets in this app. We don't store them.
      </p>
    </FluidContainer>
  );
}

function icon(kind: string): string {
  const map: Record<string, string> = { heater: "🌡️", filter: "🔃", sub: "⚲", lamp: "💡", chiller: "❄️", testKit: "🧪", substrate: "🏝️", livePlants: "🌿", plants: "🌱", snails: "🐌" };
  return map[kind] || "•";
}
function label(kind: string): string {
  const map: Record<string, string> = { heater: "Heater", filter: "Canister filter", sub: "Submersible pump", lamp: "Lights", chiller: "Chiller", testKit: "Test kit", substrate: "Substrate", livePlants: "Live plants", plants: "Plants", snails: "Cleanup crew" };
  return map[kind] || kind;
}
export function desc(kind: string, temp: TempUnit = "C"): string {
  const map: Record<string, string> = {
    heater: `Matches your tank — keep it stable at ${formatTemp(24, temp)}–${formatTemp(26, temp)}`,
    filter: "A canister filter is the workhorse. Aiming higher than the tank volume helps dilute waste",
    sub: "A circulation pump or spray bar keeps water moving across the glass",
    lamp: "For planted and reef tanks, a good light makes the difference between thriving and surviving",
    chiller: `If the room gets above ${formatTemp(26, temp)}, an external chiller holds it steady`,
    testKit: "Weekly test kit for ammonia, nitrite, nitrate, pH, GH, KH",
    substrate: "A deep soil or planted-substrate mix",
    livePlants: "Start with a few fast-growing stems and a carpet plant — they outcompete algae",
    plants: "A mix of fast-growing stems, mid-water and a carpet plant",
    snails: "A few dwarf or Nerite snails (or Amano shrimp) to keep the substrate clean",
  };
  return map[kind] || "";
}
