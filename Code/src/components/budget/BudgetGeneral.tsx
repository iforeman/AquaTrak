import { formatMoney, useMoney } from "../../lib/money";
import { general, type BudgetRow } from "../../lib/budget";

const EXPENSE_LINES: [string, string][] = [
  ["Expenses (other)", "other"],
  ["Tank purchase", "tank"],
  ["Equipment", "equipment"],
  ["Electricity", "electricity"],
  ["Fish purchase", "fish"],
  ["Plant purchase", "plant"],
  ["Invertebrate purchase", "invert"],
];

const INCOME_LINES: [string, string][] = [
  ["Incomes (other)", "other"],
  ["Fish sale", "fish"],
  ["Plant sale", "plant"],
  ["Invertebrate sale", "invert"],
];

const BudgetGeneral = ({ rows }: { rows: BudgetRow[] }) => {
  const { currency } = useMoney();
  const g = general(rows);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <fieldset className="neu-raised p-4">
          <legend className="px-2 font-bold text-[var(--neu-bad)]">Expenses</legend>
          {EXPENSE_LINES.map(([label, line]) => (
            <div key={`e-${line}`} className="flex justify-between py-1 text-sm">
              <span className="text-[var(--neu-text)]">{label}</span>
              <span className="tabular-nums text-[var(--neu-text)]">
                {formatMoney(g.expenses[line] ?? 0, currency)}
              </span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-[var(--neu-shadow)] pt-2 font-bold">
            <span>Total expenses</span>
            <span className="tabular-nums">{formatMoney(g.totalExpenses, currency)}</span>
          </div>
        </fieldset>

        <fieldset className="neu-raised p-4">
          <legend className="px-2 font-bold text-[var(--neu-ok)]">Incomes</legend>
          {INCOME_LINES.map(([label, line]) => (
            <div key={`i-${line}`} className="flex justify-between py-1 text-sm">
              <span className="text-[var(--neu-text)]">{label}</span>
              <span className="tabular-nums text-[var(--neu-text)]">
                {formatMoney(g.incomes[line] ?? 0, currency)}
              </span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-[var(--neu-shadow)] pt-2 font-bold">
            <span>Total incomes</span>
            <span className="tabular-nums">{formatMoney(g.totalIncomes, currency)}</span>
          </div>
        </fieldset>
      </div>

      <div className="neu-pressed mx-auto max-w-xs p-4 text-center">
        <div className="text-sm text-[var(--neu-text-muted)]">Balance</div>
        <div className="text-2xl font-bold tabular-nums text-[var(--neu-text)]">
          {formatMoney(g.balance, currency)}
        </div>
      </div>
    </div>
  );
};

export default BudgetGeneral;
