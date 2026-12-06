import { useUnits } from "../../hooks/useUnits";
import { tempToDisplay, type TempUnit } from "../../lib/units";
import { Specimen, type Range } from "../../lib/aquadex/specimen";

export interface Gauge {
  key: string;
  label: string;
  scale: [number, number];
  range: Range;
  unit: string;
  digits: number;
  source?: string | null;
}

export const SOURCE_LABEL: Record<string, string> = {
  fishbase: "FishBase",
  sealifebase: "SeaLifeBase",
  genus: "FishBase, genus average",
  "keeping guide": "keeping guides",
  "reef standard": "reef standard",
  estimate: "estimated from pH",
};

function isMarineOnly(s: Specimen): boolean {
  return s.waterTypes.length === 1 && s.waterTypes[0] === "marine";
}

export function gaugesFor(s: Specimen, temp: TempUnit): Gauge[] {
  const gauges: Gauge[] = [];

  gauges.push({
    key: "ph",
    label: "pH",
    scale: isMarineOnly(s) ? [7, 9] : [4, 9],
    range: s.ph,
    unit: "",
    digits: 1,
  });

  const tScale: [number, number] = temp === "F" ? [59, 90] : [15, 32];
  gauges.push({
    key: "temp",
    label: "Temperature",
    scale: tScale,
    range: s.tempC
      ? {
          min: tempToDisplay(s.tempC.min, temp),
          max: tempToDisplay(s.tempC.max, temp),
        }
      : null,
    unit: temp === "F" ? "°F" : "°C",
    digits: 0,
  });

  const marine = isMarineOnly(s);
  if (marine) {
    gauges.push({
      key: "sg",
      label: "Specific gravity",
      scale: [1.015, 1.03],
      range: s.sg,
      unit: "",
      digits: 3,
    });
  }
  gauges.push({
    key: "gh",
    label: "General hardness",
    scale: marine ? [0, 400] : [0, 30],
    range: s.gh,
    unit: "dGH",
    digits: 0,
    source: s.ghSource,
  });
  gauges.push({
    key: "kh",
    label: "Carbonate hardness",
    scale: [0, 20],
    range: s.kh,
    unit: "dKH",
    digits: 0,
    source: s.khSource,
  });
  if (!marine && s.waterTypes.includes("brackish")) {
    gauges.push({
      key: "sg",
      label: "Specific gravity",
      scale: [1.0, 1.025],
      range: s.sg,
      unit: "",
      digits: 3,
    });
  }

  return gauges;
}

export function valueText(g: Gauge): string {
  if (!g.range) return "not specified";
  const fmt = (n: number) => n.toFixed(g.digits);
  const unit = g.unit ? ` ${g.unit}` : "";
  if (g.range.min === g.range.max) return `${fmt(g.range.min)}${unit}`;
  return `${fmt(g.range.min)}–${fmt(g.range.max)}` + unit;
}

function barGeometry(g: Gauge): { left: number; width: number } | null {
  if (!g.range) return null;
  const [sMin, sMax] = g.scale;
  const span = sMax - sMin || 1;
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - sMin) / span) * 100));
  const lo = pct(g.range.min);
  const hi = pct(g.range.max);
  let width = Math.max(2.5, hi - lo);
  let left = lo;
  if (left + width > 100) left = 100 - width;
  if (left < 0) left = 0;
  return { left, width };
}

function GaugeRow({ g, trackClass, ticks }: { g: Gauge; trackClass: string; ticks?: boolean }) {
  const [sMin, sMax] = g.scale;
  const val = valueText(g);
  const geo = barGeometry(g);
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="truncate text-xs font-medium text-[var(--neu-text)]">{g.label}</span>
        <span className="shrink-0 text-xs font-semibold tabular-nums text-[var(--neu-text)]">{val}</span>
      </div>
      <div
        role="meter"
        aria-label={g.label}
        aria-valuemin={sMin}
        aria-valuemax={sMax}
        aria-valuetext={val}
        className={`relative ${trackClass} rounded neu-pressed`}
      >
        {geo && (
          <div
            className="absolute inset-y-0 rounded"
            style={{ left: `${geo.left}%`, width: `${geo.width}%`, background: "var(--neu-accent-ink)" }}
          />
        )}
        {ticks &&
          [25, 50, 75].map((p) => (
            <div
              key={p}
              aria-hidden
              className="absolute inset-y-0 w-px bg-[var(--neu-text-muted)]"
              style={{ left: `${p}%` }}
            />
          ))}
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] tabular-nums text-[var(--neu-text-muted)]">
        <span>{sMin}</span>
        {g.source && g.range ? <span>{SOURCE_LABEL[g.source] ?? g.source}</span> : null}
        <span>{sMax}</span>
      </div>
    </div>
  );
}

export function WaterGauges({ specimen }: { specimen: Specimen }) {
  const { temp } = useUnits();
  const gauges = gaugesFor(specimen, temp);
  return (
    <ul role="list" aria-label="Water parameter ranges" className="flex flex-col gap-3">
      {gauges.map((g) => (
        <li key={g.key}>
          <GaugeRow g={g} trackClass="h-2" />
        </li>
      ))}
    </ul>
  );
}

export function ParameterRanges({ specimen }: { specimen: Specimen }) {
  const { temp } = useUnits();
  const gauges = gaugesFor(specimen, temp);
  return (
    <ul role="list" aria-label="Water parameter ranges" className="flex flex-col gap-2">
      {gauges.map((g) => (
        <li key={g.key}>
          <GaugeRow g={g} trackClass="h-3" ticks />
        </li>
      ))}
    </ul>
  );
}
