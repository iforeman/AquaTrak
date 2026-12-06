import { useEffect, useId, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Customer, Supplier } from "../../lib/types";
import { useTanks } from "../../hooks/useTanks";
import {
  budgetRepo,
  type BudgetEntryInput,
} from "../../lib/repos/budget";
import { suppliersRepo } from "../../lib/repos/suppliers";
import { customersRepo } from "../../lib/repos/customers";
import { expenseCategoriesRepo } from "../../lib/repos/lookups";
import { formatMoney, localIsoDate, useMoney } from "../../lib/money";
import { Button } from "../ui/button";
import { FormActions } from "../ui/formActions";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "../ui/dialog";

export const ENTRY_LINES: Record<"expense" | "income", string[]> = {
  expense: ["other", "tank", "equipment", "electricity", "fish", "plant", "invert"],
  income: ["other", "fish", "plant", "invert"],
};

export interface BudgetEntryFormValues {
  item: string; // the entry's display label
  itemId: string; // a catalog item id, or "" for a typed one-off
  line: string;
  categoryId: string; // "" = none
  supplierId: string; // "" = none
  customerId: string; // 35-build-01: income only, "" = none
  tankId: string; // "" = all tanks (a null tank_id)
  unitPrice: number;
  quantity: number;
  date: string; // "YYYY-MM-DD"
  notes: string;
}

export const emptyEntryForm = (kind: "expense" | "income"): BudgetEntryFormValues => ({
  item: "",
  itemId: "",
  line: ENTRY_LINES[kind][0] ?? "other",
  categoryId: "",
  supplierId: "",
  customerId: "",
  tankId: "",
  unitPrice: 0,
  quantity: 1,
  date: localIsoDate(),
  notes: "",
});

export function validEntry(f: BudgetEntryFormValues): boolean {
  return f.item.trim() !== "" && f.unitPrice >= 0 && f.quantity > 0;
}

const optionalId = (v: string): number | null => (v.trim() === "" ? null : Number(v));

