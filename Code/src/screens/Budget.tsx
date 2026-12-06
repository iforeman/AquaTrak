import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useTanks } from "../hooks/useTanks";
import { useBudgetRows } from "../hooks/useBudget";
import { forTank } from "../lib/budget";
import { suppliersRepo } from "../lib/repos/suppliers";
import type { Supplier } from "../lib/types";
import BudgetEntries from "../components/budget/BudgetEntries";
import BudgetDistribution from "../components/budget/BudgetDistribution";
import BudgetRollups from "../components/budget/BudgetRollups";
import { FluidContainer, PageHeader } from "../components/ui/page";

type View = "expense" | "income" | "distribution" | "totals";

const VIEWS: View[] = ["expense", "income", "distribution", "totals"];

const Budget = () => {
  const [params] = useSearchParams();
  const wanted = params.get("view") as View | null;
  const [view, setView] = useState<View>(wanted && VIEWS.includes(wanted) ? wanted : "expense");
  const [tankId, setTankId] = useState("");
  const { data: tanks } = useTanks();
  const { data: rows, isLoading } = useBudgetRows();
  const { data: suppliers } = useQuery<Supplier[]>({
    queryKey: ["suppliers"],
    queryFn: () => suppliersRepo.list(),
  });

  const scoped = forTank(rows ?? [], tankId === "" ? null : tankId);

  if (isLoading) {
    return (
      <FluidContainer>
        <PageHeader title="Budget" />
        <div className="neu-pressed p-4">Loading budget…</div>
      </FluidContainer>
    );
  }

  const tab = (v: View, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === v}
      data-active={view === v ? "true" : undefined}
      className="neu-btn"
      onClick={() => setView(v)}
    >
      {label}
    </button>
  );

  return (
    <FluidContainer>
      <PageHeader
        title="Budget"
        toolbar={
          <div className="flex items-center gap-2">
            <label className="text-sm text-[var(--neu-text-muted)]" htmlFor="budget-aquarium">
              Aquarium
            </label>
            <select
              id="budget-aquarium"
              className="neu-inset"
              value={tankId}
              onChange={(e) => setTankId(e.target.value)}
            >
              <option value="">All tanks</option>
              {(tanks ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <div role="tablist" aria-label="Budget views" className="flex flex-wrap gap-2">
        {tab("expense", "Expenses")}
        {tab("income", "Incomes")}
        {tab("distribution", "Distribution")}
        {tab("totals", "Totals")}
      </div>

      {view === "totals" ? (
        <BudgetRollups rows={scoped} suppliers={suppliers ?? []} />
      ) : view === "distribution" ? (
        <BudgetDistribution rows={scoped} tankId={tankId === "" ? null : tankId} />
      ) : (
        <BudgetEntries kind={view} rows={scoped} />
      )}
    </FluidContainer>
  );
};

export default Budget;
