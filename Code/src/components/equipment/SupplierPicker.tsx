import { useState } from 'react';
import type { Supplier } from '../../lib/types';
import { suppliersRepo } from '../../lib/repos/suppliers';
import { emptySupplierForm, supplierFormError, supplierInputOf, type SupplierForm } from '../../lib/supplierForm';
import * as dialog from '../ui/dialog';
import { Button } from '../ui/button';
import { FormActions } from '../ui/formActions';
import { SupplierFields } from '../SupplierFields';

export const NEW_SUPPLIER = '__new__';

export function findSupplierByName(list: readonly Supplier[], name: string): Supplier | undefined {
  const n = name.trim().toLowerCase();
  return n ? list.find((s) => s.name.trim().toLowerCase() === n) : undefined;
}

export async function addSupplierFromForm(list: readonly Supplier[], form: SupplierForm): Promise<Supplier> {
  const problem = supplierFormError(form);
  if (problem) throw new Error(problem);
  const existing = findSupplierByName(list, form.name);
  if (existing) throw new Error(`"${existing.name}" is already on file. Pick it from the Supplier list.`);
  const hidden = findSupplierByName(await suppliersRepo.list({ includeHidden: true }), form.name);
  if (hidden) throw new Error(`"${hidden.name}" is on file but hidden. Show it again on the Suppliers screen.`);
  return suppliersRepo.add({ ...supplierInputOf(form), hidden: false });
}

export function SupplierDialog({
  open,
  suppliers,
  onClose,
  onSaved,
}: {
  open: boolean;
  suppliers: readonly Supplier[];
  onClose: () => void;
  onSaved: (supplier: Supplier) => void;
}) {
  const [form, setForm] = useState<SupplierForm>(emptySupplierForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof SupplierForm>(key: K, value: SupplierForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const close = () => {
    setForm(emptySupplierForm());
    setError(null);
    onClose();
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const supplier = await addSupplierFromForm(suppliers, form);
      onSaved(supplier);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog.Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <dialog.DialogContent className="w-[calc(100%-2rem)] max-w-2xl sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
        <dialog.DialogHeader>
          <dialog.DialogTitle>Add supplier</dialog.DialogTitle>
          <dialog.DialogDescription>
            Name is required. It is saved to Suppliers and picked for this equipment.
          </dialog.DialogDescription>
        </dialog.DialogHeader>
        <SupplierFields form={form} set={set} autoFocus showHiddenToggle={false} />
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <FormActions isNew disabled={saving} onBack={close} onDelete={close} />
          <Button type="button" onClick={() => void save()} disabled={saving}>
            {saving ? 'Saving…' : 'Save supplier'}
          </Button>
        </div>
      </dialog.DialogContent>
    </dialog.Dialog>
  );
}

export function SupplierPicker({
  suppliers,
  value,
  onChange,
  onAdded,
  className = 'neu-inset w-full',
}: {
  suppliers: readonly Supplier[];
  value: number | null;
  onChange: (id: number | null) => void;
  onAdded: (supplier: Supplier) => void;
  className?: string;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <>
      <select
        aria-label="Supplier"
        className={className}
        value={value != null ? String(value) : ''}
        onChange={(e) => {
          const v = e.target.value;
          if (v === NEW_SUPPLIER) setAdding(true);
          else onChange(v === '' ? null : Number(v));
        }}
      >
        <option value="">—</option>
        {suppliers.map((s) => (
          <option key={s.id} value={String(s.id)}>
            {s.name}
          </option>
        ))}
        <option value={NEW_SUPPLIER}>+ Add a new supplier…</option>
      </select>
      <SupplierDialog
        open={adding}
        suppliers={suppliers}
        onClose={() => setAdding(false)}
        onSaved={(s) => {
          onAdded(s);
          onChange(s.id);
        }}
      />
    </>
  );
}

export default SupplierPicker;
