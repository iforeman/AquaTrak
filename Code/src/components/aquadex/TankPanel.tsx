import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useUIStore } from "../../state/ui";
import {
  fishCatalog,
  type FishSpecies,
} from "../../lib/catalog";
import {
  checkPair,
  toCompatSpecies,
  type CompatSpecies,
  type Level,
  type PairResult,
} from "../../lib/compatibility";
import { stockRepo } from "../../lib/repos/stock";
import { tanksRepo } from "../../lib/repos/tanks";
import { removalReasonsRepo, expenseCategoriesRepo } from "../../lib/repos/lookups";
import { suppliersRepo } from "../../lib/repos/suppliers";
import type { Stock, Tank, Supplier, RemovalReason, ExpenseCategory } from "../../lib/types";
import slugMap from "../../data/vendor/slugMap.json";
import { sourceFor } from "../../components/SpeciesImage";
import {
  PurchaseFields,
  RemovalFields,
  purchaseFrom,
  removalFrom,
  EMPTY_PURCHASE,
  type PurchaseDraft,
  type RemovalDraft,
} from "./StockForms";

const S = slugMap as Record<string, string>;

const toCompat = toCompatSpecies;

const LEVEL_BADGE: Record<Level, { label: string; cls: string }> = {
  ok: { label: "Compatible", cls: "neu-chip text-[var(--neu-ok)]" },
  warn: { label: "Caution", cls: "neu-chip text-[var(--neu-warn)]" },
  bad: { label: "Poor match", cls: "neu-chip text-[var(--neu-bad)]" },
  unknown: { label: "Unknown", cls: "neu-chip text-[var(--neu-text)]" },
};

