import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { TrendCard } from "./water/TrendCard";
import { TrendDetail } from "./water/TrendDetail";
import { bandOf, seriesOf, trendText } from "./water/trendSeries";
import { useReadingSeries } from "../hooks/useReadingSeries";
import { useUnits } from "../hooks/useUnits";
import { useWaterProfile } from "../hooks/useWaterProfile";
import { readingsRepo } from "../lib/repos/readings";
import { PARAM_INFO, paramsOfTier, unitOf, type ProfileParam } from "../lib/waterProfile";
import { type ReadingRange, averages, filterByRange } from "../lib/readingRange";
import { tempToDisplay, hardnessToDisplay, type TempUnit, type HardnessUnit } from "../lib/units";

export { trendText };

export const TREND_PARAMS = [
  "ph",
  "temperature",
  "ammonia",
  "nitrite",
  "nitrate",
  "gh",
  "kh",
  "tds",
  "conductivity",
  "co2",
  "phosphate",
  "iron",
  "calcium",
  "magnesium",
  "copper",
  "oxygen",
  "salinity",
  "iodine",
] as const;

export const paramColor = (p: string) => `var(--param-${p}, var(--neu-accent))`;
export const TREND_COLORS: Record<string, string> = Object.fromEntries(TREND_PARAMS.map((p) => [p, paramColor(p)]));

type TrendRow = { date_iso: string; [key: string]: string | number | null | undefined };

export function trendParams(rows: TrendRow[]): (typeof TREND_PARAMS)[number][] {
  return TREND_PARAMS.filter((p) => rows.some((r) => r[p] != null));
}

export const TREND_LABELS: Record<string, string> = {
  ph: "pH",
  temperature: "Temperature",
  ammonia: "Ammonia",
  nitrite: "Nitrite",
  nitrate: "Nitrate",
  gh: "GH",
  kh: "KH",
  tds: "TDS",
  conductivity: "Conductivity",
  co2: "CO₂",
  phosphate: "Phosphate",
  iron: "Iron",
  calcium: "Calcium",
  magnesium: "Magnesium",
  copper: "Copper",
  oxygen: "Oxygen",
  salinity: "Salinity",
  iodine: "Iodine",
};

export const RANGES: ReadingRange[] = ["all", "week", "month"];

export function displayValue(
  p: string,
  v: number,
  units: { temp: TempUnit; hardness: HardnessUnit },
): number {
  if (p === "temperature") return Math.round(tempToDisplay(v, units.temp) * 10) / 10;
  if (p === "gh" || p === "kh") return Math.round(hardnessToDisplay(v, units.hardness) * 10) / 10;
  return v;
}

