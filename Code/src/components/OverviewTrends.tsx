import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { RANGES, TREND_LABELS, displayValue, paramColor } from "./WaterTrends";
import { useUnits } from "../hooks/useUnits";
import { useWaterProfile } from "../hooks/useWaterProfile";
import { readingsRepo } from "../lib/repos/readings";
import { PARAM_INFO, paramsOfTier, unitOf, type ProfileParam } from "../lib/waterProfile";
import { type ReadingRange, filterByRange } from "../lib/readingRange";

export const OVERVIEW_PARAMS = ["temperature", "ph", "ammonia", "nitrite", "nitrate", "kh", "gh"] as const;

type Row = { date_iso: string; [key: string]: string | number | null | undefined };
type Scaled = { date: string; [key: string]: string | number | null };

export const OVERVIEW_SCALE: Record<(typeof OVERVIEW_PARAMS)[number], [number, number]> = {
  temperature: [18, 32],
  ph: [5.5, 8.5],
  ammonia: [0, 1],
  nitrite: [0, 1],
  nitrate: [0, 80],
  kh: [0, 15],
  gh: [0, 25],
};

export function normalise(rows: Row[], params: readonly string[]): Scaled[] {
  const bounds: Record<string, { min: number; max: number } | null> = {};
  for (const p of params) {
    const fixed = (OVERVIEW_SCALE as Record<string, [number, number] | undefined>)[p];
    if (fixed) {
      bounds[p] = { min: fixed[0], max: fixed[1] };
      continue;
    }
    const vals = rows.map((r) => r[p]).filter((v): v is number => typeof v === "number");
    bounds[p] = vals.length ? { min: Math.min(...vals), max: Math.max(...vals) } : null;
  }
  return rows.map((r) => {
    const out: Scaled = { date: r.date_iso };
    for (const p of params) {
      const v = r[p];
      const b = bounds[p];
      if (typeof v !== "number" || !b) {
        out[p] = null;
        out[`${p}Raw`] = null;
        continue;
      }
      const scaled = b.max === b.min ? 50 : ((v - b.min) / (b.max - b.min)) * 100;
      out[p] = Math.min(100, Math.max(0, scaled));
      out[`${p}Raw`] = v;
    }
    return out;
  });
}

const linkClass = "text-sm font-semibold text-[var(--neu-accent)] underline-offset-2 hover:underline";

export function OverviewTrends({
  tankId,
  range,
  onRange,
}: {
  tankId: string;
  range: ReadingRange;
  onRange: (r: ReadingRange) => void;
}) {
  const { data } = useQuery({
    queryKey: ["readings", tankId],
    queryFn: () => readingsRepo.listByTank(tankId),
    enabled: !!tankId,
  });
  const units = useUnits();
  const all = data ?? [];
  const inRange = [...(filterByRange(all, range, new Date()) as unknown as Row[])]
    .filter((r) => OVERVIEW_PARAMS.some((p) => typeof r[p] === "number"))
    .sort((x, y) => x.date_iso.localeCompare(y.date_iso));
  const present = OVERVIEW_PARAMS.filter((p) => inRange.some((r) => typeof r[p] === "number"));
  const rows = normalise(inRange, present);
  const latest = (p: string) => {
    const hit = all.find((r) => typeof (r as unknown as Row)[p] === "number");
    return hit ? ((hit as unknown as Row)[p] as number) : null;
  };

  return (
    <Card className="neu-raised neu-slab">
      <CardHeader>
        <CardTitle className="neu-heading">Water Trends</CardTitle>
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
        {!all.length ? (
          <p className="text-[var(--neu-text-muted)]">No water tests yet.</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" stroke="color-mix(in srgb, var(--neu-text) 12%, transparent)" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }}
                  stroke="var(--neu-text-muted)"
                />
                <YAxis hide domain={[0, 100]} />
                <Tooltip
                  formatter={(_v, name, item) => {
                    const p = String(name);
                    const raw = (item.payload as Scaled)[`${p}Raw`];
                    return [typeof raw === "number" ? displayValue(p, raw, units) : "–", TREND_LABELS[p] ?? p];
                  }}
                  contentStyle={{
                    background: "var(--neu-surface)",
                    border: "1px solid var(--neu-text-muted)",
                    color: "var(--neu-text)",
                  }}
                />
                {present.map((p) => (
                  <Line
                    key={p}
                    type="monotone"
                    dataKey={p}
                    name={p}
                    stroke={paramColor(p)}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="text-xs text-[var(--neu-text-muted)]">Each line is drawn on its own scale; hover for the real value.</p>
        <ul aria-label="Water trends legend" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {OVERVIEW_PARAMS.map((p) => {
            const v = latest(p);
            return (
              <li key={p} className="flex items-center gap-2 text-[var(--neu-text-muted)]">
                <span
                  aria-hidden
                  className="inline-block rounded-full"
                  style={{ width: 8, height: 8, background: paramColor(p) }}
                />
                {TREND_LABELS[p]}
                <span className="neu-data text-[var(--neu-text)]">{v == null ? "–" : displayValue(p, v, units)}</span>
              </li>
            );
          })}
        </ul>
        <Link to={`/tank/${tankId}/test`} className={linkClass}>
          All water tests
        </Link>
      </CardContent>
    </Card>
  );
}

export function AdhocTests({ tankId }: { tankId: string }) {
  const { data } = useQuery({
    queryKey: ["readings", tankId],
    queryFn: () => readingsRepo.listByTank(tankId),
    enabled: !!tankId,
  });
  const { profile } = useWaterProfile(tankId);
  const units = useUnits();
  const all = data ?? [];
  const params = paramsOfTier(profile, "adhoc");
  const lastOf = (p: ProfileParam) => all.find((r) => typeof r[p] === "number");
  const logged = params.filter((p) => lastOf(p));
  const missing = params.filter((p) => !lastOf(p)).slice(0, 4);

  return (
    <Card className="neu-raised neu-slab">
      <CardHeader>
        <CardTitle className="neu-heading">Ad-Hoc &amp; Monthly Tests</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <ul className="space-y-1 text-sm">
          {logged.map((p) => {
            const r = lastOf(p);
            return (
              <li key={p} className="flex items-baseline justify-between gap-3">
                <span className="text-[var(--neu-text)]">{PARAM_INFO[p].label}</span>
                <span>
                  <span className="neu-data text-[var(--neu-text)]">
                    {r ? displayValue(p, r[p] as number, units) : null} {unitOf(p, units)}
                  </span>
                  <span className="ml-2 text-xs text-[var(--neu-text-muted)]">{r?.date_iso}</span>
                </span>
              </li>
            );
          })}
          {missing.map((p) => (
            <li key={p} className="flex items-baseline justify-between gap-3">
              <span className="text-[var(--neu-text)]">{PARAM_INFO[p].label}</span>
              <span className="text-xs text-[var(--neu-text-muted)]">Not logged yet</span>
            </li>
          ))}
        </ul>
        <Link to={`/tank/${tankId}/test`} className={linkClass}>
          + Add a test
        </Link>
      </CardContent>
    </Card>
  );
}
