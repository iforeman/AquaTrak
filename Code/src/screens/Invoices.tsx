import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invoicesRepo, type Invoice } from "../lib/repos/invoices";
import { suppliersRepo } from "../lib/repos/suppliers";
import { customersRepo } from "../lib/repos/customers";
import { balances } from "../lib/accounts";
import { invoiceStatus, type InvoiceStatus } from "../lib/finance/hobby";
import { formatMoney, localIsoDate, useMoney } from "../lib/money";
import { askConfirm, showMessage } from "../lib/confirm";
import { Button } from "../components/ui/button";
import { DenseTable, FluidContainer, PageHeader } from "../components/ui/page";
import { InvoiceForm } from "../components/finance/InvoiceForm";
import { InvoiceDocument } from "../components/finance/InvoiceDocument";

const STATUS_LABEL: Record<InvoiceStatus, string> = { draft: "Draft", pending: "Pending", overdue: "Overdue", paid: "Paid" };
const STATUS_COLOUR: Record<InvoiceStatus, string> = {
  draft: "var(--neu-text-muted)",
  pending: "var(--neu-text)",
  overdue: "var(--neu-bad)",
  paid: "var(--neu-ok)",
};

const Invoices = () => {
  const [params, setParams] = useSearchParams();
  const direction: "sale" | "purchase" = params.get("direction") === "purchase" ? "purchase" : "sale";
  const sale = direction === "sale";
  const queryClient = useQueryClient();
  const money = useMoney();
  const [form, setForm] = useState<{ open: boolean; invoice?: Invoice }>({ open: false });

  const { data: invoices = [], isLoading } = useQuery<Invoice[]>({
    queryKey: ["invoices", direction],
    queryFn: () => invoicesRepo.list({ direction }),
  });
  const { data: parties = [] } = useQuery<{ id: number; name: string }[]>({
    queryKey: [sale ? "customers" : "suppliers"],
    queryFn: () => (sale ? customersRepo.list({ includeHidden: true }) : suppliersRepo.list({ includeHidden: true })),
  });

  const navigate = useNavigate();
  const { data: withLines = [] } = useQuery<number[]>({
    queryKey: ["invoices", "with-lines"],
    queryFn: () => invoicesRepo.idsWithLines(),
    enabled: sale,
  });

  const today = localIsoDate();
  const nameOf = (i: Invoice) => parties.find((p) => p.id === (sale ? i.customer_id : i.supplier_id))?.name ?? "";
  const bal = balances(invoices, today);
  const outstanding = sale ? bal.receivable : bal.payable;

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["invoices"] });
    await queryClient.invalidateQueries({ queryKey: ["budget"] });
  };
  const run = async (fn: () => Promise<unknown>, fallback: string) => {
    try {
      await fn();
      await refresh();
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : fallback);
    }
  };
  const remove = async (i: Invoice) => {
    const ok = await askConfirm(`Delete invoice "${i.number ?? i.issue_date_iso}"? This cannot be undone.`);
    if (ok) await run(() => invoicesRepo.remove(i.id), "Failed to delete invoice");
  };

  const duplicate = (i: Invoice) =>
    run(async () => {
      const copy = await invoicesRepo.duplicate(i.id, today);
      navigate(`/finances/invoices/${copy.id}`);
    }, "Failed to duplicate invoice");

  const tabs: { key: "sale" | "purchase"; label: string }[] = [
    { key: "sale", label: "Sales" },
    { key: "purchase", label: "Purchases" },
  ];

  return (
    <FluidContainer>
      <PageHeader
        title="Invoices"
        actions={
          !form.open && (
            <>
              {sale && <Link to="/finances/invoices/new" className="neu-btn">New invoice</Link>}
              <Button onClick={() => setForm({ open: true })}><Plus size={16} aria-hidden /> Add invoice</Button>
            </>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="tablist" aria-label="Invoice kinds" className="flex gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={direction === t.key}
              data-active={direction === t.key ? "true" : undefined}
              className="neu-btn"
              onClick={() => {
                setForm({ open: false });
                setParams({ direction: t.key });
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        {!form.open && (
          <p className="text-sm text-[var(--neu-text-muted)]">
            Outstanding: <span className="font-semibold text-[var(--neu-text)]">{formatMoney(outstanding, money.currency)}</span>
          </p>
        )}
      </div>

      {form.open ? (
        <InvoiceForm
          key={form.invoice?.id ?? "new"}
          direction={direction}
          initial={form.invoice && { ...form.invoice, id: form.invoice.id }}
          onSaved={() => setForm({ open: false })}
          onBack={() => setForm({ open: false })}
        />
      ) : (
        <>
          {isLoading ? (
            <p>Loading invoices…</p>
          ) : invoices.length === 0 ? (
            <p className="text-[var(--neu-text-muted)]">No invoices yet.</p>
          ) : (
            <div className="neu-raised rounded-[12px]">
              <DenseTable label="Invoices" cols={["10%", "auto", "10%", "10%", "10%", "9%", "31%"]} minWidth="68rem">
                <thead>
                  <tr className="text-left">
                    <th>Number</th>
                    <th>{sale ? "Customer" : "Supplier"}</th>
                    <th>Issue date</th>
                    <th>Due date</th>
                    <th className="text-right">Total</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((i) => {
                    const st = invoiceStatus(i, today);
                    const made = sale && withLines.includes(i.id);
                    return (
                      <tr key={i.id}>
                        <td className="truncate" title={i.number ?? ""}>{i.number ?? ""}</td>
                        <td className="truncate" title={nameOf(i)}>{nameOf(i)}</td>
                        <td className="whitespace-nowrap">{i.issue_date_iso}</td>
                        <td className="whitespace-nowrap">{i.due_date_iso ?? ""}</td>
                        <td className="whitespace-nowrap text-right">{formatMoney(i.total, money.currency)}</td>
                        <td className="whitespace-nowrap">
                          <span className="neu-chip" style={{ color: STATUS_COLOUR[st] }}>
                            {STATUS_LABEL[st]}
                          </span>
                        </td>
                        <td>
                         <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                          {i.document_path && <InvoiceDocument path={i.document_path} name={i.document_name} />}
                          {st !== "paid" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => run(() => invoicesRepo.markPaid(i.id, today), "Failed to mark paid")}
                            >
                              Mark paid
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => (made ? navigate(`/finances/invoices/${i.id}`) : setForm({ open: true, invoice: i }))}
                          >
                            Edit
                          </Button>
                          {made && (
                            <Button variant="outline" size="sm" onClick={() => duplicate(i)}>
                              Duplicate
                            </Button>
                          )}
                          <Button variant="destructive" size="sm" onClick={() => remove(i)}>
                            Delete
                          </Button>
                         </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </DenseTable>
            </div>
          )}
        </>
      )}
    </FluidContainer>
  );
};

export default Invoices;
