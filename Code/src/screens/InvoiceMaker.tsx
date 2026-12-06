import { Plus, Printer } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invoicesRepo, type Invoice, type InvoiceLineInput } from "../lib/repos/invoices";
import { customersRepo } from "../lib/repos/customers";
import { settingsRepo } from "../lib/repos/settings";
import { invoiceStatus, invoiceTotals } from "../lib/finance/hobby";
import { parseProfile, PROFILE_KEY } from "../lib/finance/profile";
import { addDays, formatMoney, localIsoDate, useMoney } from "../lib/money";
import { showMessage } from "../lib/confirm";
import type { Customer } from "../lib/types";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { FluidContainer, FormGrid, PageHeader } from "../components/ui/page";

interface LineForm {
  description: string;
  quantity: string;
  unit_price: string;
}
const BLANK: LineForm = { description: "", quantity: "1", unit_price: "" };

const toLine = (l: LineForm): InvoiceLineInput => ({
  description: l.description.trim(),
  quantity: Number(l.quantity) || 0,
  unit_price: Number(l.unit_price) || 0,
});
const used = (l: LineForm) => l.description.trim() !== "" || l.unit_price.trim() !== "";
const dueAfter = (issue: string) => (issue ? addDays(new Date(issue), 30) : "");
const fieldClass = "neu-inset block w-full rounded-[10px] px-3 py-2 text-[var(--neu-text)]";

