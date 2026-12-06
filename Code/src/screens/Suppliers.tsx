import { useEffect, useState } from "react";
import { suppliersRepo } from "../lib/repos/suppliers";
import type { Supplier } from "../lib/types";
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

const Suppliers = () => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SupplierForm>(emptySupplierForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof SupplierForm>(key: K, value: SupplierForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const refresh = async () => {
    try {
      setLoading(true);
      setError(null);
      setSuppliers(await suppliersRepo.list({ includeHidden: true }));
    } catch (err) {
      setError("Failed to load suppliers");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptySupplierForm());
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = (row: Supplier) => {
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
        const match = contactDuplicates([...suppliers, { ...input, id: newId }]).find((d) => d.b === newId);
        const twin = match && suppliers.find((s) => s.id === match.a);
        if (twin && !(await askConfirm(`This looks like ${twin.name} (same ${match.why}). Add anyway?`))) return;
        await suppliersRepo.add(input);
      } else {
        await suppliersRepo.update(editingId, input);
      }
      setShowForm(false);
      setEditingId(null);
      await refresh();
    } catch (err) {
      setError("Failed to save supplier");
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: Supplier) => {
    const ok = await askConfirm(
      `Delete "${row.name}"? If equipment, fish or plants still use it, it is hidden from pickers instead.`,
    );
    if (!ok) return;
    await removeSupplier(row);
  };

  const removeSupplier = async (r: Supplier) => {
    setError(null);
    try {
      const result = await suppliersRepo.remove(r.id);
      await refresh();
      if (result === "hidden") setError(`"${r.name}" is still used by a cost record, so it was hidden instead of deleted.`);
    } catch (err) {
      setError("Failed to delete supplier");
      console.error(err);
    }
  };

  if (loading)
    return (
      <FluidContainer>
        <PageHeader title="Suppliers" />
        <p>Loading suppliers…</p>
      </FluidContainer>
    );

  return (
    <FluidContainer>
      <PageHeader title="Suppliers" actions={!showForm && <Button onClick={openAdd}><Plus size={14} aria-hidden /> Add supplier</Button>} />

      {error && <p className="text-sm text-destructive">{error}</p>}

      {!showForm && suppliers.length === 0 && (
        <p className="text-[var(--neu-text-muted)]">No suppliers yet. Add one to start.</p>
      )}
      {!showForm && suppliers.length > 0 && (
        <ul className="neu-raised divide-y divide-[var(--neu-border)] rounded-[12px]">
          {suppliers.map((s) => (
            <li
              key={s.id}
              className="grid items-center gap-x-3 gap-y-1 px-4 py-2 text-sm md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_9rem_minmax(0,1.4fr)_auto]"
            >
              <div className="min-w-0 truncate" title={s.name}>
                <span className="font-semibold text-[var(--neu-text)]">{s.name}</span>
                {s.hidden === 1 && (
                  <span className="neu-chip ml-2 text-[var(--neu-warn)]">Hidden</span>
                )}
              </div>
              <span className="min-w-0 truncate text-[var(--neu-text-muted)]" title={[s.city, s.country].filter(Boolean).join(" · ")}>
                {[s.city, s.country].filter(Boolean).join(" · ")}
              </span>
              <span className="whitespace-nowrap text-[var(--neu-text-muted)]">{s.phone}</span>
              <div className="min-w-0 truncate" title={s.url ?? undefined}>
                {s.url && !safeHref(s.url) && <span>{s.url}</span>}
                {safeHref(s.url) && (
                  <a
                    href={safeHref(s.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--neu-accent-ink)] hover:underline"
                  >
                    {s.url}
                  </a>
                )}
              </div>
              <div className="flex items-center gap-2 whitespace-nowrap md:justify-end">
                <Button variant="outline" size="sm" onClick={() => openEdit(s)}>
                  Edit
                </Button>
                <Button variant="destructive" size="sm" onClick={() => handleDelete(s)}>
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
            <CardTitle>{editingId === null ? "Add supplier" : "Edit supplier"}</CardTitle>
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
                const row = suppliers.find((s) => s.id === editingId);
                closeForm();
                if (row) await removeSupplier(row);
              }}
            />
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </CardFooter>
        </Card>
      )}
      {showForm && editingId !== null && (
        <ContactLog key={editingId} party="supplier" partyId={editingId} name={suppliers.find((s) => s.id === editingId)?.name ?? form.name} />
      )}
    </FluidContainer>
  );
};

export default Suppliers;
