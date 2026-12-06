import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invoicesRepo } from "../../lib/repos/invoices";
import { askConfirm, showMessage } from "../../lib/confirm";
import { formatDate, localIsoDate } from "../../lib/money";
import { Button } from "../ui/button";
import { SectionTitle } from "../ui/sectionTitle";
import { InvoiceForm } from "./InvoiceForm";
import { InvoiceDocument } from "./InvoiceDocument";

interface Props {
  equipmentId: number;
  supplierId: number | null;
  tankId: string | null;
  price: number | null;
  purchaseDateIso: string | null;
  onWarranty?: (iso: string) => void;
}

export default function EquipmentInvoices({ equipmentId, supplierId, tankId, price, purchaseDateIso, onWarranty }: Props) {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const { data: invoices = [] } = useQuery({
    queryKey: ["invoices", "equipment", equipmentId],
    queryFn: () => invoicesRepo.listForEquipment(equipmentId),
  });

  const remove = async (id: number) => {
    if (!(await askConfirm("Delete this invoice?"))) return;
    try {
      await invoicesRepo.remove(id);
      await queryClient.invalidateQueries({ queryKey: ["invoices"] });
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "Failed to delete invoice");
    }
  };

  return (
    <div className="space-y-2 sm:col-span-2">
      <SectionTitle>Invoices &amp; warranty</SectionTitle>
      <ul className="space-y-2">
        {invoices.map((inv) => (
          <li key={inv.id} className="neu-inset flex flex-wrap items-center gap-2 rounded-[10px] px-3 py-2 text-sm text-[var(--neu-text)]">
            <span className="font-medium">{inv.document_name ?? inv.number ?? "Invoice"}</span>
            <span className="text-[var(--neu-text-muted)]">{formatDate(inv.issue_date_iso)}</span>
            {inv.warranty_until_iso && <span>Warranty until {formatDate(inv.warranty_until_iso)}</span>}
            <span className="ml-auto flex gap-2">
              {inv.document_path && <InvoiceDocument path={inv.document_path} name={inv.document_name} />}
              <Button type="button" variant="outline" size="sm" onClick={() => remove(inv.id)}>
                Delete
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {adding ? (
        <InvoiceForm
          direction="purchase"
          initial={{ total: price ?? undefined, issue_date_iso: purchaseDateIso || localIsoDate(), supplier_id: supplierId }}
          fixed={{ equipment_id: equipmentId, tank_id: tankId }}
          onSaved={async (inv, input) => {
            const w = inv.warranty_until_iso ?? input.warranty_until_iso;
            if (w) onWarranty?.(w);
            await queryClient.invalidateQueries({ queryKey: ["invoices", "equipment", equipmentId] });
            setAdding(false);
          }}
          onBack={() => setAdding(false)}
        />
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
          Attach invoice
        </Button>
      )}
    </div>
  );
}
