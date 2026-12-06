import { trendOf } from '../../lib/waterRanges';
import { targetStatus, yDomain } from '../../lib/waterProfile';
import { fmt, trendText, trendValues, type TrendPoint } from './trendSeries';

const W = 240;
const H = 64;

export function sparkGeometry(points: readonly TrendPoint[], band: { min: number | null; max: number | null }) {
  const vs = points.map((p) => p.v);
  const [lo, hi] = yDomain(vs, band.min, band.max);
  const y = (v: number) => Math.round((H - ((v - lo) / (hi - lo)) * H) * 10) / 10;
  const n = points.length;
  const x = (i: number) => (n < 2 ? W / 2 : Math.round((i / (n - 1)) * W * 10) / 10);
  const raw = points.map((p, i) => ({ x: x(i), y: y(p.v) }));
  const trend = (trendValues(points, 'avg') ?? []).map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  let rect: { y: number; h: number } | null = null;
  if (band.min != null || band.max != null) {
    const top = y(band.max ?? hi);
    const bottom = y(band.min ?? lo);
    rect = { y: Math.min(top, bottom - 2), h: Math.max(bottom - top, 2) };
  }
  return { rect, raw, trend, domain: [lo, hi] as [number, number] };
}

export function TrendCard({
  label,
  unit,
  points,
  band,
  color = 'var(--neu-accent)',
  onOpen,
}: {
  label: string;
  unit: string;
  points: readonly TrendPoint[];
  band: { min: number | null; max: number | null };
  color?: string;
  onOpen: () => void;
}) {
  const last = points[points.length - 1];
  const trend = trendText(trendOf(points.map((p) => p.v)));
  const st = last ? targetStatus(band, last.v) : null;
  const g = sparkGeometry(points, band);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${label} trend, open details`}
      data-status={st ?? 'none'}
      style={{
        ['--trend' as string]: color,
        ['--neu-raised-bg' as string]:
          'linear-gradient(180deg, color-mix(in srgb, var(--trend) 13%, var(--neu-card)) 0%, var(--neu-card) 75%)',
      }}
      className="neu-raised relative flex w-full flex-col gap-2 overflow-hidden rounded-2xl p-3 pt-4 text-left hover:shadow-[var(--neu-pressed-sm)]"
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[var(--trend)]" />
      <div className="flex w-full items-baseline gap-2">
        <span aria-hidden className="size-2.5 shrink-0 self-center rounded-full bg-[var(--trend)]" />
        <span className="font-semibold text-[var(--neu-text)]">
          {label}:{' '}
          <span
            className={`tabular-nums ${st === 'low' || st === 'high' ? 'text-[var(--neu-warn)]' : ''}`}
          >
            {last ? `${fmt(last.v)}${unit ? ` ${unit}` : ''}` : '—'}
          </span>
        </span>
        {trend ? (
          <span className="ml-auto rounded-full bg-[var(--neu-bg)] px-2 py-0.5 text-xs text-[var(--neu-text-muted)] shadow-[var(--neu-pressed-sm)]">
            {trend}
          </span>
        ) : null}
      </div>
      {points.length ? (
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-16 w-full" role="img" aria-label={`${label} sparkline`}>
          {g.rect ? <rect data-band x={0} y={g.rect.y} width={W} height={g.rect.h} fill="color-mix(in srgb, var(--trend) 16%, transparent)" /> : null}
          <polyline
            points={g.raw.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="var(--trend)"
            strokeOpacity={0.3}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          {g.raw.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={1.8} fill="var(--trend)" fillOpacity={0.4} />
          ))}
          <path data-trend d={g.trend} fill="none" stroke="var(--trend)" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
        </svg>
      ) : (
        <p className="py-5 text-center text-xs text-[var(--neu-text-muted)]">No readings in this period.</p>
      )}
    </button>
  );
}

export default TrendCard;
