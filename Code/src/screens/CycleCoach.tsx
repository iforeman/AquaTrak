import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { FluidContainer, PageHeader } from "../components/ui/page";
import { useTanks } from "../hooks/useTanks";
import { readingsRepo } from "../lib/repos/readings";
import {
  cycleStage,
  nextStep,
  stageIndex,
  CYCLE_STAGES,
  type CycleStage,
} from "../lib/cycle";
import { GuideButton } from '../components/guides/GuideButton';

const STAGE_LABEL: Record<CycleStage, string> = {
  not_started: "Not started",
  ammonia: "Ammonia",
  nitrite: "Nitrite",
  nearly: "Almost",
  cycled: "Cycled",
};

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

const pad = (n: number): string => String(n).padStart(2, "0");

const dayKey = (year: number, month: number, day: number): string =>
  `${year}-${pad(month + 1)}-${pad(day)}`;

export const CycleCoach = () => {
  const { id: tankId } = useParams<{ id: string }>();
  const { data: tanks } = useTanks();
  const [cursor, setCursor] = useState<Date>(() => new Date());

  const { data: readings, isLoading } = useQuery({
    queryKey: ["readings", tankId],
    queryFn: () => readingsRepo.listByTank(tankId || ""),
    enabled: Boolean(tankId),
  });

  if (!tankId) {
    return <FluidContainer>Pick a tank to see its cycle coach.</FluidContainer>;
  }

  if (isLoading) {
    return <FluidContainer>Loading…</FluidContainer>;
  }

  const currentTank = tanks?.find((t) => t.id === tankId);
  const stage = cycleStage(readings ?? []);
  const step = nextStep(stage);
  const currentIdx = stageIndex(stage);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const startWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let b = 0; b < startWeekday; b++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const tested = new Set((readings ?? []).map((r) => r.date_iso.slice(0, 10)));
  const now = new Date();
  const todayKey = dayKey(now.getFullYear(), now.getMonth(), now.getDate());

  return (
    <FluidContainer>
      <PageHeader level={2} title={`Cycle Coach — ${currentTank?.name || tankId}`} actions={<GuideButton guide="healthy-tank" />} />

      <div className="grid gap-3 xl:grid-cols-2">
      <Card size="sm">
        <CardHeader>
          <CardTitle>Where are you?</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-5 gap-2">
            {CYCLE_STAGES.map((s, i) => {
              const reached = i <= currentIdx;
              const active = i === currentIdx;
              return (
                <div key={s} className="flex flex-col items-center gap-1 text-center">
                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                      reached
                        ? "neu-raised text-[var(--neu-accent-ink)]"
                        : "neu-inset text-[var(--neu-text-muted)]"
                    } ${active ? "ring-2 ring-[var(--neu-accent)] ring-offset-2" : ""}`}
                  >
                    {i + 1}
                  </div>
                  <span
                    className={`text-xs ${reached ? "text-[var(--neu-accent-ink)]" : "text-[var(--neu-text-muted)]"}`}
                  >
                    {STAGE_LABEL[s]}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 h-2 neu-pressed rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--neu-accent)] rounded-full transition-all"
              style={{ width: `${(currentIdx / (CYCLE_STAGES.length - 1)) * 100}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle>What to do now</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-lg font-medium text-[var(--neu-text)]">{step.title}</p>
          <p className="text-sm text-muted-foreground mt-1">{step.detail}</p>
          <ul className="mt-3 space-y-1 list-disc pl-5 text-sm">
            {step.tips.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
          <div className="mt-3">
            <Link to={`/tank/${tankId}/test`}>
              <Button variant="outline">Log a water test</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
      </div>

      <Card size="sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Test log</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCursor(new Date(year, month - 1, 1))}
              >
                ‹ Previous
              </Button>
              <span className="text-sm font-medium w-32 text-center">
                {cursor.toLocaleString(undefined, { month: "long", year: "numeric" })}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCursor(new Date(year, month + 1, 1))}
              >
                Next ›
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 text-center text-xs text-muted-foreground">
            {WEEKDAYS.map((w, i) => (
              <div key={i}>{w}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (d === null) return <div key={`b-${i}`} className="h-8" />;
              const key = dayKey(year, month, d);
              const marked = tested.has(key);
              const isToday = key === todayKey;
              return (
                <div
                  key={key}
                  className={`h-8 flex items-center justify-center rounded text-sm ${
                    marked
                      ? "neu-raised text-[var(--neu-accent-ink)] font-medium"
                      : "text-[var(--neu-text)]"
                  } ${isToday ? "ring-1 ring-[var(--neu-accent)]" : ""}`}
                  title={marked ? "Water test logged" : undefined}
                >
                  {d}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Highlighted days have a logged water test.
          </p>
        </CardContent>
      </Card>
    </FluidContainer>
  );
};

export default CycleCoach;
