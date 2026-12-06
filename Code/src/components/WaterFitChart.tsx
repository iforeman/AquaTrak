import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Cell,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import { fitRows } from "../lib/waterFit";

export interface WaterFitSpecies {
  name: string;
  phMin: number | null;
  phMax: number | null;
  tempMinC: number | null;
  tempMaxC: number | null;
}

export interface WaterFitReading {
  ph: number | null;
  temperature: number | null;
}

interface WaterFitChartProps {
  species: WaterFitSpecies[];
  latest: WaterFitReading | null;
  average: WaterFitReading | null;
}

const FIT_COLOR = "var(--neu-accent-ink)";
const OUT_COLOR = "var(--neu-bad)";

interface BarRow {
  name: string;
  base: number;
  span: number;
  fits: boolean;
}

const toRows = (
  species: WaterFitSpecies[],
  value: number | null,
  minKey: "phMin" | "tempMinC",
  maxKey: "phMax" | "tempMaxC",
): { rows: BarRow[]; out: string[] } => {
  const fit = fitRows(
    species.map((s) => ({ name: s.name, min: s[minKey], max: s[maxKey] })),
    value,
  );
  const rows: BarRow[] = fit.map((r) => ({
    name: r.name,
    base: r.min,
    span: Math.max(0, r.max - r.min),
    fits: r.fits,
  }));
  return { rows, out: fit.filter((r) => !r.fits).map((r) => r.name) };
};

const FitChart = ({
  title,
  rows,
  out,
  value,
}: {
  title: string;
  rows: BarRow[];
  out: string[];
  value: number | null;
}) => {
  if (rows.length === 0) {
    return (
      <>
        <p className="text-sm font-medium text-[var(--neu-text)]">{title}</p>
        <p className="text-sm text-[var(--neu-text-muted)]">No ranges to compare.</p>
      </>
    );
  }
  const upper = Math.max(...rows.map((r) => r.base + r.span), 1);
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium text-[var(--neu-text)]">{title}</p>
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={rows}
            margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
          >
            <CartesianGrid vertical stroke="var(--neu-shadow)" strokeDasharray="3 3" />
            <XAxis
              type="number"
              domain={[0, upper]}
              tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={96}
              tick={{ fill: "var(--neu-text-muted)", fontSize: 12 }}
            />
            <Bar dataKey="base" stackId="fit" fill="transparent" />
            <Bar dataKey="span" stackId="fit" barSize={14} radius={[2, 2, 2, 2]}>
              {rows.map((r) => (
                <Cell key={r.name} fill={r.fits ? FIT_COLOR : OUT_COLOR} />
              ))}
            </Bar>
            {value != null && (
              <ReferenceLine
                x={value}
                stroke="var(--neu-accent)"
                strokeWidth={2}
                ifOverflow="extendDomain"
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {out.length > 0 && (
        <p className="text-xs text-[var(--neu-text-muted)]">
          Outside the range: {out.join(", ")}
        </p>
      )}
    </div>
  );
};

const WaterFitChart = ({ species, latest, average }: WaterFitChartProps) => {
  const [mode, setMode] = useState<"latest" | "average">("latest");
  const reading = mode === "latest" ? latest : average;

  const ph = toRows(species, reading?.ph ?? null, "phMin", "phMax");
  const temp = toRows(species, reading?.temperature ?? null, "tempMinC", "tempMaxC");

  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      <div className="col-span-full flex justify-end">
        <div
          role="group"
          aria-label="Reading source"
          className="neu-inset inline-flex rounded-full p-1"
        >
          {(["latest", "average"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`neu-btn rounded-full px-3 py-1 text-sm ${
                mode === m
                  ? "neu-pressed text-[var(--neu-accent-ink)]"
                  : "text-[var(--neu-text-muted)]"
              }`}
            >
              {m === "latest" ? "Latest" : "Average"}
            </button>
          ))}
        </div>
      </div>
      <div className="min-w-0">
        <FitChart title="pH" rows={ph.rows} out={ph.out} value={reading?.ph ?? null} />
      </div>
      <div className="min-w-0">
        <FitChart
          title="Temperature (°C)"
          rows={temp.rows}
          out={temp.out}
          value={reading?.temperature ?? null}
        />
      </div>
    </div>
  );
};

export default WaterFitChart;
