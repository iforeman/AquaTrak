import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTanks } from "../hooks/useTanks";
import { useTankSummaries } from "../hooks/useTankSummaries";
import { useUnits } from "../hooks/useUnits";
import { useUIStore } from "../state/ui";
import { formatTemp, formatVolume } from "../lib/units";
import { getDefaultTankId, setDefaultTankId } from "../lib/defaultTank";
import { localIsoDate } from "../lib/money";
import { totals, weekCounts, type TankSummary } from "../lib/tankSummary";
import { Button } from "../components/ui/button";
import { LevelBadge } from "../components/ui/levelBadge";
import { FluidContainer, PageHeader } from "../components/ui/page";

const MAX_ALERTS = 8;
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dueLabel(due: string, now: Date): string {
  const day = due.slice(0, 10);
  const today = localIsoDate(now);
  if (day < today) return "overdue";
  if (day === today) return "today";
  const [y, m, d] = day.split("-").map(Number);
  return DAY_NAMES[new Date(y ?? 0, (m ?? 1) - 1, d ?? 1).getDay()] ?? day;
}

function statusOf(s: TankSummary): { level: "safe" | "caution" | "danger"; label: string } {
  if (s.act > 0) return { level: "danger", label: `Act ${s.act}` };
  if (s.check > 0) return { level: "caution", label: `Check ${s.check}` };
  if (s.ratio > 1) return { level: "danger", label: "Over" };
  if (s.ratio > 0.85) return { level: "caution", label: "Full" };
  return { level: "safe", label: "OK" };
}

function Stat({ label, children, foot }: { label: string; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <div className="neu-raised neu-slab p-3 min-w-0" data-stat={label}>
      <div className="text-xs uppercase tracking-wide text-[var(--neu-muted)]">{label}</div>
      <div className="neu-data text-3xl">{children}</div>
      {foot ? <div className="text-sm text-[var(--neu-muted)]">{foot}</div> : null}
    </div>
  );
}

