import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  CHART_METHODS,
  METHOD_PARAMS,
  PARAM_ELEMENTS,
  type Element,
} from "../../lib/fertiliserData";

interface MethodChartProps {
  element: Element;
  current: number | null;
}

const rangeRows = (element: Element) =>
  CHART_METHODS.flatMap(({ method, label }) => {
    const band = METHOD_PARAMS[element]?.[method];
    if (!band) return [];
    const low = band[1];
    const high = band[2];
    return [{ name: label, base: low, span: Math.max(0, high - low) }];
  });

const MethodChart = ({ element, current }: MethodChartProps) => {
  if (!PARAM_ELEMENTS.includes(element)) return null;

  const rows = rangeRows(element);
  const upper = Math.max(...rows.map((r) => r.base + r.span), 1);

  return (
    <div className="neu-pressed rounded-[28px] p-4 w-full">
      <h2 className="mb-3 text-sm font-semibold text-[var(--neu-text)]">
        {element}: method ranges
      </h2>

      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={rows}
            margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
          >
            <CartesianGrid
              horizontal
              stroke="var(--neu-shadow)"
              strokeDasharray="3 3"
            />
            <XAxis
              type="number"
              domain={[0, upper]}
              tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }}
              label={{
                value: "ppm",
                position: "insideBottom",
                offset: -2,
                fill: "var(--neu-text-muted)",
              }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={72}
              tick={{ fill: "var(--neu-text-muted)", fontSize: 12 }}
            />
            <Bar dataKey="base" stackId="range" fill="transparent" />
            <Bar
              dataKey="span"
              stackId="range"
              barSize={14}
              radius={[2, 2, 2, 2]}
              fill="var(--neu-accent-ink)"
            />
            {current != null && (
              <ReferenceLine
                x={current}
                stroke="var(--neu-warn)"
                strokeWidth={2}
                ifOverflow="extendDomain"
                label={{
                  value: "This dose",
                  position: "top",
                  fill: "var(--neu-warn)",
                }}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {CHART_METHODS.map(({ method, label }) => (
          <span key={method} className="neu-chip text-xs">
            {label}
          </span>
        ))}
      </div>
    </div>
  );
};

export default MethodChart;