export function TankPanel({ slug }: { slug: string }) {
  const selectedTankId = useUIStore((s) => s.selectedTankId);

  const [catalog, setCatalog] = useState<FishSpecies[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tank, setTank] = useState<Tank | null>(null);
  const [stock, setStock] = useState<Stock[]>([]);
  const [added, setAdded] = useState(false);

  const [adding, setAdding] = useState(false);
  const [purchase, setPurchaseState] = useState<PurchaseDraft>(EMPTY_PURCHASE);
  const setPurchase = (patch: Partial<PurchaseDraft>) =>
    setPurchaseState((p) => ({ ...p, ...patch }));

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [reasons, setReasons] = useState<RemovalReason[]>([]);

  const [removing, setRemoving] = useState<string | null>(null);
  const [removal, setRemoval] = useState<RemovalDraft>({
    qty: 1,
    reasonId: null,
    note: "",
  });
  const setRemovalPatch = (patch: Partial<RemovalDraft>) =>
    setRemoval((r) => ({ ...r, ...patch }));

  const fish = useMemo(
    () => catalog?.find((f) => f.slug === slug) ?? null,
    [catalog, slug],
  );

  useEffect(() => {
    let cancelled = false;
    fishCatalog()
      .then((c) => {
        if (!cancelled) setCatalog(c);
      })
      .catch((e) => {
        if (!cancelled) setError("Failed to load species.");
        console.error(e);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshStock = async (id: string) => {
    try {
      const [t, s] = await Promise.all([
        tanksRepo.get(id),
        stockRepo.listByTank(id),
      ]);
      setTank(t ?? null);
      setStock(s);
    } catch (e) {
      console.error("Failed to load tank stock:", e);
    }
  };
  useEffect(() => {
    if (!selectedTankId) {
      setTank(null);
      setStock([]);
      return;
    }
    setAdded(false);
    refreshStock(selectedTankId);
  }, [selectedTankId]);

  useEffect(() => {
    let cancelled = false;
    removalReasonsRepo
      .list("fauna")
      .then((rs) => {
        if (cancelled) return;
        setReasons(rs);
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

  const pairByName = useMemo(() => {
    const m = new Map<string, PairResult>();
    if (!fish) return m;
    const me = toCompat(fish);
    for (const st of stock) {
      const s = catalog?.find((f) => f.name === st.fish_id);
      const other: CompatSpecies = s
        ? toCompat(s)
        : {
            name: st.fish_id,
            maxSizeCm: 0,
            tempMinC: 0,
            tempMaxC: 0,
            phMin: 0,
            phMax: 0,
          };
      m.set(st.fish_id, checkPair(me, other));
    }
    return m;
  }, [fish, catalog, stock]);

  const handleAdd = async () => {
    if (!selectedTankId || !fish) return;
    try {
      await stockRepo.add(
        selectedTankId,
        fish.name,
        Math.max(1, fish.minGroupSize ?? 1),
        purchaseFrom(purchase),
      );
      await refreshStock(selectedTankId);
      setAdded(true);
    } catch (e) {
      console.error("Failed to add to tank:", e);
    }
  };

  const startRemove = (fishId: string) => {
    const st = stock.find((s) => s.fish_id === fishId);
    setRemoving(fishId);
    setRemoval({
      qty: st?.qty ?? 1,
      reasonId: null,
      note: "",
    });
  };

  const confirmRemove = async () => {
    if (!selectedTankId || removing == null) return;
    const fishId = removing;
    setRemoving(null);
    try {
      await stockRepo.remove(selectedTankId, fishId, removalFrom(removal));
      await refreshStock(selectedTankId);
    } catch (e) {
      console.error("Failed to remove from tank:", e);
    }
  };

  if (error) {
    return <p className="text-sm text-[var(--neu-bad)]">{error}</p>;
  }

  if (catalog === null) {
    return <p className="text-sm text-[var(--neu-text-muted)]">Loading…</p>;
  }

  if (!fish) {
    return <p className="text-sm text-[var(--neu-text-muted)]">Species not found.</p>;
  }

  const alreadyStocked = stock.some((st) => st.fish_id === fish.name);

  return (
    <div className="mt-2 w-full space-y-3">
      {selectedTankId ? (
        <div className="neu-raised p-4">
          <h2 className="text-lg font-semibold text-[var(--neu-text)] mb-1">
            Compatibility in {tank?.name ?? "this tank"}
          </h2>
          <p className="text-xs text-[var(--neu-text-muted)] mb-3">
            This species checked against every fish already in the tank.
          </p>

          {stock.length === 0 ? (
            <p className="text-sm text-[var(--neu-text-muted)]">
              No fish stocked in this tank yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {stock.map((st) => {
                const r = pairByName.get(st.fish_id);
                const level = LEVEL_BADGE[r?.level ?? "warn"];
                return (
                  <li
                    key={`${st.tank_id}-${st.fish_id}`}
                    className="neu-raised p-3 [--neu-radius:16px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/aquadex/${S[st.fish_id] ?? ""}`}
                          className="font-medium text-[var(--neu-text)] hover:text-[var(--neu-accent-ink)]"
                        >
                          {st.fish_id}
                        </Link>
                        <span className="text-xs text-[var(--neu-text-muted)] ml-2">×{st.qty}</span>
                      </div>
                      <span className={level.cls}>
                        {level.label}
                      </span>
                    </div>
                    {r && r.reasons.length > 0 ? (
                      <ul className="mt-1 list-disc pl-5 text-xs text-[var(--neu-text-muted)]">
                        {r.reasons.map((reason, i) => (
                          <li key={i}>{reason}</li>
                        ))}
                      </ul>
                    ) : null}
                    {removing === st.fish_id ? (
                      <div className="mt-2 space-y-2">
                        <RemovalFields
                          value={removal}
                          max={st.qty}
                          reasons={reasons}
                          onChange={setRemovalPatch}
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={confirmRemove}
                            className="neu-btn text-xs text-[var(--neu-bad)]"
                          >
                            Confirm removal
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemoving(null)}
                            className="neu-btn text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startRemove(st.fish_id)}
                        className="mt-2 text-xs text-[var(--neu-bad)] hover:underline"
                      >
                        Remove from tank
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="mt-3 space-y-2">
            {alreadyStocked ? (
              <span className="text-xs text-[var(--neu-text-muted)]">Already in tank.</span>
            ) : adding ? (
              <div className="space-y-2">
                <PurchaseFields
                  value={purchase}
                  onChange={setPurchase}
                  suppliers={suppliers}
                  expenseCategories={expenseCategories}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleAdd()}
                    className="neu-btn-primary text-sm"
                  >
                    Confirm add
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdding(false)}
                    className="neu-btn text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="neu-btn-primary text-sm"
                >
                  Add {fish.name} to {tank?.name ?? "tank"}{
                    fish.minGroupSize ? ` (×${fish.minGroupSize})` : ""
                  }
                </button>
                {added && (
                  <span className="ml-2 text-xs text-[var(--neu-ok)]">Added to tank.</span>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <p className="text-sm text-[var(--neu-text-muted)]">
          Pick a tank in the Tank picker to add this.
        </p>
      )}

      <div className="text-xs text-[var(--neu-text-muted)] text-right">
        <span>Photo: {sourceFor(fish.slug ?? slug)}</span>
      </div>
    </div>
  );
}
