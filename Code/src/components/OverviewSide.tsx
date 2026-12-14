import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { LevelBadge } from "./ui/levelBadge";
import { filterByRange } from "../lib/readingRange";
import type { ReadingAssessment } from "../lib/waterGuide";
import type { WaterReading } from "../lib/types";

const PARAMS = [
  { key: "temperature", param: "Temperature", label: "Temperature", unit: "°C" },
  { key: "ph", param: "pH", label: "pH", unit: "" },
  { key: "ammonia", param: "Ammonia", label: "Ammonia", unit: "ppm" },
  { key: "nitrite", param: "Nitrite", label: "Nitrite", unit: "ppm" },
  { key: "nitrate", param: "Nitrate", label: "Nitrate", unit: "ppm" },
  { key: "kh", param: "KH", label: "KH", unit: "°dH" },
  { key: "gh", param: "GH", label: "GH", unit: "°dH" },
] as const;

export function WaterParamsCard({ reading, assessments }: {
  reading: Partial<WaterReading> | null | undefined;
  assessments: ReadingAssessment[];
}) {
  const rows = PARAMS.flatMap((p) => {
    const value = reading?.[p.key];
    return value == null ? [] : [{ ...p, value }];
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Water parameters</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-[var(--neu-text-muted)]">No readings yet.</p>
        ) : (
          <table className="dense-table w-full">
            <thead>
              <tr>
                <th className="text-left">Parameter</th>
                <th className="text-right">Now</th>
                <th className="text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td>{r.label}</td>
                  <td className="neu-data text-right">{`${r.value}${r.unit ? ` ${r.unit}` : ""}`}</td>
                  <td className="text-right">
                    <LevelBadge level={assessments.find((a) => a.param.toLowerCase() === r.param.toLowerCase())?.level ?? "safe"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

export function TempWeekCard({ readings }: { readings: Pick<WaterReading, "date_iso" | "temperature">[] }) {
  const points = filterByRange(readings, "week", new Date())
    .filter((r) => r.temperature != null)
    .sort((a, b) => new Date(a.date_iso).getTime() - new Date(b.date_iso).getTime())
    .map((r) => ({ date: r.date_iso.slice(5, 10), temperature: r.temperature }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Temperature · 7 days</CardTitle>
      </CardHeader>
      <CardContent>
        {points.length < 2 ? (
          <p className="text-[var(--neu-text-muted)]">Not enough readings this week.</p>
        ) : (
          <div className="h-[140px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--neu-text-muted)" strokeOpacity={0.2} />
                <XAxis dataKey="date" tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }} />
                <YAxis width={32} domain={["dataMin - 1", "dataMax + 1"]} tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }} />
                <Line
                  dataKey="temperature"
                  stroke="var(--neu-text)"
                  strokeWidth={2}
                  dot={{ fill: "var(--neu-card)", stroke: "var(--neu-text)", r: 3 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function StockingCard({ ratio, current, max, stock, bottleneck }: {
  ratio: number;
  current: number;
  max: number;
  stock: { species: string; qty: number }[];
  bottleneck?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Stocking</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex justify-between gap-3">
          <span>Bioload</span>
          <span className="neu-data">{`${Math.round(current)} / ${Math.round(max)} · ${Math.round(ratio * 100)} %`}</span>
        </div>
        <div className="neu-pressed h-[9px] rounded-full overflow-hidden">
          <div
            data-bioload-fill
            className={`h-full ${ratio >= 0.9 ? "bg-[var(--neu-warn)]" : "bg-[var(--neu-accent)]"}`}
            style={{ width: `${Math.min(100, ratio * 100)}%` }}
          />
        </div>
        {stock.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {stock.map((s, i) => (
              <span key={i} className="neu-chip">{`${s.species} ×${s.qty}`}</span>
            ))}
          </div>
        )}
        {bottleneck && (
          <p className="rounded-[7px] px-3 py-2.5 bg-[var(--neu-warn-tint,var(--neu-hover))]">{bottleneck}</p>
        )}
      </CardContent>
    </Card>
  );
}
