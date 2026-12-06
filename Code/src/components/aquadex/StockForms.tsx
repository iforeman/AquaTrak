import type {
  StockPurchase,
  StockRemoval,
} from "../../lib/repos/stock";
import type {
  Supplier,
  ExpenseCategory,
  RemovalReason,
} from "../../lib/types";

export type PurchaseDraft = {
  unitCost: string;
  purchasedIso: string;
  supplierId: string;
  sourceUrl: string;
  expenseCategoryId: string;
};

export const EMPTY_PURCHASE: PurchaseDraft = {
  unitCost: "",
  purchasedIso: "",
  supplierId: "",
  sourceUrl: "",
  expenseCategoryId: "",
};

export function purchaseFrom(d: PurchaseDraft): StockPurchase | undefined {
  const unitCost =
    d.unitCost.trim() !== "" && !Number.isNaN(Number(d.unitCost))
      ? Number(d.unitCost)
      : undefined;
  const supplierId =
    d.supplierId.trim() !== "" ? Number(d.supplierId) : undefined;
  const expenseCategoryId =
    d.expenseCategoryId.trim() !== ""
      ? Number(d.expenseCategoryId)
      : undefined;
  const sourceUrl = d.sourceUrl.trim() || undefined;
  const purchasedIso = d.purchasedIso || undefined;
  const purchase: StockPurchase = {
    unitCost,
    supplierId,
    sourceUrl,
    expenseCategoryId,
    purchasedIso,
  };
  return Object.values(purchase).some((v) => v != null) ? purchase : undefined;
}

export type RemovalDraft = {
  qty: number;
  reasonId: number | null;
  note: string;
};

export function removalFrom(d: RemovalDraft): StockRemoval {
  return {
    qty: d.qty,
    reasonId: d.reasonId ?? undefined,
    note: d.note.trim() || undefined,
  };
}

export interface PurchaseFieldsProps {
  value: PurchaseDraft;
  onChange: (patch: Partial<PurchaseDraft>) => void;
  suppliers: Supplier[];
  expenseCategories: ExpenseCategory[];
}

export function PurchaseFields({
  value,
  onChange,
  suppliers,
  expenseCategories,
}: PurchaseFieldsProps) {
  return (
    <div className="space-y-2 neu-pressed p-3">
      <label className="block text-xs text-[var(--neu-text)]">
        <span className="mb-0.5 block">Unit cost</span>
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={value.unitCost}
          onChange={(e) => onChange({ unitCost: e.target.value })}
          className="neu-inset w-full p-1 text-sm"
        />
      </label>
      <label className="block text-xs text-[var(--neu-text)]">
        <span className="mb-0.5 block">Purchased</span>
        <input
          type="date"
          value={value.purchasedIso}
          onChange={(e) => onChange({ purchasedIso: e.target.value })}
          className="neu-inset w-full p-1 text-sm"
        />
      </label>
      <label className="block text-xs text-[var(--neu-text)]">
        <span className="mb-0.5 block">Supplier</span>
        <select
          value={value.supplierId}
          onChange={(e) => onChange({ supplierId: e.target.value })}
          className="neu-inset w-full p-1 text-sm"
        >
          <option value=""></option>
          {suppliers.map((s) => (
            <option key={s.id} value={String(s.id)}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs text-[var(--neu-text)]">
        <span className="mb-0.5 block">Source URL</span>
        <input
          type="text"
          value={value.sourceUrl}
          onChange={(e) => onChange({ sourceUrl: e.target.value })}
          className="neu-inset w-full p-1 text-sm"
        />
      </label>
      <label className="block text-xs text-[var(--neu-text)]">
        <span className="mb-0.5 block">Expense category</span>
        <select
          value={value.expenseCategoryId}
          onChange={(e) => onChange({ expenseCategoryId: e.target.value })}
          className="neu-inset w-full p-1 text-sm"
        >
          <option value=""></option>
          {expenseCategories.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export interface RemovalFieldsProps {
  value: RemovalDraft;
  max: number;
  reasons: RemovalReason[];
  onChange: (patch: Partial<RemovalDraft>) => void;
}

export function RemovalFields({
  value,
  max,
  reasons,
  onChange,
}: RemovalFieldsProps) {
  return (
    <div className="space-y-2 neu-pressed p-3">
      <label className="flex items-center gap-1 text-xs text-[var(--neu-text)]">
        <span>Quantity</span>
        <input
          type="number"
          min={1}
          max={max}
          value={value.qty}
          onChange={(e) =>
            onChange({ qty: Math.min(max, Math.max(1, Number(e.target.value) || 1)) })
          }
          className="neu-inset w-16 px-1 py-0.5 text-xs"
        />
      </label>
      <label className="block text-xs text-[var(--neu-text)]">
        <span className="mb-0.5 block">Reason</span>
        <select
          value={value.reasonId ?? ""}
          onChange={(e) =>
            onChange({
              reasonId: e.target.value ? Number(e.target.value) : null,
            })
          }
          className="neu-inset w-full p-1 text-sm"
        >
          <option value="">No reason</option>
          {reasons.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs text-[var(--neu-text)]">
        <span className="mb-0.5 block">Note</span>
        <input
          type="text"
          value={value.note}
          onChange={(e) => onChange({ note: e.target.value })}
          className="neu-inset w-full p-1 text-sm"
        />
      </label>
    </div>
  );
}
