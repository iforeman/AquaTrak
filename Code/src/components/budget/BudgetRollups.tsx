import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { byMonth, byYear, bySupplier, type BudgetRow } from "../../lib/budget";
import { formatMoney, useMoney } from "../../lib/money";

type Mode = "month" | "year" | "supplier";

const MODES: { key: Mode; label: string }[] = [
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
  { key: "supplier", label: "Supplier" },
];

interface BudgetRollupsProps {
  rows: BudgetRow[];
  suppliers: { id: number; name: string }[];
  initialMode?: Mode;
}

const EmptyCell = ({ cols }: { cols: number }) => (
  <tr>
    <td colSpan={cols} className="p-4 text-center text-[var(--neu-text-muted)]">
      No rows yet.
    </td>
  </tr>
);

const BudgetRollups = ({
  rows,
  suppliers,
  initialMode = "month",
}: BudgetRollupsProps) => {
  const { currency } = useMoney();
  const [mode, setMode] = useState<Mode>(initialMode);

  const months = byMonth(rows);
  const years = byYear(rows);
  const bySuppliers = bySupplier(rows, suppliers);

  const hasChart = mode === "month" || mode === "year";
  const chartData: { label: string; total: number }[] =
    mode === "month"
      ? months.map((m) => ({ label: m.month, total: m.total }))
      : years.map((y) => ({ label: y.year, total: y.total }));
  const title = mode === "supplier" ? "Supplier" : mode === "year" ? "Year" : "Month";

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Budget totals" className="neu-inset flex gap-2 p-2">
        {MODES.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            data-active={mode === key ? "true" : undefined}
            className="neu-btn flex-1 text-sm"
            onClick={() => setMode(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {hasChart && chartData.length > 0 && (
        <div className="neu-pressed rounded-[28px] p-4 w-full">
          <div className="mb-2 text-sm font-semibold text-[var(--neu-text)]">
            Totals by {title.toLowerCase()}
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
              >
                <CartesianGrid vertical stroke="var(--neu-shadow)" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }} />
                <YAxis
                  tick={{ fill: "var(--neu-text-muted)", fontSize: 11 }}
                  tickFormatter={(v) => formatMoney(v, currency)}
                />
                <Bar dataKey="total" barSize={18} radius={[2, 2, 0, 0]} fill="var(--neu-accent-ink)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="neu-pressed rounded-[28px] p-2">
        <table role="grid" aria-label={`${title} totals`} className="dense-table w-full table-fixed text-sm">
          <colgroup>
            {(mode === "supplier" ? ["auto", "15%", "25%"] : ["auto", "30%"]).map((w, i) => (
              <col key={i} style={{ width: w }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="p-2 text-left text-xs uppercase text-[var(--neu-text-muted)]">
                {title}
              </th>
              {mode === "supplier" && (
                <th className="p-2 text-right text-xs uppercase text-[var(--neu-text-muted)]">
                  Rows
                </th>
              )}
              <th className="p-2 text-right text-xs uppercase text-[var(--neu-text-muted)]">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {mode === "supplier"
              ? bySuppliers.length === 0
                ? <EmptyCell cols={3} />
                : bySuppliers.map((s) => (
                    <tr key={s.supplier}>
                      <td className="p-2 truncate" title={s.supplier}>{s.supplier}</td>
                      <td className="p-2 text-right tabular-nums whitespace-nowrap">{s.count}</td>
                      <td className="p-2 text-right tabular-nums whitespace-nowrap">
                        {formatMoney(s.total, currency)}
                      </td>
                    </tr>
                  ))
              : mode === "year"
                ? years.length === 0
                  ? <EmptyCell cols={2} />
                  : years.map((y) => (
                      <tr key={y.year}>
                        <td className="p-2">{y.year}</td>
                        <td className="p-2 text-right tabular-nums whitespace-nowrap">
                          {formatMoney(y.total, currency)}
                        </td>
                      </tr>
                    ))
                : months.length === 0
                  ? <EmptyCell cols={2} />
                  : months.map((m) => (
                      <tr key={m.month}>
                        <td className="p-2">{m.month}</td>
                        <td className="p-2 text-right tabular-nums whitespace-nowrap">
                          {formatMoney(m.total, currency)}
                        </td>
                      </tr>
                    ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default BudgetRollups;
