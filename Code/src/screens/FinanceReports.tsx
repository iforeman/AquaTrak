import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useBudgetRows } from "../hooks/useBudget";
import { invoicesRepo, type Invoice } from "../lib/repos/invoices";
import { suppliersRepo } from "../lib/repos/suppliers";
import { customersRepo } from "../lib/repos/customers";
import { invoiceStatus, partyReport } from "../lib/accounts";
import { rowTotal } from "../lib/budget";
import { formatDate, formatMoney, localIsoDate, useMoney } from "../lib/money";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { DenseTable, FluidContainer, PageHeader } from "../components/ui/page";

const FinanceReports = () => {
  const [params, setParams] = useSearchParams();
  const kind: "supplier" | "customer" = params.get("party") === "customer" ? "customer" : "supplier";
  const supplier = kind === "supplier";
  const noun = supplier ? "Supplier" : "Customer";
  const [partyId, setPartyId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { currency } = useMoney();
  const money = (n: number) => formatMoney(n, currency);
  const { data: rows = [] } = useBudgetRows();
  const { data: invoices = [] } = useQuery<Invoice[]>({ queryKey: ["invoices"], queryFn: () => invoicesRepo.list() });
  const { data: parties = [] } = useQuery<{ id: number; name: string }[]>({
    queryKey: [supplier ? "suppliers" : "customers"],
    queryFn: () => (supplier ? suppliersRepo.list({ includeHidden: true }) : customersRepo.list({ includeHidden: true })),
  });

  const report = partyId ? partyReport(kind, Number(partyId), rows, invoices, { from: from || undefined, to: to || undefined }) : null;
  const today = localIsoDate();
  const pick = (k: "supplier" | "customer") => {
    setPartyId("");
    setParams({ party: k });
  };
  const figures: [string, string, number][] = report
    ? [
        supplier ? ["spent", "Spent", report.spent] : ["earned", "Earned", report.earned],
        ["invoiced", "Invoiced", report.invoiced],
        ["paid", "Paid", report.paid],
        ["outstanding", "Outstanding", report.outstanding],
      ]
    : [];
  const th = "text-left";

  return (
    <FluidContainer>
      <PageHeader
        title={`${noun} report`}
        toolbar={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Label htmlFor="rep-party" className="mb-0">{noun}</Label>
              <select
                id="rep-party"
                className="neu-inset block p-2"
                style={{ color: "var(--neu-text)" }}
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
              >
                <option value="">— Choose —</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="rep-from" className="mb-0">From</Label>
              <Input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="rep-to" className="mb-0">To</Label>
              <Input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        }
        actions={<Button data-print-hide size="sm" onClick={() => window.print()}>Print</Button>}
      />
      <div role="tablist" data-print-hide className="flex gap-2">
        {(["supplier", "customer"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={kind === k}
            onClick={() => pick(k)}
            className={kind === k ? "neu-pressed px-3 py-1" : "neu-btn px-3 py-1"}
            style={{ color: "var(--neu-text)" }}
          >
            {k === "supplier" ? "Suppliers" : "Customers"}
          </button>
        ))}
      </div>
      {report && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {figures.map(([key, label, value]) => (
              <div key={key} className="neu-raised p-3">
                <div className="text-sm" style={{ color: "var(--neu-text-muted)" }}>{label}</div>
                <div data-figure={key} className="text-xl font-semibold" style={{ color: "var(--neu-text)" }}>{money(value)}</div>
              </div>
            ))}
          </div>
          <div className="grid gap-3 2xl:grid-cols-2">
            <DenseTable label="Money" cols={["16%", "auto", "20%", "20%"]} className="text-[var(--neu-text)]">
              <caption className="p-2 text-left font-semibold">Money</caption>
              <thead>
                <tr><th className={th}>Date</th><th className={th}>Item</th><th className={th}>Category</th><th className={th}>Total</th></tr>
              </thead>
              <tbody>
                {report.rows.map((r, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap">{formatDate(r.dateIso.slice(0, 10))}</td>
                    <td className="truncate" title={r.label}>{r.label}</td>
                    <td className="truncate" title={r.category}>{r.category}</td>
                    <td className="whitespace-nowrap">{money(rowTotal(r))}</td>
                  </tr>
                ))}
              </tbody>
            </DenseTable>
            <DenseTable label="Invoices" cols={["auto", "16%", "16%", "18%", "16%"]} className="text-[var(--neu-text)]">
              <caption className="p-2 text-left font-semibold">Invoices</caption>
              <thead>
                <tr><th className={th}>Number</th><th className={th}>Issued</th><th className={th}>Due</th><th className={th}>Total</th><th className={th}>Status</th></tr>
              </thead>
              <tbody>
                {report.invoices.map((i) => (
                  <tr key={i.id}>
                    <td className="truncate" title={i.number ?? ""}>{i.number ?? ""}</td>
                    <td className="whitespace-nowrap">{formatDate(i.issue_date_iso.slice(0, 10))}</td>
                    <td className="whitespace-nowrap">{i.due_date_iso ? formatDate(i.due_date_iso.slice(0, 10)) : ""}</td>
                    <td className="whitespace-nowrap">{money(i.total)}</td>
                    <td className="whitespace-nowrap">{invoiceStatus(i, today)}</td>
                  </tr>
                ))}
              </tbody>
            </DenseTable>
          </div>
        </>
      )}
    </FluidContainer>
  );
};

export default FinanceReports;
