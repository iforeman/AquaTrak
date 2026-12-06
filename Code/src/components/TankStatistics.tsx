import { useQuery } from "@tanstack/react-query";
import { useTankSummary, type TankSummary } from "../hooks/useTankSummary";
import { useTankStock } from "../hooks/useTankStock";
import { useUnits } from "../hooks/useUnits";
import { useUIStore } from "../state/ui";
import { ledgerRepo } from "../lib/repos/ledger";
import { kindOf } from "../lib/logbook";
import { isInvertebrate } from "../lib/catalog";
import { formatLength, formatVolume } from "../lib/units";
import {
  lifeStats,
  plantStats,
  fishDensity,
  type LifeStats,
  type PlantStats,
  type DensityRow,
  type StatEvent,
} from "../lib/tankStats";

const DASH = "–";

const Stat = ({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) => (
  <>
    <dt className="text-[var(--neu-text-muted)]">{label}</dt>
    <dd className="tabular-nums font-semibold text-[var(--neu-text)]">
      {value === null || value === undefined ? DASH : value}
    </dd>
  </>
);

export function lastTestDate(dateIso: string): string {
  return new Date(`${dateIso.slice(0, 10)}T00:00:00`).toLocaleDateString();
}

export function TankStatisticsView({
  s,
  lastDate,
  fish,
  plants,
  inverts,
  density,
  length,
  volume,
}: {
  s: TankSummary | null;
  lastDate: string | null;
  fish: LifeStats;
  plants: PlantStats;
  inverts: LifeStats;
  density: DensityRow[];
  length: (cm: number) => string;
  volume: (litres: number) => string;
}) {
  if (!s) {
    return (
      <p className="neu-pressed p-6 text-[var(--neu-text-muted)]">
        Select a tank to see its statistics.
      </p>
    );
  }

  const bioload = s.bioloadPct !== null ? `${s.bioloadPct}%` : DASH;
  const last = lastDate ?? DASH;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <fieldset className="neu-raised rounded-[28px] p-4">
        <legend className="px-2 font-bold text-[var(--neu-accent-ink)]">Fish</legend>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          <Stat label="Alive" value={fish.alive} />
          <Stat label="Bought" value={fish.bought} />
          <Stat
            label="Last bought"
            value={fish.lastBought ? lastTestDate(fish.lastBought) : DASH}
          />
          <Stat label="Born" value={fish.born} />
          <Stat label="Dead" value={fish.dead} />
          <Stat label="Sold" value={fish.sold} />
          <Stat label="Bioload" value={bioload} />
        </dl>
      </fieldset>
      <fieldset className="neu-raised rounded-[28px] p-4">
        <legend className="px-2 font-bold text-[var(--neu-ok)]">Plants</legend>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          <Stat label="Alive" value={plants.alive} />
          <Stat label="Bought" value={plants.bought} />
          <Stat
            label="Last bought"
            value={plants.lastBought ? lastTestDate(plants.lastBought) : DASH}
          />
          <Stat label="Multiplied" value={plants.multiplied} />
          <Stat label="Removed" value={plants.removed} />
          <Stat label="Sold" value={plants.sold} />
        </dl>
      </fieldset>
      <fieldset className="neu-raised rounded-[28px] p-4">
        <legend className="px-2 font-bold text-[var(--neu-bad)]">Invertebrates</legend>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          <Stat label="Alive" value={inverts.alive} />
          <Stat label="Bought" value={inverts.bought} />
          <Stat
            label="Last bought"
            value={inverts.lastBought ? lastTestDate(inverts.lastBought) : DASH}
          />
          <Stat label="Born" value={inverts.born} />
          <Stat label="Dead" value={inverts.dead} />
          <Stat label="Sold" value={inverts.sold} />
        </dl>
      </fieldset>
      <fieldset className="neu-raised rounded-[28px] p-4">
        <legend className="px-2 font-bold text-[var(--neu-warn)]">Water</legend>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          <Stat label="Tests logged" value={s.readingsCount} />
          <Stat label="Last test" value={last} />
          <Stat label="Tasks due" value={s.dueCount} />
        </dl>
      </fieldset>

      <fieldset className="neu-raised rounded-[28px] p-4 md:col-span-3">
        <legend className="px-2 font-bold text-[var(--neu-text)]">Fish density</legend>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--neu-shadow)]">
              <th className="py-1 text-left font-semibold text-[var(--neu-text-muted)]">Size</th>
              <th className="py-1 text-left font-semibold text-[var(--neu-text-muted)]">Ratio</th>
              <th className="py-1 text-left font-semibold text-[var(--neu-text-muted)]">Quantity</th>
              <th className="py-1 text-left font-semibold text-[var(--neu-text-muted)]">Total size</th>
              <th className="py-1 text-left font-semibold text-[var(--neu-text-muted)]">Total volume</th>
            </tr>
          </thead>
          <tbody>
            {density.map((row) => (
              <tr key={row.label} className="border-b border-[var(--neu-shadow)]">
                <td className="py-1">{row.label}</td>
                <td className="py-1 tabular-nums">{row.ratio}</td>
                <td className="py-1 tabular-nums">{row.quantity}</td>
                <td className="py-1 tabular-nums">{length(row.totalCm)}</td>
                <td className="py-1 tabular-nums">{volume(row.totalLitres)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </fieldset>
    </div>
  );
}

export default function TankStatistics() {
  const selectedTankId = useUIStore((s) => s.selectedTankId);
  const s = useTankSummary(selectedTankId);
  const lastDate = s?.last ? lastTestDate(s.last.date_iso) : null;

  const { data: ledgerEvents } = useQuery({
    queryKey: ["tank-ledger", selectedTankId],
    queryFn: () => ledgerRepo.listByTank(selectedTankId ?? ""),
    enabled: Boolean(selectedTankId),
  });

  const { data: stockData } = useTankStock(selectedTankId ?? "");

  const events: StatEvent[] = (ledgerEvents ?? []).map((e) => ({
    kind: kindOf(e, isInvertebrate(e.source_id ?? "")),
    title: e.title,
    occurred_at: e.occurred_at,
  }));

  const stock = stockData?.stock ?? [];
  const fishStock = stock.filter((i) => !isInvertebrate(i.fish.name));
  const invertStock = stock.filter((i) => isInvertebrate(i.fish.name));

  const fish = lifeStats(
    fishStock.reduce((n, i) => n + i.qty, 0),
    events,
    "fish",
  );
  const inverts = lifeStats(
    invertStock.reduce((n, i) => n + i.qty, 0),
    events,
    "invert",
  );
  const plants = plantStats(s?.plantTotal ?? 0, events);
  const density = fishDensity(
    fishStock.map((i) => ({ qty: i.qty, sizeCm: i.fish.maxSizeCm ?? 0 })),
  );

  const { volume: volumeUnit, length: lengthUnit } = useUnits();
  const length = (cm: number) => formatLength(cm, lengthUnit);
  const volume = (litres: number) => formatVolume(litres, volumeUnit);

  return (
    <TankStatisticsView
      s={s}
      lastDate={lastDate}
      fish={fish}
      plants={plants}
      inverts={inverts}
      density={density}
      length={length}
      volume={volume}
    />
  );
}
