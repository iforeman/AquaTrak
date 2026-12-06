import { useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { rangeText, summarize, targetStatus, yDomain, type ProfileParam } from '../../lib/waterProfile';
import { TREND_MODES, fmt, trendValues, type TrendMode, type TrendPoint } from './trendSeries';

export interface DetailRow {
  date: string;
  raw: number;
  trend: number | null;
  tags: string[];
}

export function detailRows(points: readonly TrendPoint[], mode: TrendMode): DetailRow[] {
  const line = trendValues(points, mode);
  return points.map((p, i) => ({ date: p.date, raw: p.v, trend: line ? (line[i] ?? null) : null, tags: p.tags }));
}

const STATUS_TEXT = { ok: 'In target range', low: 'Below target (Low)', high: 'Above target (High)' } as const;

export function DetailTip({
  row,
  unit,
  band,
}: {
  row: DetailRow | undefined;
  unit: string;
  band: { min: number | null; max: number | null };
}) {
  if (!row) return null;
  const st = targetStatus(band, row.raw);
  const u = unit ? ` ${unit}` : '';
  return (
    <div className="neu-raised rounded-xl p-2 text-xs" role="tooltip">
      <div className="font-semibold">{row.date}</div>
      <div>Reading: {fmt(row.raw)}{u}</div>
      {row.trend != null ? <div>Trend: {fmt(row.trend)}{u}</div> : null}
      {st ? <div className={st === 'ok' ? 'text-[var(--neu-ok)]' : 'text-[var(--neu-warn)]'}>{STATUS_TEXT[st]}</div> : null}
      {row.tags.length ? <div className="text-[var(--neu-text-muted)]">{row.tags.join(', ')}</div> : null}
    </div>
  );
}

export function TrendDetail({
  param,
  label,
  unit,
  points,
  band,
  tabs,
  onPick,
  onBack,
}: {
  param: ProfileParam;
  label: string;
  unit: string;
  points: readonly TrendPoint[];
  band: { min: number | null; max: number | null };
  tabs: { param: ProfileParam; label: string }[];
  onPick: (p: ProfileParam) => void;
  onBack: () => void;
}) {
  const color = `var(--param-${param}, var(--neu-accent))`;
  const [mode, setMode] = useState<TrendMode>('avg');
  const rows = detailRows(points, mode);
  const sum = summarize(points.map((p) => p.v), band);
  const [lo, hi] = yDomain(points.map((p) => p.v), band.min, band.max);
  const target = rangeText(band.min, band.max);
  const u = unit ? ` ${unit}` : '';
  const stats: [string, string][] = sum
    ? [
        ['Min', `${fmt(sum.min)}${u}`],
        ['Max', `${fmt(sum.max)}${u}`],
        ['Average', `${fmt(sum.avg)}${u}`],
        ['Net change', `${sum.change > 0 ? '+' : ''}${fmt(sum.change)}${u}`],
        ['In target', sum.inRangePct == null ? '—' : `${sum.inRangePct}%`],
      ]
    : [];

  return (
    <section aria-label={`${label} details`} className="neu-pressed space-y-3 rounded-[28px] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="neu-btn text-sm" onClick={onBack}>
          ← Back to All Trends
        </button>
        <h3 className="text-base font-semibold text-[var(--neu-text)]">
          {label}
          {target ? <span className="ml-2 text-sm font-normal text-[var(--neu-text-muted)]">Target {target}{u}</span> : null}
        </h3>
        <div role="radiogroup" aria-label="Trendline" className="ml-auto flex flex-wrap gap-1">
          {TREND_MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              role="radio"
              aria-checked={mode === m.mode}
              onClick={() => setMode(m.mode)}
              className="neu-btn text-xs aria-checked:shadow-[var(--neu-pressed-sm)]"
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div role="tablist" aria-label="Water tests" className="flex flex-wrap gap-1">
        {tabs.map((t) => (
          <button
            key={t.param}
            type="button"
            role="tab"
            aria-selected={t.param === param}
            onClick={() => onPick(t.param)}
            className="neu-btn text-xs aria-selected:shadow-[var(--neu-pressed-sm)]"
          >
            {t.label}
          </button>
        ))}
      </div>

      {sum ? (
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
          {stats.map(([k, v]) => (
            <div key={k} className="neu-raised rounded-xl px-3 py-2">
              <dt className="text-xs text-[var(--neu-text-muted)]">{k}</dt>
              <dd className="font-semibold tabular-nums text-[var(--neu-text)]">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-[var(--neu-text-muted)]">No readings in this period.</p>
      )}

      {rows.length ? (
        <div className="h-[300px] w-full" role="img" aria-label={`${label} chart`}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 12, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid stroke="var(--neu-shadow)" strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--neu-text-muted)' }} />
              <YAxis
                domain={[lo, hi]}
                tickFormatter={(v: number) => fmt(v)}
                tick={{ fontSize: 11, fill: 'var(--neu-text-muted)' }}
                label={unit ? { value: unit, angle: -90, position: 'insideLeft', fontSize: 11 } : undefined}
                width={52}
              />
              {band.min != null || band.max != null ? (
                <ReferenceArea
                  y1={band.min ?? lo}
                  y2={band.max ?? hi}
                  fill={color}
                  fillOpacity={0.14}
                  stroke="none"
                  label={{ value: `Target ${target}${u}`, position: 'insideTopRight', fontSize: 11, fill: 'var(--neu-text-muted)' }}
                />
              ) : null}
              {rows
                .filter((r) => r.tags.length)
                .map((r) => (
                  <ReferenceLine
                    key={`tag-${r.date}`}
                    x={r.date}
                    stroke="var(--neu-text-muted)"
                    strokeDasharray="2 3"
                    label={{ value: r.tags[0], position: 'top', fontSize: 10 }}
                  />
                ))}
              <Tooltip content={({ payload }) => <DetailTip row={payload?.[0]?.payload as DetailRow | undefined} unit={unit} band={band} />} />
              <Line
                type="linear"
                dataKey="raw"
                name="Reading"
                stroke={mode === 'raw' ? color : 'var(--neu-text-muted)'}
                strokeOpacity={mode === 'raw' ? 1 : 0.35}
                strokeWidth={mode === 'raw' ? 2 : 1}
                dot={{ r: 3 }}
                activeDot={{ r: 6 }}
                isAnimationActive={false}
              />
              {mode !== 'raw' ? (
                <Line
                  type="monotone"
                  dataKey="trend"
                  name="Trend"
                  stroke={color}
                  strokeWidth={3}
                  dot={false}
                  isAnimationActive={false}
                />
              ) : null}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : null}
    </section>
  );
}

export default TrendDetail;
