import { useUnits } from "../hooks/useUnits";
import { formatLength } from "../lib/units";
import { layout, type LayoutFishInput, type LaidOutFish, type Zone } from "../lib/tankLayout";

export interface TankViewProps {
  tank: { width_cm: number; height_cm: number };
  stock: LayoutFishInput[];
}

const ZONE_FILL: Record<Zone, string> = { top: "#38bdf8", mid: "#34d399", bottom: "#a3a3a3" };
const ZONE_LABEL: Record<Zone, string> = { top: "Top", mid: "Middle", bottom: "Bottom" };

function band(zone: Zone, m: number, H: number): { y: number; h: number } {
  if (zone === "top") return { y: m, h: H / 3 };
  if (zone === "mid") return { y: m + H / 3, h: H / 3 };
  return { y: m + (2 * H) / 3, h: H / 3 };
}

export function TankView({ tank, stock }: TankViewProps) {
  const { length } = useUnits();
  const W = Math.max(0, Number(tank.width_cm) || 0);
  const H = Math.max(0, Number(tank.height_cm) || 0);
  const { fish, warnings, more } = layout(tank, stock, (cm) => formatLength(cm, length));

  const m = Math.max(4, Math.max(W, H) * 0.14);
  const fs = m * 0.7; // label font, relative to the viewBox so it scales with it
  const gutter = fs * 4.2;
  const vbW = W + m + gutter;
  const vbH = H + m * 2;

  const marker = (f: LaidOutFish) => {
    const rx = Math.min(Math.max(f.len / 2, 0.4), W * 0.48);
    const ry = Math.min(Math.max(f.len * 0.18, 0.3), H / 6);
    return { rx, ry };
  };

  const zoned: Record<Zone, LaidOutFish[]> = { top: [], mid: [], bottom: [] };
  fish.forEach((f) => zoned[f.zone].push(f));

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-56 w-full rounded-lg bg-[var(--neu-surface)] ring-1 ring-foreground/10"
        role="img"
        aria-label="Tank layout"
      >
        {(["top", "mid", "bottom"] as Zone[]).map((zone) => {
          const b = band(zone, m, H);
          return (
            <g key={zone}>
              <rect
                x={m}
                y={b.y}
                width={W}
                height={b.h}
                fill={ZONE_FILL[zone]}
                fillOpacity={0.12}
                stroke={ZONE_FILL[zone]}
                strokeOpacity={0.35}
                strokeWidth={fs * 0.05}
              />
              <text
                x={m + W + fs * 0.4}
                y={b.y + b.h / 2}
                fontSize={fs * 0.8}
                dominantBaseline="middle"
                textAnchor="start"
                fill={ZONE_FILL[zone]}
                opacity={0.9}
              >
                {ZONE_LABEL[zone]}
              </text>
            </g>
          );
        })}

        {fish.map((f, i) => {
          const { rx, ry } = marker(f);
          const cx = m + f.x;
          const cy = m + f.y;
          return (
            <g key={`${f.name}-${i}`}>
              <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={ZONE_FILL[f.zone]} opacity={0.85}>
                <title>{`${f.name} · ${formatLength(f.len, length)}`}</title>
              </ellipse>
            </g>
          );
        })}

        <rect
          x={m}
          y={m}
          width={W}
          height={H}
          fill="none"
          style={{ stroke: "var(--neu-text)" }}
          strokeWidth={fs * 0.1}
        />

        <text x={m + W / 2} y={m + H + m * 0.65} fontSize={fs} textAnchor="middle" style={{ fill: "var(--neu-text)" }}>
          {formatLength(W, length)}
        </text>
        <text
          x={m * 0.35}
          y={m + H / 2}
          fontSize={fs}
          textAnchor="middle"
          dominantBaseline="middle"
          style={{ fill: "var(--neu-text)" }}
          transform={`rotate(-90 ${m * 0.35} ${m + H / 2})`}
        >
          {formatLength(H, length)}
        </text>

        {more > 0 && (
          <text x={m + W - fs * 0.3} y={m + H - fs * 0.3} fontSize={fs} textAnchor="end" style={{ fill: "var(--neu-warn)" }}>
            {`+${more} more`}
          </text>
        )}
      </svg>

      <ul
        aria-label="Fish by zone"
        className="mt-3 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-3"
      >
        {(["top", "mid", "bottom"] as Zone[]).map((zone) => {
          const names = zoned[zone].filter((f) => f.label).map((f) => f.name);
          if (names.length === 0) return null;
          return (
            <li key={zone} style={{ color: "var(--neu-text)" }}>
              <span
                aria-hidden
                className="inline-block rounded-full"
                style={{
                  width: 10,
                  height: 10,
                  background: ZONE_FILL[zone],
                  verticalAlign: "middle",
                }}
              />
              <span className="ml-1.5 font-bold">{ZONE_LABEL[zone]}</span>
              <span className="ml-1">{names.join(", ")}</span>
            </li>
          );
        })}
      </ul>

      {warnings.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--neu-warn)]">
          {warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default TankView;
