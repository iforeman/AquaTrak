import { Download, FileSpreadsheet, Printer } from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBudgetRows } from "../hooks/useBudget";
import { categoryBudgetsRepo } from "../lib/repos/spending";
import { expenseCategoriesRepo } from "../lib/repos/lookups";
import { rowTotal } from "../lib/budget";
import { budgetProgress, compareMonths, findRecurring, type BudgetProgress } from "../lib/finance/hobby";
import { writeXlsx } from "../lib/finance/xlsx";
import { formatDate, formatMoney, localIsoDate, useMoney } from "../lib/money";
import { showMessage } from "../lib/confirm";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { DenseTable, FluidContainer, PageHeader } from "../components/ui/page";

const LEVEL: Record<BudgetProgress["level"], { token: string; note: string }> = {
  ok: { token: "var(--neu-ok)", note: "" },
  near: { token: "var(--neu-warn)", note: " · nearly used" },
  over: { token: "var(--neu-bad)", note: " · over budget" },
};

const monthBefore = (month: string) => {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
};
const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

const csv = (rows: (string | number)[][]) =>
  rows
    .map((r) => r.map((v) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(","))
    .join("\r\n") + "\r\n";

function download(data: string | Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const Budgets = ({ initialMonth, compareWith }: { initialMonth?: string; compareWith?: string }) => {
  const queryClient = useQueryClient();
  const { currency } = useMoney();
  const [month, setMonth] = useState(() => initialMonth ?? localIsoDate().slice(0, 7));
  const [chosen, setChosen] = useState(compareWith);
  const other = chosen ?? monthBefore(month);

  const rowsQuery = useBudgetRows();
  const categoriesQuery = useQuery({ queryKey: ["expense-categories"], queryFn: () => expenseCategoriesRepo.list() });
  const budgetsQuery = useQuery({ queryKey: ["category-budgets"], queryFn: () => categoryBudgetsRepo.list() });
  const categories = categoriesQuery.data ?? [];
  const budgets = budgetsQuery.data ?? [];
  const queries = [rowsQuery, categoriesQuery, budgetsQuery];
  const ready = queries.every((q) => q.data !== undefined);

  const entries = (rowsQuery.data ?? []).map((r) => ({
    category_id: r.categoryId !== undefined ? r.categoryId : categories.find((c) => c.name === r.category)?.id ?? null,
    date_iso: r.dateIso,
    label: r.label,
    total: rowTotal(r),
    amount: rowTotal(r),
    kind: r.kind,
  }));
  const progress = new Map(budgetProgress(budgets, entries, month).map((p) => [p.category_id, p]));
  const comparison = compareMonths(entries, other, month);
  const recurring = findRecurring(entries);
  const categoryName = (id: number | null) => categories.find((c) => c.id === id)?.name ?? "No category";
  const money = (n: number) => formatMoney(n, currency);

  const save = async (id: number, input: HTMLInputElement) => {
    if (input.validity.badInput) {
      await showMessage("Enter the budget as a number.");
      return;
    }
    const text = input.value.trim();
    const monthly = text === "" ? null : Number(text);
    if (monthly === (budgets.find((b) => b.category_id === id)?.monthly ?? null)) return;
    try {
      await categoryBudgetsRepo.set(id, monthly);
      await queryClient.invalidateQueries({ queryKey: ["category-budgets"] });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "Failed to save the budget");
    }
  };

  const exportRows = (): (string | number)[][] => [
    [`Budgets for ${monthName(month)}`],
    ["Category", "Budget", "Spent", "Left", "Used %"],
    ...categories.flatMap((c) => {
      const p = progress.get(c.id);
      return p ? [[c.name, p.budget, p.spent, p.left, p.pct]] : [];
    }),
    [],
    ["Compare months"],
    ["Category", monthName(other), monthName(month), "Change"],
    ...comparison.map((c) => [categoryName(c.category_id), c.a, c.b, c.change]),
  ];

  const exportFile = async (kind: "csv" | "xlsx") => {
    try {
      if (kind === "csv") download("﻿" + csv(exportRows()), `budgets-${month}.csv`, "text/csv;charset=utf-8");
      else download(writeXlsx(exportRows(), "Budgets"), `budgets-${month}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "Failed to export");
    }
  };

  return (
    <FluidContainer>
      <PageHeader
        title="Budgets"
        info="Set what you mean to spend each month in a category. Leave a field blank for no budget."
        actions={
          <div data-print-hide className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!ready} onClick={() => void exportFile("csv")}>
              <Download size={14} aria-hidden /> Export CSV
            </Button>
            <Button size="sm" variant="outline" disabled={!ready} onClick={() => void exportFile("xlsx")}>
              <FileSpreadsheet size={14} aria-hidden /> Export Excel
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer size={14} aria-hidden /> Print
            </Button>
          </div>
        }
      />
      <div data-print-hide className="flex flex-wrap items-center gap-2">
        <Label htmlFor="budget-month">Month</Label>
        <Input id="budget-month" type="month" className="w-48" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <Label htmlFor="budget-compare">Compare with</Label>
        <Input id="budget-compare" type="month" className="w-48" value={other} onChange={(e) => setChosen(e.target.value || undefined)} />
      </div>

      {queries.some((q) => q.isError) ? (
        <p className="text-sm text-destructive">Failed to load the budgets</p>
      ) : !ready ? (
        <p>Loading budgets…</p>
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">{monthName(month)}</h2>
            <ul className="space-y-2">
              {categories.map((c) => {
                const p = progress.get(c.id);
                const saved = p?.budget ?? "";
                return (
                  <li key={c.id} className="neu-raised grid items-center gap-3 rounded-[12px] p-3 sm:grid-cols-[12rem_9rem_1fr]">
                    <span className="truncate" title={c.name}>{c.name}</span>
                    <Input
                      key={saved}
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="No budget"
                      aria-label={`Monthly budget for ${c.name}`}
                      defaultValue={saved}
                      onBlur={(e) => void save(c.id, e.currentTarget)}
                    />
                    {p && (
                      <span className="block space-y-1">
                        <span
                          role="progressbar"
                          aria-label={c.name}
                          aria-valuenow={p.pct}
                          aria-valuemin={0}
                          aria-valuemax={Math.max(100, p.pct)}
                          className="neu-inset block h-3 overflow-hidden rounded-full"
                        >
                          <span className="block h-full" style={{ width: `${Math.min(100, p.pct)}%`, background: LEVEL[p.level].token }} />
                        </span>
                        <span className="block text-sm tabular-nums">
                          {money(p.spent)} of {money(p.budget)}
                          {LEVEL[p.level].note}
                        </span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Compare months</h2>
            {comparison.length === 0 ? (
              <p className="text-[var(--neu-text-muted)]">No spending in either month.</p>
            ) : (
              <DenseTable label="Compare months" cols={["auto", "10rem", "10rem", "11rem"]} minWidth="42rem">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th className="text-right">{monthName(other)}</th>
                    <th className="text-right">{monthName(month)}</th>
                    <th className="text-right">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.map((c) => (
                    <tr key={c.category_id ?? "none"}>
                      <td className="truncate">{categoryName(c.category_id)}</td>
                      <td className="text-right tabular-nums">{money(c.a)}</td>
                      <td className="text-right tabular-nums">{money(c.b)}</td>
                      <td className="text-right tabular-nums">
                        {c.change > 0 ? "+" : ""}
                        {money(c.change)}
                        {c.pct === null ? "" : ` (${c.pct > 0 ? "+" : ""}${c.pct}%)`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DenseTable>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Recurring costs</h2>
            {recurring.length === 0 ? (
              <p className="text-[var(--neu-text-muted)]">
                None found yet. A cost shows here after three similar payments a week, a month or a year apart.
              </p>
            ) : (
              <ul className="space-y-2">
                {recurring.map((r) => (
                  <li key={r.label} className="neu-raised flex flex-wrap justify-between gap-2 rounded-[12px] p-3">
                    <span>{r.label}</span>
                    <span className="tabular-nums">
                      <span>{money(r.amount)}</span> <span>every {r.every}</span> <span>· next {formatDate(r.next_iso)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </FluidContainer>
  );
};

export default Budgets;
