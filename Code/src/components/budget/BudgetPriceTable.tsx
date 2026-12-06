import { useState } from "react";
import { priceTable, type BudgetRow } from "../../lib/budget";
import { formatMoney, useMoney } from "../../lib/money";

type Mode = "expense" | "income";

const HEADERS = [
  "Name",
  "Quantity",
  "Mini price",
  "Maxi price",
  "Avg. price",
  "Total",
];

const BudgetPriceTable = ({ rows, line }: { rows: BudgetRow[]; line: string }) => {
  const { currency } = useMoney();
  const [mode, setMode] = useState<Mode>("expense");
  const table = priceTable(rows, line, mode);

  return (
    <div className="space-y-4">
      <div className="neu-pressed p-4">
        {table.length === 0 ? (
          <p className="text-sm text-[var(--neu-text-muted)]">Nothing recorded yet.</p>
        ) : (
          <table
            role="grid"
            aria-label={mode === "expense" ? "Purchases" : "Sales"}
            className="dense-table w-full table-fixed text-sm"
            style={{ minWidth: "36rem" }}
          >
            <colgroup>
              {["auto", "10%", "14%", "14%", "14%", "16%"].map((w, i) => (
                <col key={i} style={{ width: w }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {HEADERS.map((h) => (
                  <th
                    key={h}
                    className="p-2 text-xs uppercase text-[var(--neu-text-muted)]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.map((r) => (
                <tr key={r.name}>
                  <td className="p-2 truncate" title={r.name}>{r.name}</td>
                  <td className="p-2 text-right tabular-nums whitespace-nowrap">{r.quantity}</td>
                  <td className="p-2 text-right tabular-nums whitespace-nowrap">{formatMoney(r.min, currency)}</td>
                  <td className="p-2 text-right tabular-nums whitespace-nowrap">{formatMoney(r.max, currency)}</td>
                  <td className="p-2 text-right tabular-nums whitespace-nowrap">{formatMoney(r.avg, currency)}</td>
                  <td className="p-2 text-right tabular-nums whitespace-nowrap">{formatMoney(r.total, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="neu-pressed mx-auto flex max-w-xs items-center justify-center gap-6 p-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="price-mode"
            checked={mode === "expense"}
            onChange={() => setMode("expense")}
          />
          Purchase
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="price-mode"
            checked={mode === "income"}
            onChange={() => setMode("income")}
          />
          Sale
        </label>
      </div>
    </div>
  );
};

export default BudgetPriceTable;
