import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { byCategory, type BudgetRow } from "../../lib/budget";
import { formatMoney, useMoney } from "../../lib/money";

const COLORS = [
  "var(--neu-accent)",
  "var(--neu-ok)",
  "var(--neu-warn)",
  "var(--neu-bad)",
  "var(--neu-text-muted)",
];

const BudgetCategories = ({ rows }: { rows: BudgetRow[] }) => {
  const { currency } = useMoney();
  const cats = byCategory(rows);

  if (cats.length === 0) {
    return <p className="text-[var(--neu-text-muted)]">No expenses yet.</p>;
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="neu-pressed p-3">
        <table role="grid" aria-label="Expenses by category" className="dense-table w-full table-fixed text-sm">
          <colgroup>
            <col style={{ width: "auto" }} />
            <col style={{ width: "35%" }} />
          </colgroup>
          <thead>
            <tr>
              <th className="p-2 text-left text-xs uppercase text-[var(--neu-text-muted)]">
                Categories
              </th>
              <th className="p-2 text-right text-xs uppercase text-[var(--neu-text-muted)]">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c.name}>
                <td className="p-2 truncate" title={c.name}>{c.name}</td>
                <td className="p-2 text-right tabular-nums whitespace-nowrap">{formatMoney(c.total, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="neu-pressed p-3">
        <div className="mb-2 text-sm font-semibold text-[var(--neu-text)]">
          Distribution by category (%)
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie data={cats} dataKey="total" nameKey="name" outerRadius="70%" label>
              {cats.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default BudgetCategories;
