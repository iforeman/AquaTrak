import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { compound } from "../../lib/fertiliser";

interface CompositionPieProps {
  formula: string;
}

const STEPS = 10;
const opacityFor = (i: number, total: number) =>
  total <= 1 ? 1 : 1 - 0.7 * (i / STEPS);

const CompositionPie = ({ formula }: CompositionPieProps) => {
  const c = compound(formula);
  const slices = Object.entries(c.composition).map(([name, value]) => ({
    name,
    value,
  }));

  return (
    <div className="neu-pressed rounded-[28px] p-4 w-full">
      <h2 className="mb-3 text-sm font-semibold text-[var(--neu-text)]">
        {formula} composition
      </h2>

      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              outerRadius="70%"
              label={({ name, value }) =>
                `${name} ${Number(value).toFixed(1)}%`
              }
              labelLine={false}
            >
              {slices.map((_, i) => (
                <Cell
                  key={i}
                  fill="var(--neu-accent-ink)"
                  fillOpacity={opacityFor(i, slices.length)}
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, name) => [`${Number(value).toFixed(1)}%`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {slices.map((s, i) => (
          <span key={s.name} className="neu-chip text-xs">
            <span
              className="mr-1 inline-block h-2 w-2 rounded-full align-middle"
              style={{
                background: "var(--neu-accent-ink)",
                opacity: opacityFor(i, slices.length),
              }}
            />
            {s.name} {Number(s.value).toFixed(1)}%
          </span>
        ))}
      </div>
    </div>
  );
};

export default CompositionPie;
