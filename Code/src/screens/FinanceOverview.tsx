import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { contactLogRepo } from "../lib/repos/contactLog";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useBudgetRows } from "../hooks/useBudget";
import { invoicesRepo, type Invoice } from "../lib/repos/invoices";
import { balances, monthlyOverview } from "../lib/accounts";
import { formatMoney, localIsoDate, useMoney } from "../lib/money";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { FluidContainer, PageHeader } from "../components/ui/page";

const FinanceOverview = () => {
  const today = localIsoDate();
  const [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`);
  const [to, setTo] = useState(today);
  const { currency } = useMoney();
  const { data: rows = [], isLoading: rowsLoading } = useBudgetRows();
  const { data: invoices = [], isLoading: invLoading } = useQuery<Invoice[]>({ queryKey: ["invoices"], queryFn: () => invoicesRepo.list() });

  const months = monthlyOverview(rows, { from, to });
  const income = months.reduce((a, m) => a + m.income, 0);
  const expense = months.reduce((a, m) => a + m.expense, 0);
  const bal = balances(invoices, today);
  const followUps = useQuery({ queryKey: ["contactDue", today], queryFn: () => contactLogRepo.due(today) });
  const figures: [string, string, number][] = [
    ["income", "Income", income],
    ["expense", "Expenses", expense],
    ["net", "Net", income - expense],
    ["receivable", "Customers owe you", bal.receivable],
    ["payable", "You owe suppliers", bal.payable],
  ];

  return (
    <FluidContainer>
      <PageHeader
        title="Overview"
        toolbar={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Label htmlFor="ov-from" className="mb-0">From</Label>
              <Input id="ov-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="ov-to" className="mb-0">To</Label>
              <Input id="ov-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {!rowsLoading && !invLoading && figures.map(([key, label, value]) => (
          <div key={key} className="neu-raised p-3">
            <div className="text-sm" style={{ color: "var(--neu-text-muted)" }}>{label}</div>
            <div data-figure={key} className="text-xl font-semibold" style={{ color: "var(--neu-text)" }}>
              {formatMoney(Math.round(value * 100) / 100, currency)}
            </div>
          </div>
        ))}
      </div>
      <div className="neu-raised p-3 text-sm">
        <h2 className="font-semibold text-[var(--neu-text)]">Follow-ups due</h2>
        {followUps.error && <p className="text-destructive">Failed to load follow-ups</p>}
        {followUps.data?.length === 0 && <p className="text-[var(--neu-text-muted)]">Nothing to follow up today.</p>}
        <ul>
          {(followUps.data ?? []).map((r) => (
            <li key={r.id}>
              <Link to={r.party === "customer" ? "/customers" : "/suppliers"} className="text-[var(--neu-accent-ink)] hover:underline">
                {r.name}
              </Link>
              : {r.text} <span className="text-[var(--neu-text-muted)]">(due {new Date(`${r.due_iso}T00:00:00`).toLocaleDateString("en-GB")})</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="neu-inset p-3" style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={months}>
            <CartesianGrid stroke="var(--neu-shadow)" strokeDasharray="3 3" />
            <XAxis dataKey="month" stroke="var(--neu-text-muted)" />
            <YAxis stroke="var(--neu-text-muted)" />
            <Tooltip />
            <Legend />
            <Bar dataKey="income" name="Income" fill="var(--neu-ok)" />
            <Bar dataKey="expense" name="Expenses" fill="var(--neu-bad)" />
            <Line dataKey="net" name="Net" stroke="var(--neu-accent-ink)" strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </FluidContainer>
  );
};

export default FinanceOverview;
