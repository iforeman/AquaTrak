import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { equipmentRepo } from "../../lib/repos/equipment";
import { electricity, POWER_GROUPS, type PowerItem } from "../../lib/budget";
import { formatMoney, useMoney } from "../../lib/money";

const BudgetElectricity = ({ tankId }: { tankId: string | null }) => {
  const { currency, kwhPrice } = useMoney();
  const { data: all } = useQuery({
    queryKey: ["equipment", tankId ?? "all"],
    queryFn: () => (tankId === null ? equipmentRepo.listAll() : equipmentRepo.listByTank(tankId)),
  });
  const items = useMemo<PowerItem[]>(
    () =>
      (all ?? []).map((e) => ({
        name: e.name,
        category: e.category,
        watts: e.watts,
        hours_per_day: e.hours_per_day,
        qty: e.qty,
        is_archived: e.is_archived,
      })),
    [all],
  );
  const [group, setGroup] = useState<string>("Filters");

  const results = useMemo(() => electricity(items, kwhPrice), [items, kwhPrice]);
  const byName = new Map(results.map((g) => [g.group, g]));
  const totalKwh = results.reduce((s, g) => s + g.kwhDay, 0);
  const totalCost = results.reduce((s, g) => s + g.costDay, 0);
  const chosen = byName.get(group);

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-[20rem_1fr]">
        <div className="neu-pressed p-3">
          {POWER_GROUPS.map((g) => {
            const res = byName.get(g.name);
            const kwhDay = res?.kwhDay ?? 0;
            const costDay = res?.costDay ?? 0;
            return (
              <label
                key={g.name}
                className="flex cursor-pointer items-center justify-between gap-2 py-1 text-sm"
              >
                <input
                  type="radio"
                  name="power-group"
                  value={g.name}
                  checked={group === g.name}
                  onChange={() => setGroup(g.name)}
                />
                <span className="text-[var(--neu-text)]">{g.name}</span>
                <span className="tabular-nums text-[var(--neu-text-muted)]">
                  {kwhDay.toFixed(2)} kWh · {formatMoney(costDay, currency)}
                </span>
              </label>
            );
          })}
          <div className="mt-2 flex items-center justify-between border-t border-[var(--neu-shadow)] pt-2 font-bold">
            <span>Totals</span>
            <span className="tabular-nums">
              {totalKwh.toFixed(2)} kWh · {formatMoney(totalCost, currency)}
            </span>
          </div>
        </div>

        <div className="neu-pressed p-3">
          <table
            role="grid"
            aria-label={`${group} running cost`}
            className="dense-table w-full table-fixed text-sm"
          >
            <colgroup>
              {["auto", "18%", "20%", "22%"].map((w, i) => (
                <col key={i} style={{ width: w }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th className="p-2 text-left text-xs uppercase text-[var(--neu-text-muted)]">
                  Model
                </th>
                <th className="p-2 text-right text-xs uppercase text-[var(--neu-text-muted)]">
                  Quantity
                </th>
                <th className="p-2 text-right text-xs uppercase text-[var(--neu-text-muted)]">
                  kWh/day
                </th>
                <th className="p-2 text-right text-xs uppercase text-[var(--neu-text-muted)]">
                  Cost/day
                </th>
              </tr>
            </thead>
            <tbody>
              {chosen && chosen.rows.length > 0
                ? chosen.rows.map((r, i) => (
                    <tr key={`${r.model}-${i}`}>
                      <td className="p-2 truncate" title={r.model}>{r.model}</td>
                      <td className="p-2 text-right tabular-nums whitespace-nowrap">{r.quantity}</td>
                      {r.unknownPower ? (
                        <td
                          colSpan={2}
                          className="p-2 text-right text-[var(--neu-text-muted)]"
                        >
                          no power data
                        </td>
                      ) : (
                        <>
                          <td className="p-2 text-right tabular-nums whitespace-nowrap">{r.kwhDay.toFixed(2)}</td>
                          <td className="p-2 text-right tabular-nums whitespace-nowrap">{formatMoney(r.costDay, currency)}</td>
                        </>
                      )}
                    </tr>
                  ))
                : [
                    <tr key="empty">
                      <td
                        colSpan={4}
                        className="p-4 text-center text-[var(--neu-text-muted)]"
                      >
                        No equipment in this group.
                      </td>
                    </tr>,
                  ]}
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-4 text-xs text-[var(--neu-text-muted)]">
        Estimated from each item&apos;s watts and hours per day. Set your electricity price in
        Settings.
      </p>
    </div>
  );
};

export default BudgetElectricity;