function Editor({ invoice, initialLines }: { invoice?: Invoice; initialLines: InvoiceLineInput[] }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const money = useMoney();
  const today = localIsoDate();
  const [customerId, setCustomerId] = useState(String(invoice?.customer_id ?? ""));
  const [issue, setIssue] = useState(invoice?.issue_date_iso ?? today);
  const [dueChosen, setDue] = useState<string | null>(invoice ? (invoice.due_date_iso ?? (invoice.draft ? null : "")) : null);
  const due = dueChosen ?? dueAfter(issue);
  const [number, setNumber] = useState(invoice?.number ?? "");
  const [lines, setLines] = useState<LineForm[]>(
    initialLines.length
      ? initialLines.map((l) => ({ description: l.description, quantity: String(l.quantity), unit_price: String(l.unit_price) }))
      : [BLANK],
  );
  const [discount, setDiscount] = useState(invoice?.discount_pct ? String(invoice.discount_pct) : "");
  const [tax, setTax] = useState(invoice?.tax_pct ? String(invoice.tax_pct) : "");
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [busy, setBusy] = useState(false);

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["customers", "all"],
    queryFn: () => customersRepo.list({ includeHidden: true }),
  });
  const { data: profile = parseProfile("{}") } = useQuery({
    queryKey: ["finance-profile"],
    queryFn: async () => parseProfile(await settingsRepo.get(PROFILE_KEY, "{}")),
  });

  const customer = customers.find((c) => String(c.id) === customerId);
  const shown = lines.filter(used).map(toLine);
  const pct = { discount_pct: Number(discount) || 0, tax_pct: Number(tax) || 0 };
  const totals = invoiceTotals(shown, pct);
  const amount = (n: number) => formatMoney(n, money.currency);
  const paid = Boolean(invoice?.paid_date_iso);
  const status = invoice && invoiceStatus(invoice, today);

  const setLine = (i: number, patch: Partial<LineForm>) =>
    setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const run = async (fn: () => Promise<void>, fallback: string) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : fallback);
    } finally {
      setBusy(false);
    }
  };
  const refresh = () =>
    Promise.all(["invoices", "invoice", "budget"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));

  const save = async (draft: number) => {
    if (!issue || shown.length === 0 || shown.some((l) => !l.description || l.quantity < 0)) {
      await showMessage("Enter an issue date and at least one line. Each line needs a description and a quantity of 0 or more.");
      return;
    }
    if (pct.discount_pct < 0 || pct.discount_pct > 100 || pct.tax_pct < 0) {
      await showMessage("Discount must be between 0 and 100, and tax 0 or more.");
      return;
    }
    await run(async () => {
      const result = await invoicesRepo.saveWithLines(
        {
          direction: "sale",
          customer_id: customerId ? Number(customerId) : null,
          issue_date_iso: issue,
          due_date_iso: due || null,
          number: number.trim() || null,
          ...pct,
          notes: notes.trim() || null,
          draft,
          total: 0, // worked out from the lines
        },
        shown,
        invoice?.id,
      );
      await refresh();
      setNumber(result.number ?? "");
      navigate(`/finances/invoices/${result.id}`, { replace: true });
      if (invoice) await showMessage("Invoice saved.");
    }, "Failed to save the invoice");
  };

  const duplicate = (id: number) =>
    run(async () => {
      const copy = await invoicesRepo.duplicate(id, today);
      await refresh();
      navigate(`/finances/invoices/${copy.id}`);
    }, "Failed to duplicate the invoice");

  const markPaid = (id: number) =>
    run(async () => {
      await invoicesRepo.markPaid(id, today);
      await refresh();
    }, "Failed to mark paid");

  const input = (id: string, label: string, value: string, onChange: (v: string) => void, type = "text", placeholder?: string) => (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        {...(type === "number" ? { step: "any", min: "0" } : {})}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );

  return (
    <FluidContainer>
      <div data-print-hide>
        <PageHeader
          title={invoice ? `Invoice ${invoice.number ?? ""}`.trim() : "New invoice"}
          badges={status && <span className="neu-chip capitalize">{status}</span>}
          actions={
            <>
              <Button size="sm" disabled={busy} onClick={() => void save(0)}>Save invoice</Button>
              {!paid && <Button size="sm" variant="outline" disabled={busy} onClick={() => void save(1)}>Save as draft</Button>}
              <Button size="sm" variant="outline" onClick={() => window.print()}><Printer size={14} aria-hidden /> Print / Save as PDF</Button>
              {invoice && <Button size="sm" variant="outline" disabled={busy} onClick={() => void duplicate(invoice.id)}>Duplicate</Button>}
              {invoice && !paid && <Button size="sm" variant="outline" disabled={busy} onClick={() => void markPaid(invoice.id)}>Mark paid</Button>}
            </>
          }
        />
      </div>

      <div className="grid gap-3 xl:grid-cols-2 print:block">
        <div data-print-hide className="neu-raised space-y-3 rounded-[12px] p-4">
          <FormGrid cols={2}>
            <div>
              <Label htmlFor="maker-customer">Customer</Label>
              <select id="maker-customer" className={fieldClass} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">— None —</option>
                {customers.filter((c) => !c.hidden || String(c.id) === customerId).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            {input("maker-number", "Number", number, setNumber, "text", "Automatic")}
            {input("maker-issue", "Issue date", issue, setIssue, "date")}
            {input("maker-due", "Due date", due, setDue, "date")}
          </FormGrid>

          {lines.map((l, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2">
              <div className="min-w-40 flex-1">{input(`line-d-${i}`, `Description ${i + 1}`, l.description, (v) => setLine(i, { description: v }))}</div>
              <div className="w-24">{input(`line-q-${i}`, `Quantity ${i + 1}`, l.quantity, (v) => setLine(i, { quantity: v }), "number")}</div>
              <div className="w-32">{input(`line-p-${i}`, `Unit price ${i + 1}`, l.unit_price, (v) => setLine(i, { unit_price: v }), "number")}</div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Remove line ${i + 1}`}
                disabled={lines.length === 1}
                onClick={() => setLines((all) => all.filter((_, j) => j !== i))}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setLines((all) => [...all, BLANK])}>
            <Plus size={14} aria-hidden /> Add line
          </Button>

          <FormGrid cols={2}>
            {input("maker-discount", "Discount %", discount, setDiscount, "number")}
            {input("maker-tax", "Tax %", tax, setTax, "number")}
          </FormGrid>
          <div>
            <Label htmlFor="maker-notes">Notes</Label>
            <textarea id="maker-notes" rows={3} className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>

        <section aria-label="Invoice preview" className="report neu-raised space-y-4 self-start rounded-[12px] p-4 text-sm text-[var(--neu-text)]">
          <div className="flex flex-wrap justify-between gap-4">
            <div>
              {profile.logo && <img src={profile.logo} alt="Your logo" className="mb-2 max-h-[120px]" />}
              <p className="font-bold">{profile.name}</p>
              <p className="whitespace-pre-line">{profile.address}</p>
              <p>{profile.email}</p>
              <p>{profile.phone}</p>
            </div>
            <div className="text-right">
              <h2 className="text-lg font-bold">Invoice {number}</h2>
              <p>Issued {issue}</p>
              {due && <p>Due {due}</p>}
            </div>
          </div>
          {customer && (
            <div>
              <p className="font-semibold">To: {customer.name}</p>
              {[customer.address, customer.address_line2, customer.city, customer.postal_code, customer.country, customer.email]
                .filter(Boolean)
                .map((part, i) => <p key={i}>{part}</p>)}
            </div>
          )}
          <table aria-label="Invoice lines" className="w-full text-left">
            <thead>
              <tr>
                <th>Description</th>
                <th className="text-right">Quantity</th>
                <th className="text-right">Unit price</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l, i) => (
                <tr key={i}>
                  <td>{l.description}</td>
                  <td className="text-right tabular-nums">{l.quantity}</td>
                  <td className="text-right tabular-nums">{amount(l.unit_price)}</td>
                  <td className="text-right tabular-nums">{amount(l.quantity * l.unit_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="ml-auto grid w-64 grid-cols-2 gap-x-3 text-right tabular-nums">
            <dt>Subtotal</dt><dd>{amount(totals.subtotal)}</dd>
            {pct.discount_pct > 0 && <><dt>Discount ({pct.discount_pct}%)</dt><dd>−{amount(totals.discount)}</dd></>}
            {pct.tax_pct > 0 && <><dt>Tax ({pct.tax_pct}%)</dt><dd>{amount(totals.tax)}</dd></>}
            <dt className="font-bold">Total</dt><dd className="font-bold">{amount(totals.total)}</dd>
          </dl>
          {notes.trim() && <p className="whitespace-pre-line">{notes}</p>}
          {profile.payment_details && (
            <div>
              <p className="font-semibold">Payment details</p>
              <p className="whitespace-pre-line">{profile.payment_details}</p>
            </div>
          )}
        </section>
      </div>
    </FluidContainer>
  );
}

function ExistingInvoice({ id }: { id: number }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["invoice", id],
    queryFn: async () => ({ invoice: (await invoicesRepo.get(id)) ?? null, lines: await invoicesRepo.lines(id) }),
    gcTime: 0, // the editor copies these once, so never start from an old copy
  });
  if (data?.invoice?.direction === "sale") return <Editor invoice={data.invoice} initialLines={data.lines} />;
  return (
    <FluidContainer>
      <PageHeader title="Invoice" />
      <p>{isLoading ? "Loading the invoice…" : isError ? "Failed to load the invoice." : "That sales invoice was not found."}</p>
    </FluidContainer>
  );
}

const InvoiceMaker = () => {
  const { id } = useParams();
  return id === undefined ? <Editor key="new" initialLines={[]} /> : <ExistingInvoice key={id} id={Number(id)} />;
};

export default InvoiceMaker;