const WaterTrends = ({
  tankId,
  range,
  onRange,
}: {
  tankId: string;
  range: ReadingRange;
  onRange: (r: ReadingRange) => void;
}) => {
  const { data } = useQuery({
    queryKey: ["readings", tankId],
    queryFn: () => readingsRepo.listByTank(tankId),
    enabled: !!tankId,
  });
  const { profile } = useWaterProfile(tankId);
  const units = useUnits();
  const [focus, setFocus] = useState<ProfileParam | null>(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const all = data ?? [];
  const inRange = filterByRange(all, range, new Date());
  const series = (p: ProfileParam) => seriesOf(inRange, p, units);
  const logged = (p: ProfileParam) => all.some((r) => typeof r[p] === "number");

  const regular = paramsOfTier(profile, "regular");
  const adhocAll = paramsOfTier(profile, "adhoc");
  const adhoc = showEmpty ? adhocAll : adhocAll.filter(logged);
  const tabs = [...regular, ...adhocAll.filter(logged)].map((p) => ({ param: p, label: PARAM_INFO[p].label }));

  const card = (p: ProfileParam) => (
    <TrendCard
      key={p}
      label={PARAM_INFO[p].label}
      unit={unitOf(p, units)}
      points={series(p)}
      band={bandOf(p, profile[p], units)}
      color={paramColor(p)}
      onOpen={() => setFocus(p)}
    />
  );
  const grid = "grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(12rem,1fr))]"; // 37-dense-01

  return (
    <Card>
      <CardHeader>
        <CardTitle>Water trends</CardTitle>
        <div className="flex items-center justify-end gap-2">
          {RANGES.map((r) => (
            <Button
              key={r}
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={range === r}
              onClick={() => onRange(r)}
              className="capitalize"
            >
              {r}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!all.length ? <p className="text-[var(--neu-text-muted)]">No water tests yet.</p> : null}
        {focus && all.length ? (
          <TrendDetail
            param={focus}
            label={PARAM_INFO[focus].label}
            unit={unitOf(focus, units)}
            points={series(focus)}
            band={bandOf(focus, profile[focus], units)}
            tabs={tabs.some((t) => t.param === focus) ? tabs : [...tabs, { param: focus, label: PARAM_INFO[focus].label }]}
            onPick={setFocus}
            onBack={() => setFocus(null)}
          />
        ) : null}
        {all.length ? (
          <>
            <div role="group" aria-label="Regular tests" className={grid}>
              {regular.map(card)}
            </div>
            <details className="neu-inset rounded-2xl p-3" open={adhoc.length > 0 || undefined}>
              <summary className="font-semibold text-[var(--neu-text)]">
                Ad-Hoc &amp; Monthly Tests <span className="font-normal text-[var(--neu-text-muted)]">({adhoc.length})</span>
              </summary>
              <label className="mt-2 flex items-center gap-2 text-xs text-[var(--neu-text-muted)]">
                <input type="checkbox" checked={showEmpty} onChange={(e) => setShowEmpty(e.target.checked)} />
                Show Ad-Hoc tests with no readings
              </label>
              {adhoc.length ? (
                <div role="group" aria-label="Ad-Hoc tests" className={`${grid} mt-3`}>
                  {adhoc.map(card)}
                </div>
              ) : (
                <p className="mt-2 text-sm text-[var(--neu-text-muted)]">No Ad-Hoc tests logged yet.</p>
              )}
            </details>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
};

export function periodAverages(rows: TrendRow[], range: ReadingRange, now: Date): { p: string; v: number }[] {
  const params = trendParams(rows);
  const mean = averages(filterByRange(rows, range, now), params);
  const out: { p: string; v: number }[] = [];
  for (const p of params) {
    const v = mean[p];
    if (v != null) out.push({ p, v });
  }
  return out;
}

const PERIOD_NAME: Record<ReadingRange, string> = { all: "All time", week: "Last 7 days", month: "Last 30 days" };

export const PeriodAverages = ({ tankId, range, wide }: { tankId: string; range: ReadingRange; wide?: boolean }) => {
  const { data } = useReadingSeries(tankId, "0000-01-01");
  const units = useUnits();
  const list = periodAverages((data ?? []) as TrendRow[], range, new Date());
  return (
    <Card>
      <CardHeader>
        <CardTitle>Period averages</CardTitle>
        {wide ? <span className="text-sm text-[var(--neu-text-muted)]">{PERIOD_NAME[range]}</span> : null}
      </CardHeader>
      <CardContent>
        {wide ? null : <p className="mb-2 text-sm text-[var(--neu-text-muted)]">{PERIOD_NAME[range]}</p>}
        {list.length && wide ? (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {list.map(({ p, v }) => (
              <div key={p} className="neu-inset rounded-2xl p-3">
                <dt className="flex items-center gap-2 text-xs text-[var(--neu-text-muted)]">
                  <span
                    aria-hidden
                    className="inline-block rounded-full"
                    style={{ width: 8, height: 8, background: TREND_COLORS[p] }}
                  />
                  {TREND_LABELS[p] ?? p}
                </dt>
                <dd className="neu-data text-xl text-[var(--neu-text)]">{displayValue(p, v, units)}</dd>
              </div>
            ))}
          </dl>
        ) : list.length ? (
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
            {list.map(({ p, v }) => (
              <div key={p} className="contents">
                <dt className="flex items-center gap-2 text-[var(--neu-text-muted)]">
                  <span
                    aria-hidden
                    className="inline-block rounded-full"
                    style={{ width: 8, height: 8, background: TREND_COLORS[p] }}
                  />
                  {TREND_LABELS[p] ?? p}
                </dt>
                <dd className="text-right font-semibold tabular-nums text-[var(--neu-text)]">{displayValue(p, v, units)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-[var(--neu-text-muted)]">No values in this period.</p>
        )}
      </CardContent>
    </Card>
  );
};

export default WaterTrends;
