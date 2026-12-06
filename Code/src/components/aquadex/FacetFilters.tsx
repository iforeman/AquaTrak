import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal, ChevronDown, RotateCcw } from "lucide-react";
import { useIndexView } from "./SpecimenIndex";
import { useUnits } from "../../hooks/useUnits";
import { useTanks } from "../../hooks/useTanks";
import {
  GROUPS,
  PH_LIMITS,
  TEMP_LIMITS,
  activeFacetCount,
  facetCounts,
} from "../../lib/aquadex/indexFilter";
import { useAquadexStore } from "../../lib/aquadex/store";
import { readingsRepo } from "../../lib/repos/readings";
import { tempToDisplay, tempFromDisplay } from "../../lib/units";
import { FilterMenu, FilterToolbar } from "../ui/page";

type FacetKeyOfGroup = (typeof GROUPS)[number]["key"];

interface RangeFacetProps {
  id: string;
  title: string;
  limits: [number, number];
  value: [number, number];
  step: number;
  decimals: number;
  unitLabel?: string;
  onChange: (next: [number, number]) => void;
}

function RangeFacet({ id, title, limits, value, step, decimals, unitLabel, onChange }: RangeFacetProps) {
  const [lo, hi] = value;
  const shown = `${lo.toFixed(decimals)} – ${hi.toFixed(decimals)}${unitLabel ? " " + unitLabel : ""}`;
  return (
    <div className="grid min-w-0 grid-cols-2 gap-x-2 gap-y-1">
      <div className="col-span-2 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-[var(--neu-text-muted)]">{title}</span>
        <span className="shrink-0 text-xs tabular-nums text-[var(--neu-text)]">{shown}</span>
      </div>
      <input
        id={`${id}-low`}
        type="range"
        aria-label={`Lowest ${title}`}
        min={limits[0]}
        max={hi}
        step={step}
        value={lo}
        onChange={(e) => onChange([Math.min(Number(e.target.value), hi), hi])}
        className="neu-range w-full"
      />
      <input
        id={`${id}-high`}
        type="range"
        aria-label={`Highest ${title}`}
        min={lo}
        max={limits[1]}
        step={step}
        value={hi}
        onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo)])}
        className="neu-range w-full"
      />
    </div>
  );
}

export function FitsMyWater() {
  const fitsTankId = useAquadexStore((s) => s.fitsTankId);
  const setFitsTankId = useAquadexStore((s) => s.setFitsTankId);
  const { data: tanks } = useTanks();
  const {
    data: readings,
  } = useQuery({
    queryKey: ["aquadex-fits", fitsTankId],
    queryFn: () => readingsRepo.listByTank(fitsTankId ?? ""),
    enabled: !!fitsTankId,
  });

  const tankList = tanks ?? [];
  const latest = fitsTankId ? readings?.[0] ?? null : null;
  const detail = !fitsTankId
    ? null
    : latest
      ? `Latest reading: pH ${latest.ph ?? "—"}, ${latest.temperature == null ? "—" : `${latest.temperature}°C`}`
      : "No readings for this tank yet";

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <label htmlFor="aquadex-fits-tank" className="text-xs font-medium uppercase tracking-wider text-[var(--neu-text-muted)]">
        Fits my water
      </label>
      <select
        id="aquadex-fits-tank"
        value={fitsTankId ?? ""}
        onChange={(e) => setFitsTankId(e.target.value || null)}
        className="neu-inset h-9 min-w-32 flex-1 py-0 text-sm text-[var(--neu-text)] outline-none"
      >
        <option value="">Any tank</option>
        {tankList.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      {detail ? <p className="basis-full text-xs text-[var(--neu-text-muted)]">{detail}</p> : null}
    </div>
  );
}