const BudgetEntryForm = ({ kind }: { kind: "expense" | "income" }) => {
  const queryClient = useQueryClient();
  const { currency } = useMoney();
  const { data: tanks } = useTanks();
  const listId = useId();

  const [form, setForm] = useState<BudgetEntryFormValues>(() => emptyEntryForm(kind));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [items, setItems] = useState<Awaited<ReturnType<typeof budgetRepo.listItems>>>([]);
  const [categories, setCategories] = useState<Awaited<ReturnType<typeof expenseCategoriesRepo.list>>>([]);
  const { data: suppliers = [] } = useQuery<Supplier[]>({
    queryKey: ["suppliers"],
    queryFn: () => suppliersRepo.list(),
  });
  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["customers"],
    queryFn: () => customersRepo.list(),
    enabled: kind === "income",
  });
  const [newOpen, setNewOpen] = useState(false);
  const [newDesignation, setNewDesignation] = useState("");
  const [newCategoryId, setNewCategoryId] = useState("");
  const [newUnitPrice, setNewUnitPrice] = useState("");
  const [newHidden, setNewHidden] = useState(false);

  const reload = () => {
    const failed = (e: unknown) => {
      console.error(e);
      setLoadError("Could not load budget data");
    };
    setLoadError(null);
    void budgetRepo.listItems().then(setItems).catch(failed);
    void expenseCategoriesRepo.list().then(setCategories).catch(failed);
    void queryClient.invalidateQueries({ queryKey: ["suppliers"] });
  };
  useEffect(() => {
    reload();
  }, []);

  const onItem = (value: string) => {
    const match = items.find((i) => i.designation.toLowerCase() === value.trim().toLowerCase());
    setForm((f) => ({
      ...f,
      item: value,
      itemId: match ? String(match.id) : "",
      categoryId: match ? (match.category_id != null ? String(match.category_id) : "") : f.categoryId,
      unitPrice: match && match.unit_price != null ? match.unit_price : f.unitPrice,
    }));
  };

  const total = form.unitPrice * form.quantity;

  const reset = () => {
    setForm(emptyEntryForm(kind));
    setError(null);
  };

  const handleSave = async () => {
    if (!validEntry(form)) return;
    setSaving(true);
    setError(null);
    const input: BudgetEntryInput = {
      kind,
      line: form.line,
      item_id: optionalId(form.itemId),
      label: form.item.trim(),
      category_id: optionalId(form.categoryId),
      supplier_id: optionalId(form.supplierId),
      customer_id: kind === "income" ? optionalId(form.customerId) : null, // 35-build-01
      tank_id: form.tankId === "" ? null : form.tankId,
      unit_price: form.unitPrice,
      quantity: form.quantity,
      date_iso: form.date,
      notes: form.notes.trim() === "" ? null : form.notes.trim(),
    };
    try {
      await budgetRepo.addEntry(input);
      await queryClient.invalidateQueries({ queryKey: ["budget"] });
      reset();
    } catch (e) {
      setError(String((e as { message?: string })?.message ?? e));
    } finally {
      setSaving(false);
    }
  };

  const handleNewItem = async () => {
    const designation = newDesignation.trim();
    if (designation === "") return;
    setSaving(true);
    setError(null);
    try {
      const created = await budgetRepo.addItem({
        designation,
        category_id: optionalId(newCategoryId),
        unit_price: newUnitPrice.trim() === "" ? null : Number(newUnitPrice),
        hidden: newHidden ? 1 : 0,
      });
      setNewOpen(false);
      setNewDesignation("");
      setNewCategoryId("");
      setNewUnitPrice("");
      setNewHidden(false);
      await queryClient.invalidateQueries({ queryKey: ["budget"] });
      reload();
      if (!created.hidden) {
        setForm((f) => ({
          ...f,
          item: created.designation,
          itemId: String(created.id),
          categoryId: created.category_id != null ? String(created.category_id) : "",
          unitPrice: created.unit_price ?? 0,
        }));
      }
    } catch (e) {
      setError(String((e as { message?: string })?.message ?? e));
    } finally {
      setSaving(false);
    }
  };

  const allTanks = form.tankId === "";
  const set = <K extends keyof BudgetEntryFormValues>(k: K, v: BudgetEntryFormValues[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="p-4">
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--neu-text-muted)]">
        New {kind}
      </h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${listId}-item`}>Item</Label>
          <div className="flex gap-2">
            <Input
              id={`${listId}-item`}
              list={`${listId}-items`}
              value={form.item}
              onChange={(e) => onItem(e.target.value)}
              placeholder="e.g. Filter media"
            />
            <Button variant="outline" type="button" onClick={() => setNewOpen(true)}>
              New item
            </Button>
          </div>
          <datalist id={`${listId}-items`}>
            {items.map((i) => (
              <option key={i.id} value={i.designation} />
            ))}
          </datalist>
        </div>

        <div className="space-y-1">
          <Label htmlFor={`${listId}-line`}>Line</Label>
          <select
            id={`${listId}-line`}
            className="neu-inset w-full"
            value={form.line}
            onChange={(e) => set("line", e.target.value)}
          >
            {ENTRY_LINES[kind].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label htmlFor={`${listId}-category`}>Category</Label>
          <select
            id={`${listId}-category`}
            className="neu-inset w-full"
            value={form.categoryId}
            onChange={(e) => set("categoryId", e.target.value)}
          >
            <option value="">— none —</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {kind === "income" ? (
          <div className="space-y-1">
            <Label htmlFor={`${listId}-customer`}>Customer</Label>
            <select
              id={`${listId}-customer`}
              className="neu-inset w-full"
              value={form.customerId}
              onChange={(e) => set("customerId", e.target.value)}
            >
              <option value="">— None —</option>
              {customers.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="space-y-1">
            <Label htmlFor={`${listId}-store`}>Store</Label>
            <select
              id={`${listId}-store`}
              className="neu-inset w-full"
              value={form.supplierId}
              onChange={(e) => set("supplierId", e.target.value)}
            >
              <option value="">— none —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <input
              id={`${listId}-all`}
              type="checkbox"
              checked={allTanks}
              onChange={(e) =>
                set("tankId", e.target.checked ? "" : tanks?.[0]?.id ?? "")
              }
            />
            <Label htmlFor={`${listId}-all`}>All tanks</Label>
          </div>
          <Label htmlFor={`${listId}-tank`} className="sr-only">
            Aquarium
          </Label>
          <select
            id={`${listId}-tank`}
            className="neu-inset w-full"
            disabled={allTanks}
            value={form.tankId}
            onChange={(e) => set("tankId", e.target.value)}
          >
            {(tanks ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label htmlFor={`${listId}-price`}>Unit price</Label>
          <Input
            id={`${listId}-price`}
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={form.unitPrice}
            onChange={(e) => set("unitPrice", e.target.value === "" ? 0 : Number(e.target.value))}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor={`${listId}-qty`}>Quantity</Label>
          <Input
            id={`${listId}-qty`}
            type="number"
            min={1}
            step="1"
            value={form.quantity}
            onChange={(e) => set("quantity", e.target.value === "" ? 1 : Number(e.target.value))}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor={`${listId}-date`}>Date</Label>
          <Input
            id={`${listId}-date`}
            type="date"
            value={form.date}
            onChange={(e) => set("date", e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <Label>Total</Label>
          <div className="neu-pressed flex items-center rounded-xl px-3 py-2 text-sm tabular-nums text-[var(--neu-accent-ink)]">
            {formatMoney(total, currency)}
          </div>
        </div>

        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor={`${listId}-notes`}>Notes</Label>
          <textarea
            id={`${listId}-notes`}
            rows={2}
            className="neu-inset w-full text-sm"
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </div>
      </div>

      {loadError && <p className="mt-3 text-sm text-[var(--neu-bad)]">{loadError}</p>}
      {error && <p className="mt-3 text-sm text-[var(--neu-bad)]">{error}</p>}

      <div className="mt-4 flex gap-2">
        <Button onClick={handleSave} disabled={saving || !validEntry(form)}>
          {saving ? "Saving…" : `Add ${kind}`}
        </Button>
        <Button type="button" variant="outline" disabled={saving} onClick={() => window.history.back()}>
          Back
        </Button>
        <Button type="button" variant="outline" disabled={saving} onClick={reset}>
          Clear
        </Button>
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent aria-label="New item">
          <DialogTitle>New item</DialogTitle>
          <DialogDescription>Add it to the catalog the Item picker offers.</DialogDescription>
          <div className="grid gap-3">
            <div className="space-y-1">
              <Label htmlFor={`${listId}-new-designation`}>Designation</Label>
              <Input
                id={`${listId}-new-designation`}
                value={newDesignation}
                onChange={(e) => setNewDesignation(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${listId}-new-category`}>Category</Label>
              <select
                id={`${listId}-new-category`}
                className="neu-inset w-full"
                value={newCategoryId}
                onChange={(e) => setNewCategoryId(e.target.value)}
              >
                <option value="">— none —</option>
                {categories.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${listId}-new-price`}>Unit price</Label>
              <Input
                id={`${listId}-new-price`}
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={newUnitPrice}
                onChange={(e) => setNewUnitPrice(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                id={`${listId}-new-hidden`}
                type="checkbox"
                checked={newHidden}
                onChange={(e) => setNewHidden(e.target.checked)}
              />
              <Label htmlFor={`${listId}-new-hidden`}>Don't view in the items list</Label>
            </div>
          </div>
          <DialogFooter>
            <FormActions
              isNew
              onBack={() => setNewOpen(false)}
              onDelete={() => {
                setNewDesignation("");
                setNewCategoryId("");
                setNewUnitPrice("");
                setNewHidden(false);
                setNewOpen(false);
              }}
            />
            <Button type="button" onClick={handleNewItem} disabled={newDesignation.trim() === ""}>
              Add item
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BudgetEntryForm;
