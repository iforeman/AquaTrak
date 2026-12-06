import { useEffect, useState } from "react";
import { useUIStore } from "../../state/ui";
import { tanksRepo } from "../../lib/repos/tanks";
import { stockRepo, type StockView } from "../../lib/repos/stock";
import {
  removalReasonsRepo,
  expenseCategoriesRepo,
} from "../../lib/repos/lookups";
import { suppliersRepo } from "../../lib/repos/suppliers";
import type {
  Supplier,
  RemovalReason,
  ExpenseCategory,
} from "../../lib/types";
import {
  PurchaseFields,
  RemovalFields,
  purchaseFrom,
  removalFrom,
  EMPTY_PURCHASE,
  type PurchaseDraft,
  type RemovalDraft,
} from "./StockForms";

export function InvertTankPanel({ name }: { name: string }) {
  const selectedTankId = useUIStore((s) => s.selectedTankId);

  const [tankName, setTankName] = useState<string | null>(null);
  const [stock, setStock] = useState<StockView[]>([]);

  const [qty, setQty] = useState(1);
  const [purchase, setPurchaseState] = useState<PurchaseDraft>(EMPTY_PURCHASE);
  const setPurchase = (patch: Partial<PurchaseDraft>) =>
    setPurchaseState((p) => ({ ...p, ...patch }));

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [faunaReasons, setFaunaReasons] = useState<RemovalReason[]>([]);

  const [removing, setRemoving] = useState(false);
  const [removal, setRemoval] = useState<RemovalDraft>({
    qty: 1,
    reasonId: null,
    note: "",
  });
  const setRemovalPatch = (patch: Partial<RemovalDraft>) =>
    setRemoval((r) => ({ ...r, ...patch }));

  const refresh = async (id: string) => {
    try {
      const [t, s] = await Promise.all([
        tanksRepo.get(id),
        stockRepo.listByTank(id),
      ]);
      if (useUIStore.getState().selectedTankId !== id) return;
      setTankName(t?.name ?? null);
      setStock(s);
    } catch (e) {
      console.error("Failed to load tank inverts:", e);
    }
  };
  useEffect(() => {
    setRemoving(false);
    if (!selectedTankId) {
      setTankName(null);
      setStock([]);
      return;
    }
    refresh(selectedTankId);
  }, [selectedTankId]);

  useEffect(() => {
    let cancelled = false;
    removalReasonsRepo
      .list("fauna")
      .then((rs) => {
        if (cancelled) return;
        setFaunaReasons(rs);
        const de = rs.find((r) => r.name === "Deceased");
        if (de) setRemoval((r) => ({ ...r, reasonId: de.id }));
      })
      .catch((e) => console.error(e));
    suppliersRepo
      .list()
      .then((s) => {
        if (!cancelled) setSuppliers(s);
      })
      .catch((e) => console.error(e));
    expenseCategoriesRepo
      .list()
      .then((c) => {
        if (cancelled) return;
        setExpenseCategories(c);
        const livestock = c.find((x) => x.name === "Livestock");
        if (livestock) setPurchase({ expenseCategoryId: String(livestock.id) });
      })
      .catch((e) => console.error(e));
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAdd = async () => {
    if (!selectedTankId) return;
    try {
      await stockRepo.add(selectedTankId, name, qty, purchaseFrom(purchase));
      await refresh(selectedTankId);
      setQty(1);
      setPurchaseState((p) => ({ ...EMPTY_PURCHASE, expenseCategoryId: p.expenseCategoryId }));
    } catch (e) {
      console.error("Failed to add invertebrate:", e);
    }
  };

  const startRemove = () => {
    const owned = stock.find((s) => s.fish_id === name);
    setRemoving(true);
    setRemoval((r) => ({ ...r, qty: owned?.qty ?? r.qty, note: "" }));
  };

  const confirmRemove = async () => {
    if (!selectedTankId || !removing) return;
    try {
      await stockRepo.remove(selectedTankId, name, removalFrom(removal));
      setRemoving(false);
      await refresh(selectedTankId);
    } catch (e) {
      console.error("Failed to remove invertebrate:", e);
    }
  };

  if (!selectedTankId) {
    return (
      <p className="text-sm text-[var(--neu-text-muted)]">
        Pick a tank in the Tank picker to add this.
      </p>
    );
  }

  const owned = stock.find((s) => s.fish_id === name);
  const qtyInTank = owned?.qty ?? 0;

  return (
    <div className="neu-raised p-5">
      <p className="text-xs text-[var(--neu-text-muted)] mb-3">
        No compatibility data for this invertebrate yet, so check its tank mates yourself.
      </p>

      <p className="text-sm text-[var(--neu-text-muted)]">
        {owned ? `${qtyInTank} in ${tankName ?? "this tank"}` : `Not in ${tankName ?? "this tank"}`}
      </p>

      <div className="mt-3 space-y-2">
        {owned ? (
          removing ? (
            <div className="space-y-2">
              <RemovalFields
                value={removal}
                max={qtyInTank}
                reasons={faunaReasons}
                onChange={setRemovalPatch}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void confirmRemove()}
                  className="neu-btn text-xs text-[var(--neu-bad)]"
                >
                  Confirm remove
                </button>
                <button
                  type="button"
                  onClick={() => setRemoving(false)}
                  className="neu-btn text-xs"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => startRemove()}
              className="neu-btn text-xs text-[var(--neu-bad)]"
            >
              Remove
            </button>
          )
        ) : (
          <div className="space-y-2">
            <label className="block text-sm font-medium">
              <span className="mb-0.5 block">Quantity</span>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value) || 1)}
                className="neu-inset w-20 p-1 text-sm"
              />
            </label>
            <PurchaseFields
              value={purchase}
              onChange={setPurchase}
              suppliers={suppliers}
              expenseCategories={expenseCategories}
            />
            <button
              type="button"
              onClick={() => void handleAdd()}
              className="neu-btn-primary text-sm"
            >
              Add to {tankName ?? "this tank"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default InvertTankPanel;
