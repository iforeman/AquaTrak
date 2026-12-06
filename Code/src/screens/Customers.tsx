import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { customersRepo } from "../lib/repos/customers";
import type { Customer } from "../lib/types";
import {
  emptySupplierForm,
  safeHref,
  supplierFormError,
  supplierInputOf,
  type SupplierForm,
} from "../lib/supplierForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { FormActions } from "../components/ui/formActions";
import { SupplierFields } from "../components/SupplierFields";
import { askConfirm } from "../lib/confirm";
import { contactDuplicates } from "../lib/finance/hobby";
import ContactLog from "../components/finance/ContactLog";
import { Plus } from "lucide-react";
import { FluidContainer, PageHeader } from "../components/ui/page";

const Customers = () => {
  const queryClient = useQueryClient();
  const { data: customers = [], isLoading, error: loadError } = useQuery<Customer[]>({
    queryKey: ["customers"],
    queryFn: () => customersRepo.list({ includeHidden: true }),
  });
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SupplierForm>(emptySupplierForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof SupplierForm>(key: K, value: SupplierForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["customers"] });

  const openAdd = () => {
    setEditingId(null);
    setForm(emptySupplierForm());
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = (row: Customer) => {
    setEditingId(row.id);
    setForm({
      name: row.name,
      address: row.address ?? "",
      address_line2: row.address_line2 ?? "",
      postal_code: row.postal_code ?? "",
      city: row.city ?? "",
      country: row.country ?? "",
      phone: row.phone ?? "",
      email: row.email ?? "",
      website: row.url ?? "",
      contact: row.contact ?? "",
      notes: row.notes ?? "",
      hidden: row.hidden === 1,
    });
    setFormError(null);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormError(null);
  };

  const handleSave = async () => {
    const problem = supplierFormError(form);
    if (problem) {
      setFormError(problem);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const input = supplierInputOf(form);
      if (editingId === null) {
        const newId = Number.MAX_SAFE_INTEGER;
        const match = contactDuplicates([...customers, { ...input, id: newId }]).find((d) => d.b === newId);
        const twin = match && customers.find((c) => c.id === match.a);
        if (twin && !(await askConfirm(`This looks like ${twin.name} (same ${match.why}). Add anyway?`))) return;
        await customersRepo.add(input);
      } else {
        await customersRepo.update(editingId, input);
      }
      setShowForm(false);
      setEditingId(null);
      await refresh();
    } catch (err) {
      setError("Failed to save customer");
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: Customer) => {
    const ok = await askConfirm(
      `Delete "${row.name}"? If income entries or invoices still use it, it is hidden from pickers instead.`,
    );
    if (!ok) return;
    await removeCustomer(row);
  };

  const removeCustomer = async (r: Customer) => {
    setError(null);
    try {
      const result = await customersRepo.remove(r.id);
      await refresh();
      if (result === "hidden") setError(`"${r.name}" is still used by an income entry or invoice, so it was hidden instead of deleted.`);
    } catch (err) {
      setError("Failed to delete customer");
      console.error(err);
    }
  };

  if (isLoading)
    return (
      <FluidContainer>
        <PageHeader title="Customers" />
        <p>Loading customers…</p>
      </FluidContainer>
    );

  return (
    <FluidContainer>
      <PageHeader title="Customers" actions={!showForm && <Button onClick={openAdd}><Plus size={14} aria-hidden /> Add customer</Button>} />

      {(error || loadError) && (
        <p className="text-sm text-destructive">{error ?? "Failed to load customers"}</p>
      )}

      {!showForm && customers.length === 0 && (
        <p className="text-[var(--neu-text-muted)]">No customers yet. Add one to start.</p>
      )}
      {!showForm && customers.length > 0 && (
        <ul className="neu-raised divide-y divide-[var(--neu-border)] rounded-[12px]">
          {customers.map((c) => (
            <li
              key={c.id}
              className="grid items-center gap-x-3 gap-y-1 px-4 py-2 text-sm md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_9rem_minmax(0,1.4fr)_auto]"
            >
              <div className="min-w-0 truncate" title={c.name}>
                <span className="font-semibold text-[var(--neu-text)]">{c.name}</span>
                {c.hidden === 1 && (
                  <span className="neu-chip ml-2 text-[var(--neu-warn)]">Hidden</span>
                )}
              </div>
              <span className="min-w-0 truncate text-[var(--neu-text-muted)]" title={[c.city, c.country].filter(Boolean).join(" · ")}>
                {[c.city, c.country].filter(Boolean).join(" · ")}
              </span>
              <span className="whitespace-nowrap text-[var(--neu-text-muted)]">{c.phone}</span>
              <div className="min-w-0 truncate" title={c.url ?? undefined}>
                {c.url && !safeHref(c.url) && <span>{c.url}</span>}
                {safeHref(c.url) && (
                  <a
                    href={safeHref(c.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--neu-accent-ink)] hover:underline"
                  >
                    {c.url}
                  </a>
                )}
              </div>
              <div className="flex items-center gap-2 whitespace-nowrap md:justify-end">
                <Button variant="outline" size="sm" onClick={() => openEdit(c)}>
                  Edit
                </Button>
                <Button variant="destructive" size="sm" onClick={() => handleDelete(c)}>
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editingId === null ? "Add customer" : "Edit customer"}</CardTitle>
            <CardDescription>
              Name is required. A website is stored as a full link; a blank field is left empty.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <SupplierFields form={form} set={set} wide />

            {formError && <p className="text-sm text-destructive">{formError}</p>}
          </CardContent>
          <CardFooter className="gap-2">
            <FormActions
              isNew={editingId === null}
              disabled={saving}
              onBack={closeForm}
              onDelete={async () => {
                const row = customers.find((c) => c.id === editingId);
                closeForm();
                if (row) await removeCustomer(row);
              }}
            />
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </CardFooter>
        </Card>
      )}
      {showForm && editingId !== null && (
        <ContactLog key={editingId} party="customer" partyId={editingId} name={customers.find((c) => c.id === editingId)?.name ?? form.name} />
      )}
    </FluidContainer>
  );
};

export default Customers;
