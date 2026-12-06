import { useEffect, useState } from "react";
import { RAIL_ASIDE_CLASS, TankSummaryView } from "../TankSummaryRail";
import { StatusBarView } from "../StatusBar";
import { useBreedingProject } from "../../hooks/useBreeding";
import { useTanks } from "../../hooks/useTanks";
import { useTankSummary } from "../../hooks/useTankSummary";
import { useUnits } from "../../hooks/useUnits";
import { tankSizeLabel } from "../../screens/MyTanks";
import { formatTemp } from "../../lib/units";

type TankRow = NonNullable<ReturnType<typeof useTanks>["data"]>[number];

function TankSection({ heading, tank }: { heading: string; tank: TankRow }) {
  const { volume: volumeUnit, temp: tempUnit, hardness } = useUnits();
  const s = useTankSummary(tank.id);
  const last = s?.last ?? null;
  const temp = last && last.temperature !== null ? formatTemp(last.temperature, tempUnit) : null;
  const text = `${heading}: ${tank.name}`;
  return (
    <section aria-label={text}>
      <h2 className="px-3 pt-3 text-sm font-semibold text-[var(--neu-text)]">{text}</h2>
      <TankSummaryView volume={tankSizeLabel(tank, volumeUnit)} temp={temp} hardness={hardness} s={s} />
    </section>
  );
}

export default function BreedingTankRail({ projectId }: { projectId: string }) {
  const { data: detail } = useBreedingProject(projectId);
  const { data: tanks } = useTanks();
  const find = (id: string | null | undefined) => (tanks ?? []).find((t) => t.id === id) ?? null;
  const breeding = find(detail?.project.primary_tank_id);
  const growout = find(detail?.project.growout_tank_id);
  return (
    <aside aria-label="Breeding tanks" className={RAIL_ASIDE_CLASS}>
      {breeding && <TankSection heading="Breeding tank" tank={breeding} />}
      {growout ? (
        <TankSection heading="Grow-out tank" tank={growout} />
      ) : (
        <p className="p-3 text-sm text-[var(--neu-text-muted)]">No grow-out tank</p>
      )}
    </aside>
  );
}

export function BreedingStatusBar({ projectId }: { projectId: string }) {
  const { data: detail } = useBreedingProject(projectId);
  const { data: tanks } = useTanks();
  const name = (id: string | null | undefined) => (tanks ?? []).find((t) => t.id === id)?.name ?? null;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  if (!detail || !tanks) return null; // wait for names so the line is never half-filled
  const g = name(detail?.project.growout_tank_id);
  const text = `Breeding: ${name(detail?.project.primary_tank_id) ?? "—"} · ${g ? `Grow-out: ${g}` : "No grow-out tank"}`;
  return <StatusBarView tankName={text} dueCount={0} now={now} />;
}
