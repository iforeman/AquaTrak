import { useEffect, useMemo, useState } from "react";
import { useUIStore } from "../../state/ui";
import { plantCatalog, type Plant } from "../../lib/catalog";
import { plantStockRepo } from "../../lib/repos/plantStock";
import { tanksRepo } from "../../lib/repos/tanks";
import {
  removalReasonsRepo,
  expenseCategoriesRepo,
} from "../../lib/repos/lookups";
import { suppliersRepo } from "../../lib/repos/suppliers";
import type {
  PlantStock,
  Supplier,
  RemovalReason,
  ExpenseCategory,
} from "../../lib/types";
import { showMessage } from "../../lib/confirm";
import { plantSuits, type LightLevel } from "../../lib/plantFit";
import {
  PurchaseFields,
  RemovalFields,
  purchaseFrom,
  removalFrom,
  EMPTY_PURCHASE,
  type PurchaseDraft,
  type RemovalDraft,
} from "./StockForms";

const LIGHT_LEVELS: LightLevel[] = ["Low", "Medium", "High"];

export function plantVerdict(suits: boolean, tankName: string): string {
  return suits
    ? `Suits ${tankName}`
    : `Needs more light or CO₂ than ${tankName} has`;
}

export function PlantTankPanel({ name }: { name: string }) {
  const selectedTankId = useUIStore((s) => s.selectedTankId);

  const [catalog, setCatalog] = useState<Plant[] | null>(null);
  const [tankName, setTankName] = useState<string | null>(null);
  const [stock, setStock] = useState<PlantStock[]>([]);
  const [light, setLight] = useState<LightLevel>("Low");
  const [co2, setCo2] = useState(false);

  const [stems, setStems] = useState(1);
  const [purchase, setPurchaseState] = useState<PurchaseDraft>(EMPTY_PURCHASE);
  const setPurchase = (patch: Partial<PurchaseDraft>) =>
    setPurchaseState((p) => ({ ...p, ...patch }));

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>([]);
  const [floraReasons, setFloraReasons] = useState<RemovalReason[]>([]);

  const [removing, setRemoving] = useState(false);
  const [removal, setRemoval] = useState<RemovalDraft>({
    qty: 1,
    reasonId: null,
    note: "",
  });
  const setRemovalPatch = (patch: Partial<RemovalDraft>) =>
    setRemoval((r) => ({ ...r, ...patch }));

  const plant = useMemo(
    () => catalog?.find((p) => p.name === name) ?? null,
    [catalog, name],
  );

  useEffect(() => {
    let cancelled = false;
    plantCatalog()
      .then((c) => {
        if (!cancelled) setCatalog(c);
      })
      .catch((e) => console.error("Failed to load plants:", e));
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = async (id: string) => {
    try {
      const [t, s, cfg] = await Promise.all([
        tanksRepo.get(id),
        plantStockRepo.listByTank(id),
        tanksRepo.getPlantConfig(id),
      ]);
      const lightVal = cfg.light;
      if (useUIStore.getState().selectedTankId !== id) return;
      setTankName(t?.name ?? null);
      setStock(s);
      const lightOk = (LIGHT_LEVELS as string[]).includes(lightVal);
      setLight(lightOk ? (lightVal as LightLevel) : "Low");
      setCo2(cfg.co2);
    } catch (e) {
      console.error("Failed to load tank plants:", e);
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
      .list("flora")
      .then((rs) => {
        if (cancelled) return;
        setFloraReasons(rs);
        const dmm = rs.find((r) => r.name === "Died / melted");
        if (dmm) setRemoval((r) => ({ ...r, reasonId: dmm.id }));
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
        const plantsCat = c.find((x) => x.name === "Plants");
        if (plantsCat) setPurchase({ expenseCategoryId: String(plantsCat.id) });
      })
      .catch((e) => console.error(e));
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLightChange = async (value: LightLevel) => {
    try {
      if (selectedTankId) await tanksRepo.setPlantConfig(selectedTankId, { light: value });
      setLight(value);
    } catch (e) {
      await showMessage(`Could not save the light level: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleCo2Change = async (value: boolean) => {
    try {
      if (selectedTankId) await tanksRepo.setPlantConfig(selectedTankId, { co2: value });
      setCo2(value);
    } catch (e) {
      await showMessage(`Could not save the CO2 setting: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleAdd = async () => {
    if (!selectedTankId) return;
    try {
      await plantStockRepo.add(selectedTankId, name, stems, purchaseFrom(purchase));
      await refresh(selectedTankId);
      setStems(1);
      setPurchaseState((p) => ({ ...EMPTY_PURCHASE, expenseCategoryId: p.expenseCategoryId }));
    } catch (e) {
      console.error("Failed to add plant:", e);
    }
  };

  const startRemove = () => {
    const owned = stock.find((s) => s.plant_id === name);
    setRemoving(true);
    setRemoval((r) => ({ ...r, qty: owned?.qty ?? r.qty, note: "" }));
  };

  const confirmRemove = async () => {
    if (!selectedTankId || !removing) return;
    try {
      await plantStockRepo.remove(selectedTankId, name, removalFrom(removal));
      setRemoving(false);
      await refresh(selectedTankId);
    } catch (e) {
      console.error("Failed to remove plant:", e);
    }
  };

  if (!selectedTankId) {
    return (
      <p className="text-sm text-[var(--neu-text-muted)]">
        Pick a tank in the Tank picker to add this.
      </p>
    );
  }

  const env = { light, co2 };
  const owned = stock.find((s) => s.plant_id === name);
  const qty = owned?.qty ?? 0;
  const suits = plant ? plantSuits(plant, env) : false;
  const verdict = plantVerdict(suits, tankName ?? "this tank");

  return (
    <div className="neu-raised p-5">
      <p className="text-xs text-[var(--neu-text-muted)] mb-3">
        Plant it in {tankName ?? "this tank"}.
      </p>

      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="plantpanel-light" className="block text-sm font-medium mb-1">
            Light
          </label>
          <select
            id="plantpanel-light"
            value={light}
            onChange={(e) => void handleLightChange(e.target.value as LightLevel)}
            className="neu-inset"
          >
            {LIGHT_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <input
            id="plantpanel-co2"
            type="checkbox"
            checked={co2}
            onChange={(e) => void handleCo2Change(e.target.checked)}
            className="h-4 w-4"
          />
          <label htmlFor="plantpanel-co2" className="text-sm font-medium">
            CO₂
          </label>
        </div>
      </div>

      <div className="mt-3 space-y-3">
        {plant && (
          <span
            className={`neu-chip ${suits ? "text-[var(--neu-ok)]" : "text-[var(--neu-warn)]"}`}
          >
            {verdict}
          </span>
        )}

        <p className="text-sm text-[var(--neu-text-muted)]">
          {owned ? `${qty} in ${tankName ?? "this tank"}` : `Not in ${tankName ?? "this tank"}`}
        </p>

        {owned ? (
          removing ? (
            <div className="space-y-2">
              <RemovalFields
                value={removal}
                max={qty}
                reasons={floraReasons}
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
              <span className="mb-0.5 block">Stems</span>
              <input
                type="number"
                min={1}
                value={stems}
                onChange={(e) => setStems(Number(e.target.value) || 1)}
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
