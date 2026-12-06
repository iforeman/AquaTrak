import { useState } from "react";
import type { BudgetRow } from "../../lib/budget";
import BudgetGeneral from "./BudgetGeneral";
import BudgetCategories from "./BudgetCategories";
import BudgetElectricity from "./BudgetElectricity";
import BudgetPriceTable from "./BudgetPriceTable";

const SUBTABS = [
  "General",
  "Categories",
  "Electricity",
  "Fish",
  "Plants",
  "Invertebrates",
] as const;

type Subtab = (typeof SUBTABS)[number];

const BudgetDistribution = ({ rows, tankId }: { rows: BudgetRow[]; tankId: string | null }) => {
  const [tab, setTab] = useState<Subtab>("General");

  return (
    <div>
      <div
        role="tablist"
        aria-label="Distribution sub-views"
        className="mb-4 flex gap-5 border-b border-[var(--neu-shadow)]"
      >
        {SUBTABS.map((label) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={tab === label}
            data-active={tab === label ? "true" : undefined}
            onClick={() => setTab(label)}
            className="-mb-px border-b-3 border-transparent pb-2 text-sm font-semibold text-[var(--neu-text-muted)] data-[active=true]:border-[var(--neu-accent)] data-[active=true]:text-[var(--neu-accent-ink)]"
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "General" && <BudgetGeneral rows={rows} />}
      {tab === "Categories" && <BudgetCategories rows={rows} />}
      {tab === "Electricity" && <BudgetElectricity tankId={tankId} />}
      {tab === "Fish" && <BudgetPriceTable rows={rows} line="fish" />}
      {tab === "Plants" && <BudgetPriceTable rows={rows} line="plant" />}
      {tab === "Invertebrates" && <BudgetPriceTable rows={rows} line="invert" />}
    </div>
  );
};

export default BudgetDistribution;