export function FacetFilters({ fits }: { fits?: ReactNode }) {
  const { temp } = useUnits();
  const facets = useAquadexStore((s) => s.facets);
  const fitsTankId = useAquadexStore((s) => s.fitsTankId);
  const showFilters = useAquadexStore((s) => s.showFilters);
  const setShowFilters = useAquadexStore((s) => s.setShowFilters);
  const resetFacets = useAquadexStore((s) => s.resetFacets);
  const toggleFacet = useAquadexStore((s) => s.toggleFacet);
  const setRange = useAquadexStore((s) => s.setRange);
  const { base } = useIndexView();

  const total = activeFacetCount(facets) + (fitsTankId ? 1 : 0);
  const counts = facetCounts(base, facets);

  const tLimits: [number, number] = [tempToDisplay(TEMP_LIMITS[0], temp), tempToDisplay(TEMP_LIMITS[1], temp)];
  const tValue: [number, number] = [
    tempToDisplay(facets.tempRange[0], temp),
    tempToDisplay(facets.tempRange[1], temp),
  ];

  const menu = (label: string, keys: FacetKeyOfGroup[]) => {
    const groups = GROUPS.filter((g) => keys.includes(g.key));
    const picked = new Set(groups.flatMap((g) => (facets[g.key] as string[]).map((v) => `${g.key}:${v}`)));
    return (
      <FilterMenu
        label={label}
        emptyMeansAll
        selected={picked}
        groups={groups.map((g) => ({
          label: groups.length > 1 ? g.title : undefined,
          options: g.values.map((v) => ({
            value: `${g.key}:${v.value}`,
            label: v.label,
            count: counts[`${g.key}:${v.value}`] ?? 0,
          })),
        }))}
        onChange={(next) => {
          for (const g of groups) {
            for (const v of g.values) {
              const id = `${g.key}:${v.value}`;
              if (next.has(id) !== picked.has(id)) toggleFacet(g.key, v.value);
            }
          }
        }}
      />
    );
  };

  return (
    <div className="contents">
      <div className="flex min-w-0 flex-1">
        <FilterToolbar
          actions={
            <button
              type="button"
              aria-label="Reset filters"
              onClick={() => resetFacets()}
              disabled={total === 0}
              className="neu-btn h-9 shrink-0 gap-1 px-3 py-0 text-xs"
            >
              <RotateCcw aria-hidden className="size-4 shrink-0" />
              <span>Reset</span>
            </button>
          }
        >
          {menu("Water type", ["waterTypes"])}
          {menu("Ease of care", ["ease"])}
          {menu("More filters", ["categories", "temperament"])}
          <button
            type="button"
            aria-expanded={showFilters}
            aria-controls="aquadex-facets"
            onClick={() => setShowFilters(!showFilters)}
            className="neu-btn h-9 shrink-0 gap-1 px-3 py-0 text-sm"
          >
            <SlidersHorizontal aria-hidden className="size-4 shrink-0" />
            <span>Filters</span>
            {total > 0 ? <span className="neu-chip text-[var(--neu-accent-ink)]">{total}</span> : null}
            <ChevronDown
              aria-hidden
              className={`size-4 shrink-0 transition-transform ${!showFilters ? "-rotate-90" : ""}`}
            />
          </button>
        </FilterToolbar>
      </div>
      {showFilters ? (
        <div
          id="aquadex-facets"
          className="neu-inset grid basis-full grid-cols-1 items-start gap-x-6 gap-y-2 px-3 py-1.5 md:grid-cols-3 xl:max-h-24 xl:overflow-y-auto"
        >
          {fits}
          <RangeFacet
            id="aquadex-ph"
            title="Water pH"
            limits={PH_LIMITS}
            value={facets.phRange}
            step={0.1}
            decimals={1}
            onChange={(r) => setRange("phRange", r)}
          />
          <RangeFacet
            id="aquadex-temp"
            title="Temperature"
            limits={tLimits}
            value={tValue}
            step={1}
            decimals={0}
            unitLabel={temp === "F" ? "°F" : "°C"}
            onChange={(r) => setRange("tempRange", [tempFromDisplay(r[0], temp), tempFromDisplay(r[1], temp)])}
          />
        </div>
      ) : null}
    </div>
  );
}

export default FacetFilters;
