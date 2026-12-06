import { cn } from "cn";
import { useUnits } from "../../hooks/useUnits";
import {
  type LengthUnit,
  type TempUnit,
  type VolumeUnit,
  formatLength,
  formatTemp,
} from "../../lib/units";
import { Specimen, type Range } from "../../lib/aquadex/specimen";
import { useAquadexStore } from "../../lib/aquadex/store";
import { SpecimenPortrait } from "./SpecimenPortrait";
import { ParameterRanges } from "./WaterGauges";

export interface StatUnits {
  length: LengthUnit;
  temp: TempUnit;
  volume: VolumeUnit;
}

const KINGDOM: Record<Specimen["category"], string> = {
  fish: "Fish",
  plant: "Plants",
  invertebrate: "Invertebrates",
};

function tempRange(r: Range, temp: TempUnit): string {
  if (!r) return "—";
  if (r.min === r.max) return formatTemp(r.min, temp);
  return `${formatTemp(r.min, temp)}–${formatTemp(r.max, temp)}`;
}

function co2Text(co2: boolean | null): string {
  if (co2 == null) return "—";
  return co2 ? "Needed" : "Not needed";
}

export function careStripFor(s: Specimen): [string, string][] {
  const care = s.easeLabel ?? "—";
  if (s.category === "plant") {
    return [["Placement", s.placement ?? "—"], ["CO₂", co2Text(s.co2)], ["Care", care]];
  }
  return [["Diet", s.diet ?? "—"], ["Temperament", s.temperamentLabel ?? "—"], ["Care", care]];
}

export function StatStrip({ cells, label }: { cells: [string, string][]; label: string }) {
  return (
    <div role="group" aria-label={label} className="mt-3 grid grid-cols-3 neu-inset rounded-lg">
      {cells.map(([name, value], i) => (
        <div key={name} className={cn("min-w-0 px-2 py-2 text-center", i > 0 && "border-l border-[var(--neu-shadow)]")}>
          <div className="text-[10px] uppercase tracking-wide text-[var(--neu-text-muted)]">{name}</div>
          <div className="truncate text-sm font-semibold tabular-nums text-[var(--neu-text)]" title={value}>{value}</div>
        </div>
      ))}
    </div>
  );
}

export function statsFor(s: Specimen, units: StatUnits): [string, string][] {
  const height = s.maxSizeCm != null ? formatLength(s.maxSizeCm, units.length) : "—";
  if (s.category === "plant") {
    return [
      ["Height", height],
      ["Growth", s.growthRate ? s.growthRate : "—"],
      ["Light", s.lighting ? s.lighting : "—"],
    ];
  }
  return [
    ["Size", height],
    ["Group", s.groupMin != null && s.groupMin > 1 ? `${s.groupMin}+` : "—"],
    ["Temp", tempRange(s.tempC, units.temp)],
  ];
}

function NotePanel({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="neu-inset rounded-lg p-2">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--neu-text-muted)]">
        {title}
      </h3>
      {items.length ? (
        <ul className="list-disc space-y-0.5 pl-4 text-xs text-[var(--neu-text)]">
          {items.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      ) : (
        <p className="text-xs italic text-[var(--neu-text-muted)]">Not documented by the sources.</p>
      )}
    </section>
  );
}

function BackSection({ title, text }: { title: string; text: string | null }) {
  const shown = text && text.trim() ? text : "not recorded";
  return (
    <section className="mt-3">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--neu-text-muted)]">
        {title}
      </h3>
      <p className="text-sm text-[var(--neu-text)]">{shown}</p>
    </section>
  );
}

export function CardFront({ specimen }: { specimen: Specimen }) {
  const { length, temp, volume } = useUnits();
  const stats = statsFor(specimen, { length, temp, volume });
  const isPlant = specimen.category === "plant";
  const kingdom = KINGDOM[specimen.category];
  const longName = specimen.name.length > 16;

  return (
    <div className="neu-raised rounded-2xl w-full p-4 text-[var(--neu-text)]">
      <header className="mb-3">
        <h2 className={cn("font-bold leading-tight", longName ? "text-2xl" : "text-3xl")}>
          {specimen.name}
        </h2>
        <span className="neu-pressed mt-1 inline-block rounded px-2 py-0.5 text-sm italic text-[var(--neu-text-muted)]">
          {specimen.binomial}
        </span>
      </header>

      <div className="relative aspect-[16/10] overflow-hidden rounded-xl neu-pressed">
        <span className="neu-chip absolute left-2 top-2 z-10 rounded px-2 py-0.5 text-xs font-medium text-[var(--neu-text)]">
          {kingdom}
        </span>
        <SpecimenPortrait specimen={specimen} className="h-full w-full" />
      </div>

      <StatStrip cells={stats} label="Size and growth" />
      <StatStrip cells={careStripFor(specimen)} label="Care" />

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <NotePanel
          title={isPlant ? "Growth & Notes" : "Personality & Notes"}
          items={specimen.personality}
        />
        <NotePanel title="Care Tips" items={specimen.careTips} />
      </div>

    </div>
  );
}

export function CardBack({ specimen }: { specimen: Specimen }) {
  const taxonomy = [specimen.order, specimen.family]
    .filter((x): x is string => x != null && x.trim().length > 0)
    .join(" › ");
  return (
    <div className="neu-raised rounded-2xl w-full p-4 text-[var(--neu-text)]">
      <header className="mb-3">
        <h2 className="text-3xl font-bold leading-tight">{specimen.name}</h2>
        <span className="neu-pressed mt-1 inline-block rounded px-2 py-0.5 text-sm italic text-[var(--neu-text-muted)]">
          {specimen.binomial}
        </span>
      </header>

      <ParameterRanges specimen={specimen} />

      <BackSection title="Appearance" text={specimen.appearance} />
      <BackSection title="Habitat" text={specimen.habitat} />
      <BackSection title="Taxonomy" text={taxonomy} />
    </div>
  );
}

export default function FlipCard({ specimen }: { specimen: Specimen }) {
  const flipped = useAquadexStore((s) => s.flipped);
  const setFlipped = useAquadexStore((s) => s.setFlipped);
  return (
    <div className="w-full max-w-[460px] flex flex-col gap-3">
      <div
        key={flipped ? "back" : "front"}
        className={cn(
          "motion-safe:transition-transform",
          "motion-safe:duration-500",
        )}
      >
        {flipped ? <CardBack specimen={specimen} /> : <CardFront specimen={specimen} />}
      </div>
      <button
        type="button"
        onClick={() => setFlipped(!flipped)}
        className="neu-btn rounded-lg px-3 py-2 text-sm font-medium text-[var(--neu-accent-ink)]"
      >
        {flipped ? "▸ Turn to portrait" : "▸ Turn the page"}
      </button>
    </div>
  );
}