export function Dashboard() {
  const { volume, temp } = useUnits();
  const selectedTankId = useUIStore((s) => s.selectedTankId);
  const { data: tanks } = useTanks();
  const list = tanks ?? [];
  const { summaries } = useTankSummaries(list);
  const queryClient = useQueryClient();
  const { data: defaultId } = useQuery<string | null>({
    queryKey: ["default-tank"],
    queryFn: () => getDefaultTankId(),
  });

  const now = new Date();
  const sum = totals(summaries);
  const testId = selectedTankId ?? list[0]?.id ?? "";
  const byId = new Map(summaries.map((s) => [s.id, s]));

  const attention = summaries
    .flatMap((s) => s.alerts.filter((a) => a.rag !== "info").map((a) => ({ ...a, tank: s.name })))
    .sort((a, b) => (a.rag === b.rag ? 0 : a.rag === "bad" ? -1 : 1));
  const shown = attention.slice(0, MAX_ALERTS);
  const week = weekCounts(
    summaries.flatMap((s) => s.dueDates),
    now,
  );

  const toggleDefault = async (id: string, isDefault: boolean) => {
    await setDefaultTankId(isDefault ? null : id);
    await queryClient.invalidateQueries({ queryKey: ["default-tank"] });
  };

  return (
    <FluidContainer>
      <div>
        <div className="text-xs uppercase tracking-wide text-[var(--neu-muted)]">Home</div>
        <PageHeader
          level={1}
          title="Dashboard"
          actions={
            <>
              <Link to="/tanks">
                <Button variant="outline" size="sm">+ Add aquarium</Button>
              </Link>
              <Link to={`/tank/${testId}/test`}>
                <Button variant="outline" size="sm">Log a water test</Button>
              </Link>
            </>
          }
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Aquariums" foot={`${formatVolume(sum.litres, volume)} in all`}>
          {list.length}
        </Stat>
        <Stat label="Livestock" foot={`${sum.species} species`}>
          {sum.fish}
        </Stat>
        <Stat label="Care due" foot="today and overdue, all tanks">
          {sum.dueNow}
        </Stat>
        <Stat label="Alerts">
          <span className="flex flex-wrap gap-2 text-base">
            <LevelBadge level="danger">Act {sum.act}</LevelBadge>
            <LevelBadge level="caution">Check {sum.check}</LevelBadge>
            <LevelBadge level="safe">Info {sum.info}</LevelBadge>
          </span>
        </Stat>
      </div>

      <div className="flex items-baseline justify-between gap-3">
        <h2 className="neu-heading text-xl">Your aquariums</h2>
        <span className="text-sm text-[var(--neu-muted)]">Pick a tank to open its Tank Info page</span>
      </div>

      {list.length === 0 ? (
        <div className="neu-raised neu-slab p-3 flex items-center justify-between gap-3">
          <span>No aquariums yet.</span>
          <Link to="/tanks">
            <Button variant="outline" size="sm">+ Add aquarium</Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {list.map((tank, i) => {
            const s = byId.get(tank.id);
            const isDefault = defaultId === tank.id;
            const number = String(i + 1).padStart(2, "0");
            const star = (
              <button
                type="button"
                aria-label={isDefault ? "Default tank" : `Make ${tank.name} the default tank`}
                className="neu-raised rounded px-2 py-0.5 text-sm"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  void toggleDefault(tank.id, isDefault);
                }}
              >
                {isDefault ? "★ Default" : "☆"}
              </button>
            );
            if (!s) {
              return (
                <Link key={tank.id} to={`/tank/${tank.id}`} data-tank-tile className="neu-raised neu-slab p-3 min-w-0 block">
                  <div className="flex items-center justify-between">
                    <span className="neu-data text-[var(--neu-muted)]">{number}</span>
                    {star}
                  </div>
                  <div className="neu-heading text-lg">{tank.name}</div>
                  <div className="text-sm text-[var(--neu-muted)]">Loading…</div>
                </Link>
              );
            }
            const status = statusOf(s);
            const pct = Math.round(s.ratio * 100);
            return (
              <Link key={tank.id} to={`/tank/${tank.id}`} data-tank-tile className="neu-raised neu-slab p-3 min-w-0 block space-y-2">
                <div className="flex items-center justify-between">
                  <span className="neu-data text-[var(--neu-muted)]">{number}</span>
                  {star}
                </div>
                <div>
                  <div className="neu-heading text-lg truncate">{s.name}</div>
                  <div className="neu-data text-sm text-[var(--neu-muted)]">
                    {s.litres != null ? formatVolume(s.litres, volume) : "—"} · {s.type ?? "—"}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-sm">
                    <span>Bioload</span>
                    <span className="neu-data">{pct} %</span>
                  </div>
                  <div className="neu-pressed h-2 rounded-full overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.min(100, pct)}%`,
                        background: s.ratio > 0.8 ? "var(--neu-warn)" : "var(--neu-accent)",
                      }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {s.temperature != null ? <span className="neu-data text-sm">{formatTemp(s.temperature, temp)}</span> : null}
                  {s.ph != null ? <span className="neu-data text-sm">pH {s.ph}</span> : null}
                  <LevelBadge level={status.level}>{status.label}</LevelBadge>
                </div>
                <div className="text-sm text-[var(--neu-muted)] border-t border-[var(--neu-muted)]/30 pt-2">
                  {s.next ? `Next: ${s.next.task} ${dueLabel(s.next.due, now)}` : "No care tasks"}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="neu-raised neu-slab p-3 min-w-0 lg:col-span-2">
          <h2 className="neu-heading text-xl">Needs attention, all tanks</h2>
          {shown.length === 0 ? (
            <p className="text-sm text-[var(--neu-muted)]">Nothing needs attention.</p>
          ) : (
            <ul className="space-y-1">
              {shown.map((a, i) => (
                <li key={i} className="flex items-center gap-2">
                  <LevelBadge level={a.rag === "bad" ? "danger" : "caution"}>{a.rag === "bad" ? "Act" : "Check"}</LevelBadge>
                  <span className="min-w-0 flex-1">{a.text}</span>
                  <span className="neu-data text-sm">{a.tank}</span>
                </li>
              ))}
            </ul>
          )}
          {attention.length > shown.length ? (
            <p className="text-sm text-[var(--neu-muted)]">+{attention.length - shown.length} more</p>
          ) : null}
        </div>
        <div className="neu-raised neu-slab p-3 min-w-0">
          <h2 className="neu-heading text-xl">Care this week</h2>
          <div className="grid grid-cols-7 gap-1 text-center">
            {week.map((w, i) => (
              <div key={w.date} data-week-cell>
                <div className="text-xs text-[var(--neu-muted)]">{w.day}</div>
                <div
                  className="neu-data rounded p-1"
                  style={i === 0 ? { outline: "2px solid var(--neu-text)" } : undefined}
                >
                  {w.n}
                </div>
              </div>
            ))}
          </div>
          <p className="text-sm text-[var(--neu-muted)]">Tasks across every tank by day.</p>
        </div>
      </div>
    </FluidContainer>
  );
}
