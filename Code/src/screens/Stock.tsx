import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { fishCatalog } from '../lib/catalog';
import { stockRepo } from '../lib/repos/stock';
import { showMessage } from '../lib/confirm';
import type { StockPurchase, StockRemoval } from '../lib/repos/stock';
import { removalReasonsRepo, expenseCategoriesRepo } from '../lib/repos/lookups';
import { suppliersRepo } from '../lib/repos/suppliers';
import type { RemovalReason, ExpenseCategory, Supplier } from '../lib/types';
import { FishSpecies } from '../lib/catalog';
import CompatMatrix, { stockedSpecies } from '../components/CompatMatrix';
import { identifySpecies } from '../lib/ai';
import { loadTankLoad, type LoadedTank } from '../lib/tankLoad';
import { simulateAdd, type SimulationResult } from '../lib/simulate';
import { candidatePrefill } from '../lib/fuzzy';
import {
  buildPlans,
  planTitle,
  plannerOptions,
  planAdditions,
  STYLES,
  WATERS,
  EXTRAS,
  VARIETY,
} from '../lib/planner';
import { tanksRepo } from '../lib/repos/tanks';
import type { FiltrationConfig } from '../lib/filtration';
import { FormActions } from '../components/ui/formActions';
import { DenseTable, FluidContainer, FormGrid, PageHeader } from '../components/ui/page';
import { GuideButton } from '../components/guides/GuideButton';

const SECTION_HEADING = 'text-base font-semibold';

export const SexesLine: React.FC<{ qty: number; maleQty: number | null; femaleQty: number | null }> = (
  { qty, maleQty, femaleQty },
) => {
  if (maleQty == null && femaleQty == null) return null;
  const m = maleQty ?? 0;
  const f = femaleQty ?? 0;
  const unsexed = Math.max(0, qty - m - f);
  return (
    <p className="text-xs text-[var(--neu-text-muted)]" aria-label="sexes">
      ♂ {m} · ♀ {f} · {unsexed} unsexed
    </p>
  );
};

