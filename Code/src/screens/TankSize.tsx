import React, { useEffect, useMemo, useState } from 'react';
import { fishCatalog, tankCatalog, FishSpecies } from '../lib/catalog';
import {
  calculateTankSize,
  findNearestTanks,
  getCleanupCrewRecommendations,
  stockClashes,
  type PlantsLevel,
  type StockItem,
  type Tank,
} from '../lib/tankSize';
import { formatVolume } from '../lib/units';
import { useUnits } from '../hooks/useUnits';
import { DenseTable, FluidContainer, PageHeader } from '../components/ui/page';

const PLANT_LEVELS: { value: PlantsLevel; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'lightly', label: 'Lightly planted' },
  { value: 'mid', label: 'Moderately planted' },
  { value: 'heavily', label: 'Heavily planted' },
];

function toTanks(records: unknown[]): Tank[] {
  return (records as any[])
    .filter((t) => typeof t.litres === 'number')
    .map((t) => ({ litres: t.litres, brand: t.brand ?? '', model: t.model ?? '' }));
}

const TankSize: React.FC = () => {
  const { volume } = useUnits();
  const [speciesList, setSpeciesList] = useState<FishSpecies[]>([]);
  const [rows, setRows] = useState<StockItem[]>([]);
  const [selectedSpecies, setSelectedSpecies] = useState('');
  const [addQty, setAddQty] = useState(1);
  const [plants, setPlants] = useState<PlantsLevel>('none');

  useEffect(() => {
    let cancelled = false;
    fishCatalog()
      .then((list) => {
        if (!cancelled) setSpeciesList(list);
      })
      .catch((error) => console.error('Failed to load species:', error));
    return () => {
      cancelled = true;
    };
  }, []);

  const catalog = useMemo(() => toTanks(tankCatalog()), []);

  const handleAdd = () => {
    if (!selectedSpecies) return;
    const sp = speciesList.find((s) => s.name === selectedSpecies);
    if (!sp) return;
    setRows((prev) => {
      const existing = prev.find((r) => r.species === selectedSpecies);
      if (existing) {
        return prev.map((r) => (r === existing ? { ...r, qty: r.qty + addQty } : r));
      }
      return [
        ...prev,
        {
          species: selectedSpecies,
          bioPoints: sp.bioPoints ?? 0,
          tankMinL: sp.tankMinL ?? 0,
          maxSizeCm: sp.maxSizeCm ?? undefined,
          qty: addQty,
        },
      ];
    });
    setSelectedSpecies('');
    setAddQty(1);
  };

  const adjustQty = (idx: number, delta: number) =>
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, qty: Math.max(1, r.qty + delta) } : r)),
    );

  const removeRow = (idx: number) => setRows((prev) => prev.filter((_, i) => i !== idx));

  const required = useMemo(() => calculateTankSize(rows, plants), [rows, plants]);
  const suggested = useMemo(
    () => (required ? findNearestTanks(required.litres, catalog) : []),
    [required, catalog],
  );
  const crew = useMemo(
    () => (required ? getCleanupCrewRecommendations(required.litres, rows) : []),
    [required, rows],
  );
  const clashes = useMemo(
    () => stockClashes(rows.map((r) => r.species), speciesList),
    [rows, speciesList],
  );

  return (
    <FluidContainer>
      <PageHeader
        title="Tank Size"
        info="Build a stock list and the calculator works out the minimum tank for that bioload, with the plant level factored in."
      />

      <div className="neu-raised p-3">
        <h2 className="mb-2 text-lg font-semibold">Add to tank</h2>
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap xl:flex-nowrap">
          <div className="min-w-48 flex-1">
            <label className="block text-sm font-medium mb-1">Species</label>
            <select
              value={selectedSpecies}
              onChange={(e) => setSelectedSpecies(e.target.value)}
              className="neu-inset w-full"
            >
              <option value="">Select a species</option>
              {speciesList.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full shrink-0 md:w-auto">
            <label className="block text-sm font-medium mb-1">Quantity</label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAddQty((q) => Math.max(1, q - 1))}
                disabled={addQty <= 1}
                className="neu-btn shrink-0"
              >
                −
              </button>
              <input
                type="number"
                min="1"
                value={addQty}
                onChange={(e) => setAddQty(Math.max(1, parseInt(e.target.value) || 1))}
                className="neu-inset w-16 shrink-0 text-center"
              />
              <button
                type="button"
                onClick={() => setAddQty((q) => q + 1)}
                className="neu-btn shrink-0"
              >
                +
              </button>
            </div>
          </div>

          <div className="shrink-0 md:w-64">
            <h3 className="mb-1 text-sm font-medium">Plant level</h3>
            <select
              value={plants}
              onChange={(e) => setPlants(e.target.value as PlantsLevel)}
              className="neu-inset w-full"
              aria-describedby="plant-level-hint"
            >
              {PLANT_LEVELS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            <p id="plant-level-hint" className="mt-1 text-xs text-[var(--neu-text-muted)]">
              More planting lets the tank run a slightly smaller bioload.
            </p>
          </div>

          <div className="flex shrink-0 items-start md:pt-6">
            <button
              type="button"
              onClick={handleAdd}
              disabled={!selectedSpecies}
              className="neu-btn-primary whitespace-nowrap"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      <div className="grid items-start gap-3 xl:grid-cols-2">
      <div className="neu-raised p-3">
        <h2 className="mb-2 text-lg font-semibold">Current stock</h2>
        {rows.length > 0 ? (
          <DenseTable label="Current stock" cols={["34%", "13%", "17%", "17%", "19%"]} minWidth="30rem">
            <thead>
              <tr className="neu-pressed">
                <th className="text-left">Species</th>
                <th className="text-left">Bio pts</th>
                <th className="text-left">Min tank</th>
                <th className="text-left">Qty</th>
                <th className="text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.species}>
                  <td title={row.species} className="truncate">{row.species}</td>
                  <td className="whitespace-nowrap">{row.bioPoints}</td>
                  <td className="whitespace-nowrap">
                    {row.tankMinL > 0 ? formatVolume(row.tankMinL, volume) : '—'}
                  </td>
                  <td className="whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => adjustQty(i, -1)}
                        disabled={row.qty <= 1}
                        className="px-2 py-0.5 border rounded disabled:opacity-50"
                      >
                        −
                      </button>
                      <span className="w-6 text-center">{row.qty}</span>
                      <button
                        type="button"
                        onClick={() => adjustQty(i, 1)}
                        className="px-2 py-0.5 border rounded"
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => removeRow(i)}
                      className="neu-btn text-[var(--neu-bad)]"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </DenseTable>
        ) : (
          <p className="text-[var(--neu-text-muted)]">No species added yet.</p>
        )}
      </div>

      <div className="neu-raised p-3">
        <h2 className="mb-2 text-lg font-semibold">Result</h2>
        {required ? (
          <>
            <p className="text-2xl font-bold mb-1">
              Minimum tank: {formatVolume(required.litres, volume)}
            </p>
            <p className="text-sm text-[var(--neu-text-muted)]">
              Total bioload {required.totalBioload.toFixed(1)} pts at ~85% capacity.
              {required.maxTankMin > 0
                ? ` Largest species needs a minimum of ${formatVolume(required.maxTankMin, volume)}.`
                : ''}
            </p>

            <div className="mt-4">
              <h3 className="font-medium mb-2">Suggested tanks</h3>
              {suggested.length > 0 ? (
                <ul className="list-disc pl-5">
                  {suggested.map((t, i) => (
                    <li key={`${t.brand}-${t.model}-${i}`}>
                      {t.brand} {t.model} — {formatVolume(t.litres, volume)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[var(--neu-text-muted)]">
                  No stocked tank model that large is in the catalogue.
                </p>
              )}
            </div>

            {clashes.length > 0 && (
              <div className="mt-4">
                <h3 className="font-medium mb-2">Compatibility problems</h3>
                <ul className="space-y-1">
                  {clashes.map((c, i) => (
                    <li key={i} className={c.level === "bad" ? "text-[var(--neu-bad)]" : "text-[var(--neu-warn)]"}>
                      <span className="font-medium">{c.a} + {c.b}</span>: {c.reason}
                      {c.fix && <span className="text-[var(--neu-text)]"> {c.fix}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4">
              <h3 className="font-medium mb-2">Clean-up crew suggestions</h3>
              {crew.length > 0 ? (
                <ul className="list-disc pl-5">
                  {crew.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-[var(--neu-text-muted)]">
                  Your stock already has an adequate clean-up crew.
                </p>
              )}
            </div>
          </>
        ) : (
          <p className="text-[var(--neu-text-muted)]">
            Add at least one species to get a tank size recommendation.
          </p>
        )}
      </div>
      </div>
    </FluidContainer>
  );
};

export default TankSize;
