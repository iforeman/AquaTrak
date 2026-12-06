import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTanks } from "../../hooks/useTanks";
import { useMoney, formatDate, formatMoney } from "../../lib/money";
import { budgetRepo } from "../../lib/repos/budget";
import { rowTotal, type BudgetRow } from "../../lib/budget";
import { askConfirm, showMessage } from "../../lib/confirm";
import { Button } from "../ui/button";
import { InfoTip } from "../ui/infoTip";
import BudgetEntryForm from "./BudgetEntryForm";

const HEADERS = ["Date", "Item", "Category", "Aquarium", "Quantity", "Total", ""];

const BudgetEntries = ({ kind, rows }: { kind: "expense" | "income"; rows: BudgetRow[] }) => {
  const queryClient = useQueryClient();
  const { currency } = useMoney();
  const { data: tanks } = useTanks();
  const [busy, setBusy] = useState(false);

  const lines = rows
    .filter((r) => r.kind === kind)
    .sort((a, b) => b.dateIso.localeCompare(a.dateIso));

  const tankName = (r: BudgetRow): string =>
    r.tankId == null
      ? "All tanks"
      : (tanks?.find((t) => t.id === r.tankId)?.name ?? r.tankId);

  const handleRemove = async (id: number, label: string) => {
    if (!(await askConfirm(`Delete "${label}"? This cannot be undone.`))) return;
    setBusy(true);
    try {
      await budgetRepo.removeEntry(id);
      await queryClient.invalidateQueries({ queryKey: ["budget"] });
    } catch (e) {
      await showMessage(`Could not delete the entry: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="neu-pressed rounded-[28px] p-2 overflow-x-auto">
        <table
          role="grid"
          aria-label={`${kind} entries`}
          className="dense-table w-full table-fixed text-sm"
          style={{ minWidth: "48rem" }}
        >
          <colgroup>
            {["11%", "auto", "14%", "15%", "8%", "12%", "9%"].map((w, i) => (
              <col key={i} style={{ width: w }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {HEADERS.map((h) => (
                <th
                  key={h}
                  className="p-2 text-xs uppercase text-[var(--neu-text-muted)] text-left"
                >
                  {h}
                  {h === "" && (
                    <InfoTip label="About this column:" text="Delete removes an entry you added on this screen. — means the row comes from your stock, plants, equipment or supplies; change or remove it there." />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((r, i) => {
              const rid = r.id;
              return (
                <tr key={`${rid ?? "row"}-${i}`} className="[&>td]:py-1!">
                  <td className="p-2 whitespace-nowrap">{r.dateIso ? formatDate(r.dateIso) : "–"}</td>
                  <td className="p-2 truncate" title={r.label}>{r.label}</td>
                  <td className="p-2 truncate" title={r.category}>{r.category}</td>
                  <td className="p-2 truncate" title={tankName(r)}>{tankName(r)}</td>
                  <td className="p-2 text-right tabular-nums whitespace-nowrap">{r.quantity}</td>
                  <td className="p-2 text-right tabular-nums whitespace-nowrap">{formatMoney(rowTotal(r), currency)}</td>
                  <td className="p-2 text-right whitespace-nowrap">
                    {rid != null ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={busy}
                        aria-label={`Delete ${r.label}`}
                        onClick={() => handleRemove(rid, r.label)}
                      >
                        Delete
                      </Button>
                    ) : (
                      <span className="text-[var(--neu-text-muted)]" aria-hidden>
                        —
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {lines.length === 0 && (
              <tr>
                <td colSpan={HEADERS.length} className="p-4 text-center text-[var(--neu-text-muted)]">
                  No {kind} yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <BudgetEntryForm kind={kind} />
    </div>
  );
};

export default BudgetEntries;