const SexesEditor: React.FC<{
  item: { fish_id: string; qty: number; male_qty?: number | null; female_qty?: number | null };
  onSave: (fishId: string, male: number | null, female: number | null) => void | Promise<void>;
}> = ({ item, onSave }) => {
  const [male, setMale] = useState(item.male_qty != null ? String(item.male_qty) : '');
  const [female, setFemale] = useState(item.female_qty != null ? String(item.female_qty) : '');
  const [error, setError] = useState<string | null>(null);

  const commit = () => {
    const m = male === '' ? null : Math.max(0, Math.floor(Number(male) || 0));
    const f = female === '' ? null : Math.max(0, Math.floor(Number(female) || 0));
    Promise.resolve(onSave(item.fish_id, m, f))
      .then(() => setError(null))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  return (
    <div className="flex items-center gap-1">
      <span className="text-xs text-[var(--neu-text-muted)]" aria-hidden>
        Males
      </span>
      <input
        type="number"
        min={0}
        inputMode="numeric"
        aria-label="Males"
        className="neu-inset w-12 px-2 py-1 text-sm"
        value={male}
        onChange={(e) => setMale(e.target.value)}
        onBlur={commit}
      />
      <span className="text-xs text-[var(--neu-text-muted)]" aria-hidden>
        Females
      </span>
      <input
        type="number"
        min={0}
        inputMode="numeric"
        aria-label="Females"
        className="neu-inset w-12 px-2 py-1 text-sm"
        value={female}
        onChange={(e) => setFemale(e.target.value)}
        onBlur={commit}
      />
      {error && <span className="text-xs text-[var(--neu-bad)]">{error}</span>}
    </div>
  );
};

const Stock: React.FC = () => {
  const { id: tankId } = useParams<{ id: string }>();
  const [speciesList, setSpeciesList] = useState<FishSpecies[]>([]);
  const [selectedSpecies, setSelectedSpecies] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [stockItems, setStockItems] = useState<any[]>([]);
  const [idImage, setIdImage] = useState<string | null>(null);
  const [idResults, setIdResults] = useState<{name: string, confidence: number}[]>([]);
  const [isIdentifying, setIsIdentifying] = useState(false);

  const [load, setLoad] = useState<LoadedTank | null>(null);
  const [simSpecies, setSimSpecies] = useState<string>('');
  const [simQty, setSimQty] = useState<number>(1);

  const [filtrationCfg, setFiltrationCfg] = useState<FiltrationConfig | null>(null);
  const [pfStyle, setPfStyle] = useState('community');
  const [pfWater, setPfWater] = useState('any');
  const [pfVariety, setPfVariety] = useState('balanced');
  const [pfExtras, setPfExtras] = useState<Set<string>>(new Set());

  const [unitCost, setUnitCost] = useState('');
  const [purchasedIso, setPurchasedIso] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [expenseId, setExpenseId] = useState('');

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [expenseCats, setExpenseCats] = useState<ExpenseCategory[]>([]);
  const [faunaReasons, setFaunaReasons] = useState<RemovalReason[]>([]);

  const [removing, setRemoving] = useState<string | null>(null);
  const [rmReason, setRmReason] = useState('');
  const [rmQty, setRmQty] = useState(1);
  const [rmNote, setRmNote] = useState('');
  const [rmOk, setRmOk] = useState(false);

  const refresh = useCallback(async () => {
    if (!tankId) return;

    try {
      const [items, loaded, filt] = await Promise.all([stockRepo.listByTank(tankId), loadTankLoad(tankId), tanksRepo.getFiltration(tankId)]);
      setStockItems(items);
      setLoad(loaded);
      setFiltrationCfg(filt);
    } catch (error) {
      console.error('Failed to load stock:', error);
    }
  }, [tankId]);

  useEffect(() => {
    const loadStock = async () => {
      if (!tankId) return;

      try {
        const catalog = await fishCatalog();
        setSpeciesList(catalog);
      } catch (error) {
        console.error('Failed to load stock:', error);
      }

      refresh();
    };

    loadStock();
  }, [tankId, refresh]);

  useEffect(() => {
    (async () => {
      try {
        const [sup, cats, reasons] = await Promise.all([
          suppliersRepo.list(),
          expenseCategoriesRepo.list(),
          removalReasonsRepo.list('fauna'),
        ]);
        setSuppliers(sup);
        setExpenseCats(cats);
        setFaunaReasons(reasons);
        if (!expenseId) {
          const defCat = cats.find((c) => c.name === 'Livestock') ?? cats[0];
          setExpenseId(defCat ? String(defCat.id) : '');
        }
      } catch (error) {
        console.error('Failed to load cost/removal lookups:', error);
      }
    })();
  }, []);

  const purchaseFromForm = (): StockPurchase | undefined => {
    const purchase: StockPurchase = {
      unitCost: unitCost.trim() ? Number(unitCost) : undefined,
      purchasedIso: purchasedIso || undefined,
      supplierId: supplierId ? Number(supplierId) : undefined,
      sourceUrl: sourceUrl.trim() || undefined,
      expenseCategoryId: expenseId ? Number(expenseId) : undefined,
    };
    return Object.values(purchase).some((v) => v != null) ? purchase : undefined;
  };

  const handleAddFish = async () => {
    if (!tankId || !selectedSpecies) return;

    try {
      await stockRepo.add(tankId, selectedSpecies, quantity, purchaseFromForm());

      await refresh();

      setSelectedSpecies('');
      setQuantity(1);
      setUnitCost('');
      setPurchasedIso('');
      setSupplierId('');
      setSourceUrl('');
      setExpenseId('');
    } catch (error) {
      console.error('Failed to add fish:', error);
    }
  };

  const startRemove = (fishId: string) => {
    const item = stockItems.find((s: any) => s.fish_id === fishId);
    setRemoving(fishId);
    const defReason = faunaReasons.find((r) => r.name === 'Deceased') ?? faunaReasons[0];
    setRmReason(defReason ? String(defReason.id) : '');
    setRmQty(item?.qty ?? 1);
    setRmNote('');
    setRmOk(false);
  };

  const confirmRemove = async (fishId: string) => {
    if (!tankId) return;
    const removal: StockRemoval = {
      reasonId: rmReason ? Number(rmReason) : undefined,
      qty: rmQty >= 1 ? rmQty : undefined,
      note: rmNote.trim() || undefined,
    };
    try {
      await stockRepo.remove(tankId, fishId, removal);
      await refresh();
      setRemoving(null);
      setRmOk(true);
    } catch (error) {
      console.error('Failed to remove fish:', error);
    }
  };

  const handleSetJuvenile = async (fishId: string, juvenile: boolean) => {
    if (!tankId) return;

    try {
      await stockRepo.setJuvenile(tankId, fishId, juvenile);
      await refresh();
    } catch (error) {
      console.error('Failed to update juvenile flag:', error);
    }
  };

  const handleSetSexes = async (fishId: string, male: number | null, female: number | null) => {
    if (!tankId) return;
    await stockRepo.setSexes(tankId, fishId, male, female);
    await refresh();
  };

  const getSpeciesName = (fishId: string) => {
    const species = speciesList.find(s => s.name === fishId);
    return species ? species.name : fishId;
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64Image = e.target?.result as string;
      const base64Data = base64Image.split(',')[1] ?? '';
      setIdImage(base64Data); // Remove the data URL prefix

      try {
        setIsIdentifying(true);
        const results = await identifySpecies(base64Data);
        setIdResults(results);
      } catch (error) {
        console.error('Error identifying species:', error);
        setIdResults([]);
      } finally {
        setIsIdentifying(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const simPreview = useMemo<SimulationResult | null>(() => {
    const candidate = speciesList.find((s) => s.name === simSpecies);
    return load && candidate ? simulateAdd(load, candidate, simQty) : null;
  }, [load, simSpecies, simQty, speciesList]);

  const handleSimulateAdd = async () => {
    if (!tankId || !simSpecies) return;

    try {
      await stockRepo.add(tankId, simSpecies, simQty);
      await refresh();
    } catch (error) {
      console.error('Failed to add fish:', error);
    }
  };

  const simulateFromCandidate = (prefill: NonNullable<ReturnType<typeof candidatePrefill>>) => {
    setSimSpecies(prefill.species.name);
    setSimQty(prefill.qty);
    document.getElementById('simulate-addition')?.scrollIntoView({ behavior: 'smooth' });
  };

  const addPlans = useMemo<Array<{ stock: any[]; tank: any; ev: any }>>(() => {
    if (!load || !load.litres) return [];
    return buildPlans(plannerOptions({
      style: 'add',
      litres: load.litres,
      plants: load.plants,
      stock: load.stock,
      filtration: filtrationCfg,
      extras: [],
    }));
  }, [load, filtrationCfg]);

  const findPlans = useMemo<Array<{ stock: any[]; tank: any; ev: any }>>(() => {
    if (!load || !load.litres) return [];
    return buildPlans(plannerOptions({
      style: pfStyle,
      litres: load.litres,
      plants: load.plants,
      stock: load.stock,
      filtration: filtrationCfg,
      water: pfWater,
      variety: pfVariety,
      extras: [...pfExtras],
    }));
  }, [load, filtrationCfg, pfStyle, pfWater, pfVariety, pfExtras]);

  const applyPlan = async (plan: any) => {
    if (!tankId) return;
    const additions = planAdditions(plan);
    if (!additions.length) return;
    try {
      await stockRepo.addMany(
        tankId,
        additions.map((item) => ({ fishId: item.species, qty: item.qty || 1 })),
      );
    } catch (error) {
      console.error('Failed to apply plan:', error);
      await showMessage('Could not add the fish from this plan. Nothing was added.');
    } finally {
      await refresh();
    }
  };

  const verdictText: Record<string, string> = { good: 'Good', warn: 'Watch', bad: 'Reconsider', empty: '—' };
  const verdictColor: Record<string, string> = {
    good: 'var(--neu-ok)',
    warn: 'var(--neu-warn)',
    bad: 'var(--neu-bad)',
    empty: 'var(--neu-text-muted)',
  };

  const renderPlans = (plans: Array<{ stock: any[]; tank: any; ev: any }>, style: string) => (
    <ul className="space-y-2">
      {plans.slice(0, 5).map((plan, i) => {
        const additions = planAdditions(plan);
        const ev = plan.ev;
        return (
          <li
            key={i}
            className="neu-raised flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 [--neu-radius:16px] border-l-4 md:flex-nowrap"
            style={{ borderLeftColor: verdictColor[ev.overall] || "var(--neu-shadow)" }}
          >
            <span className="text-sm font-semibold text-[var(--neu-accent-ink)] md:w-48 md:shrink-0">
              {planTitle(plan, style)}
            </span>
            <div className="order-last w-full min-w-0 text-xs text-[var(--neu-text-muted)] md:order-none md:w-auto md:flex-1">
              <p>
                {ev.bottleneck
                  ? `${verdictText[ev.overall]} — bottleneck: ${ev.bottleneck.text}`
                  : verdictText[ev.overall]}
              </p>
              {additions.length > 0 && (
                <p>Add {additions.map((s) => `${s.qty || 1} × ${s.species}`).join(", ")}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => applyPlan(plan)}
              disabled={additions.length === 0}
              className="neu-btn ml-auto shrink-0 px-3 py-1 text-xs"
            >
              Apply
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <FluidContainer>
      <PageHeader level={2} title="Stock management" actions={<><GuideButton guide="stocking" /><GuideButton guide="feeding" /></>} />

      <div className="grid items-start gap-3 xl:grid-cols-2">
      {tankId && (
        <section className="neu-raised space-y-2 p-3">
          <h3 className={SECTION_HEADING}>Add New Fish</h3>

          <div className="flex flex-col md:flex-row md:flex-wrap gap-2">
            <div className="flex-1 min-w-40">
              <label className="block text-sm font-medium mb-1">Species</label>
              <select
                value={selectedSpecies}
                onChange={(e) => setSelectedSpecies(e.target.value)}
                className="w-full neu-inset"
              >
                <option value="">Select a species</option>
                {speciesList.map(species => (
                  <option key={species.name} value={species.name}>
                    {species.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full md:w-24">
              <label className="block text-sm font-medium mb-1">Quantity</label>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full neu-inset"
              />
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <button
                onClick={handleAddFish}
                disabled={!selectedSpecies}
                className="neu-btn-primary"
              >
                Add Fish
              </button>
              <FormActions
                isNew
                onBack={() => window.history.back()}
                onDelete={() => {
                  setSelectedSpecies('');
                  setQuantity(1);
                  setUnitCost('');
                  setPurchasedIso('');
                  setSupplierId('');
                  setSourceUrl('');
                }}
              />
            </div>
          </div>

          <details className="collapsible">
            <summary>Cover this purchase (cost &amp; source)</summary>
            <FormGrid cols={3} className="p-3 [&_input]:w-full [&_select]:w-full">
              <div>
                <label className="block text-sm font-medium mb-1">Purchase date</label>
                <input
                  type="date"
                  value={purchasedIso ? purchasedIso.slice(0, 10) : ''}
                  onChange={(e) => setPurchasedIso(e.target.value ? new Date(e.target.value).toISOString() : '')}
                  className="neu-inset"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Unit cost</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  className="neu-inset"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Supplier</label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="neu-inset"
                >
                  <option value="">— none —</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Source URL</label>
                <input
                  type="url"
                  placeholder="https://…"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  className="neu-inset"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Expense category</label>
                <select
                  value={expenseId}
                  onChange={(e) => setExpenseId(e.target.value)}
                  className="neu-inset"
                >
                  <option value="">— none —</option>
                  {expenseCats.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
            </FormGrid>
          </details>
        </section>
      )}

      {tankId && (
        <section id="simulate-addition" className="neu-raised space-y-2 p-3">
          <h3 className={SECTION_HEADING}>Simulate Addition</h3>

          <div className="flex flex-col md:flex-row gap-2">
            <div className="flex-1">
              <label className="block text-sm font-medium mb-1">Species</label>
              <select
                value={simSpecies}
                onChange={(e) => setSimSpecies(e.target.value)}
                className="w-full neu-inset"
              >
                <option value="">Select a species</option>
                {speciesList.map(species => (
                  <option key={species.name} value={species.name}>
                    {species.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full md:w-24">
              <label className="block text-sm font-medium mb-1">Quantity</label>
              <input
                type="number"
                min="1"
                value={simQty}
                onChange={(e) => setSimQty(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full neu-inset"
              />
            </div>

            <div className="flex items-end">
              <button
                onClick={handleSimulateAdd}
                disabled={!simSpecies}
                className="neu-btn-primary"
              >
                Add
              </button>
            </div>
          </div>

          {simPreview ? (
            <div>
              <p>
                Before: {(simPreview.before.ratio * 100).toFixed(1)}% ({simPreview.before.status})
                &nbsp;→&nbsp; After: {(simPreview.after.ratio * 100).toFixed(1)}% ({simPreview.after.status})
              </p>

              {simPreview.spaceLimited && (
                <p className="text-[var(--neu-warn)]">Not enough swim space</p>
              )}

              {simPreview.newIssues.length > 0 && (
                <div className="mt-2">
                  <h4 className="font-semibold">New Issues</h4>
                  <ul className="list-disc pl-5">
                    {simPreview.newIssues.map((issue, index) => (
                      <li key={index}>
                        <span className="font-medium">{issue.name}</span>
                        <span className="ml-1">— {issue.reason}</span>
                        {issue.fix && <span className="ml-1">Fix: {issue.fix}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-[var(--neu-text-muted)]">Select a species to simulate an addition</p>
          )}
        </section>
      )}
      </div>

      <section className="space-y-2">
        <h3 className={SECTION_HEADING}>What can I add?</h3>
        {addPlans.length === 0 ? (
          <p className="text-[var(--neu-text-muted)]">
            {stockItems.length === 0
              ? "This tank is empty — use Find a plan below to start stocking it."
              : "With your current load, there's little more room for new fish."}
          </p>
        ) : (
          renderPlans(addPlans, "add")
        )}
      </section>

      <section className="space-y-2">
        <h3 className={SECTION_HEADING}>Find a plan</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-[1fr_1fr_1fr_2fr] gap-3">
          <label className="text-xs">
            <span className="block text-[var(--neu-text-muted)] mb-1">Style</span>
            <select
              value={pfStyle}
              onChange={(e) => setPfStyle(e.target.value)}
              className="w-full neu-inset text-sm"
            >
              {STYLES.filter((s) => s.id !== "add").map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            <span className="block text-[var(--neu-text-muted)] mb-1">Water</span>
            <select
              value={pfWater}
              onChange={(e) => setPfWater(e.target.value)}
              className="w-full neu-inset text-sm"
            >
              {WATERS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            <span className="block text-[var(--neu-text-muted)] mb-1">Variety</span>
            <select
              value={pfVariety}
              onChange={(e) => setPfVariety(e.target.value)}
              className="w-full neu-inset text-sm"
            >
              {VARIETY.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="col-span-2 md:col-span-1 text-xs">
            <span className="block text-[var(--neu-text-muted)] mb-1">Extras</span>
            <div className="flex flex-wrap gap-2">
              {EXTRAS.map(([key, label]) => key === undefined ? null : (
                <label key={key} className="flex items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    className="neu-toggle"
                    checked={pfExtras.has(key)}
                    onChange={(e) =>
                      setPfExtras((prev) => {
                        const n = new Set(prev);
                        if (e.target.checked) n.add(key);
                        else n.delete(key);
                        return n;
                      })
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          </label>
        </div>
        {findPlans.length === 0 ? (
          <p className="text-[var(--neu-text-muted)]">No plan fits these settings. Loosen an option above and try again.</p>
        ) : (
          renderPlans(findPlans, pfStyle)
        )}
      </section>

      <section className="neu-raised p-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className={SECTION_HEADING}>Identify by Photo</h3>
          <p className="text-sm">Upload a fish photo to identify the species:</p>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="text-sm"
          />
        </div>
        {isIdentifying && <p>Identifying species...</p>}
        {idResults.length > 0 && (
          <div className="mt-2">
            <h4 className="font-semibold">Identification Results:</h4>
            <ul className="list-disc pl-5">
              {idResults.map((result, index) => {
                const match = candidatePrefill(result.name, speciesList);
                return (
                  <li key={index} className="flex items-center flex-wrap gap-2">
                    <span className="font-medium">{result.name}</span>
                    <span className="ml-1 text-[var(--neu-text-muted)]">({(result.confidence * 100).toFixed(1)}% confidence)</span>
                    {match ? (
                      <button
                        type="button"
                        onClick={() => simulateFromCandidate(match)}
                        className="neu-btn"
                        title={`Simulate adding ${match.qty} × ${match.species.name}`}
                      >
                        Simulate {match.species.name}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="No matching catalog species"
                        className="neu-btn text-xs"
                      >
                        No catalog match
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {idImage && (
          <div className="mt-2">
            <p className="mb-1">Preview:</p>
            <img
              src={`data:image/jpeg;base64,${idImage}`}
              alt="Uploaded fish"
              className="w-32 h-32 object-cover border rounded"
            />
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h3 className={SECTION_HEADING}>Current Stock</h3>

        {stockItems.length > 0 ? (
          <div className="neu-raised p-2">
            <DenseTable label="Current Stock" cols={['52%', '10%', '10%', '28%']} minWidth="44rem">
              <thead>
                <tr>
                  <th>Species</th>
                  <th>Quantity</th>
                  <th>Juvenile</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {stockItems.map((item) => (
                  <tr key={`${item.tank_id}-${item.fish_id}`}>
                    <td>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-medium">{getSpeciesName(item.fish_id)}</span>
                        <SexesLine qty={item.qty} maleQty={item.male_qty} femaleQty={item.female_qty} />
                        <SexesEditor item={item} onSave={handleSetSexes} />
                      </div>
                    </td>
                    <td className="whitespace-nowrap tabular-nums">{item.qty}</td>
                    <td>
                      <input
                        type="checkbox"
                        className="neu-toggle"
                        aria-label={`${getSpeciesName(item.fish_id)} is juvenile`}
                        checked={!!item.juvenile}
                        onChange={(e) => handleSetJuvenile(item.fish_id, e.target.checked)}
                      />
                    </td>
                    <td>
                      {removing === item.fish_id ? (
                        <div className="flex flex-col gap-1">
                          <select
                            id={`rm-reason-${item.fish_id}`}
                            value={rmReason}
                            onChange={(e) => setRmReason(e.target.value)}
                            className="neu-inset text-sm"
                          >
                            {faunaReasons.map((r) => (
                              <option key={r.id} value={r.id}>{r.name}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            value={rmQty || 1}
                            onChange={(e) => setRmQty(Number(e.target.value))}
                            className="neu-inset text-sm"
                            aria-label="Quantity removed"
                          />
                          <input
                            type="text"
                            value={rmNote}
                            onChange={(e) => setRmNote(e.target.value)}
                            placeholder="Note (optional)"
                            className="neu-inset text-sm"
                          />
                          <div className="flex gap-1 whitespace-nowrap">
                            <button
                              onClick={() => confirmRemove(item.fish_id)}
                              className="neu-btn text-xs text-[var(--neu-bad)]"
                            >
                              Confirm remove
                            </button>
                            <button
                              onClick={() => setRemoving(null)}
                              className="neu-btn text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : null}
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        {removing === item.fish_id ? null : (
                          <button
                            onClick={() => startRemove(item.fish_id)}
                            className="neu-btn px-3 py-1 text-xs text-[var(--neu-bad)]"
                          >
                            Remove
                          </button>
                        )}
                        {rmOk && removing !== item.fish_id ? (
                          <button
                            onClick={() => setRmOk(false)}
                            className="neu-btn px-3 py-1 text-xs text-[var(--neu-ok)]"
                          >
                            Removed ✓
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DenseTable>
          </div>
        ) : (
          <p className="text-[var(--neu-text-muted)]">No fish in stock</p>
        )}
      </section>

      <section className="space-y-2">
        <h3 className={SECTION_HEADING}>Compatibility Matrix</h3>
        <CompatMatrix
          species={stockedSpecies(speciesList, stockItems)}
          stockItems={stockItems}
        />
      </section>
    </FluidContainer>
  );
};

export default Stock;
