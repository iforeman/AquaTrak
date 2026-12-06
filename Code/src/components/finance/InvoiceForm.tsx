import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invoicesRepo, type Invoice, type InvoiceInput } from "../../lib/repos/invoices";
import { suppliersRepo } from "../../lib/repos/suppliers";
import { customersRepo } from "../../lib/repos/customers";
import { DOCUMENT_ACCEPT, readInvoice, storeDocument } from "../../lib/documents";
import { showMessage } from "../../lib/confirm";
import { localIsoDate } from "../../lib/money";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "../ui/card";

interface Props {
  direction: "sale" | "purchase";
  initial?: Partial<InvoiceInput> & { id?: number };
  fixed?: Partial<InvoiceInput>; // merged into the save, e.g. equipment_id
  onSaved: (inv: Invoice, input: InvoiceInput) => void; // 35-build-01: input carries what was entered
  onBack: () => void;
}

export function InvoiceForm({ direction, initial, fixed, onSaved, onBack }: Props) {
  const queryClient = useQueryClient();
  const sale = direction === "sale";
  const [number, setNumber] = useState(initial?.number ?? "");
  const [partyId, setPartyId] = useState(
    String((sale ? initial?.customer_id : initial?.supplier_id) ?? ""),
  );
  const [issue, setIssue] = useState(initial?.issue_date_iso ?? localIsoDate());
  const [due, setDue] = useState(initial?.due_date_iso ?? "");
  const [total, setTotal] = useState(initial?.total !== undefined ? String(initial.total) : "");
  const [warranty, setWarranty] = useState(initial?.warranty_until_iso ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: parties = [] } = useQuery<{ id: number; name: string }[]>({
    queryKey: [sale ? "customers" : "suppliers"],
    queryFn: () => (sale ? customersRepo.list() : suppliersRepo.list()),
  });

  const read = async () => {
    if (!file) return;
    setReading(true);
    try {
      const d = await readInvoice(file);
      if (d.number) setNumber(d.number);
      if (d.total !== null && d.total !== undefined) setTotal(String(d.total));
      if (d.issue_date) setIssue(d.issue_date);
      if (d.warranty_until) setWarranty(d.warranty_until);
      const name = d.supplier?.trim().toLowerCase();
      const match = name ? parties.find((p) => p.name.trim().toLowerCase() === name) : undefined;
      if (!sale && match) setPartyId(String(match.id));
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "Could not read the invoice");
    } finally {
      setReading(false);
    }
  };

  const save = async () => {
    const amount = Number(total);
    if (!issue || total.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      await showMessage("Enter an issue date and a total of 0 or more.");
      return;
    }
    setSaving(true);
    try {
      const stored = file ? await storeDocument(file) : null;
      const input: InvoiceInput = {
        direction,
        number: number.trim() || null,
        supplier_id: sale || !partyId ? null : Number(partyId),
        customer_id: sale && partyId ? Number(partyId) : null,
        issue_date_iso: issue,
        due_date_iso: due || null,
        total: amount,
        warranty_until_iso: sale ? null : warranty || null,
        notes: notes.trim() || null,
        ...fixed,
        ...(stored ? { document_path: stored.path, document_name: stored.name } : {}),
      };
      const inv = initial?.id
        ? await invoicesRepo.update(initial.id, input)
        : await invoicesRepo.add(input);
      await queryClient.invalidateQueries({ queryKey: ["invoices"] });
      await queryClient.invalidateQueries({ queryKey: ["budget"] });
      onSaved(inv, input);
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "Failed to save invoice");
    } finally {
      setSaving(false);
    }
  };

  const field = "space-y-1";
  return (
    <Card>
      <CardHeader>
        <CardTitle>{initial?.id ? "Edit invoice" : "Add invoice"}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div className={field}>
          <Label htmlFor="inv-number">Number</Label>
          <Input id="inv-number" value={number} onChange={(e) => setNumber(e.target.value)} />
        </div>
        <div className={field}>
          <Label htmlFor="inv-party">{sale ? "Customer" : "Supplier"}</Label>
          <select
            id="inv-party"
            className="neu-inset w-full rounded-[10px] px-3 py-2 text-[var(--neu-text)]"
            value={partyId}
            onChange={(e) => setPartyId(e.target.value)}
          >
            <option value="">— None —</option>
            {parties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className={field}>
          <Label htmlFor="inv-issue">Issue date</Label>
          <Input id="inv-issue" type="date" value={issue} onChange={(e) => setIssue(e.target.value)} />
        </div>
        <div className={field}>
          <Label htmlFor="inv-due">Due date</Label>
          <Input id="inv-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
        <div className={field}>
          <Label htmlFor="inv-total">Total</Label>
          <Input
            id="inv-total"
            type="number"
            step="0.01"
            min="0"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
          />
        </div>
        {!sale && (
          <div className={field}>
            <Label htmlFor="inv-warranty">Warranty until</Label>
            <Input id="inv-warranty" type="date" value={warranty} onChange={(e) => setWarranty(e.target.value)} />
          </div>
        )}
        <div className={`${field} sm:col-span-2`}>
          <Label htmlFor="inv-notes">Notes</Label>
          <Input id="inv-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className={`${field} sm:col-span-2`}>
          <Label htmlFor="inv-file">Invoice file</Label>
          <input
            id="inv-file"
            type="file"
            accept={DOCUMENT_ACCEPT}
            capture="environment"
            className="block w-full text-sm text-[var(--neu-text)]"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {file && file.type.startsWith("image/") && (
            <Button type="button" variant="outline" size="sm" onClick={read} disabled={reading}>
              {reading ? "Reading…" : "Read with AI"}
            </Button>
          )}
        </div>
      </CardContent>
      <CardFooter className="gap-2">
        <Button type="button" variant="outline" onClick={onBack} disabled={saving}>
          Back
        </Button>
        <Button type="button" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </CardFooter>
    </Card>
  );
}
