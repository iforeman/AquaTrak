import { useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import * as dialog from '../components/ui/dialog';
import { FormActions } from '../components/ui/formActions';
import { Card, CardContent } from '../components/ui/card';
import { FilterMenu, FilterToolbar, FluidContainer, PageHeader } from '../components/ui/page';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Icon, icons } from '../components/icons';
import { Loader } from '../components/Loader';
import { SectionHeader } from '../components/SectionHeader';
import { LevelBadge } from '../components/ui/levelBadge';
import { equipmentRepo, type Equipment as EquipmentRow, type EquipmentInput } from '../lib/repos/equipment';
import { tanksRepo } from '../lib/repos/tanks';
import type { Tank } from '../lib/types';
import { suppliersRepo } from '../lib/repos/suppliers';
import { expenseCategoriesRepo, removalReasonsRepo } from '../lib/repos/lookups';
import {
  EQUIPMENT_TYPES,
  defaultTrackers,
  parseSpecs,
  parseTrackers,
  placeColumns,
  placeOf,
  rowTrackerStatuses,
  specsSummary,
  specsToJson,
  trackersToJson,
  typeOf,
  type EquipmentPlace,
  type Specs,
  type Tracker,
} from '../lib/equipmentTypes';
import {
  EquipmentSpecFields,
  EquipmentTrackerEditor,
  EquipmentTrackerList,
  PlaceSelect,
  equipmentTabKeys,
  filterEquipment,
  rowsForTab,
  unitLabel,
} from '../components/equipment/EquipmentParts';
import { useUnits } from '../hooks/useUnits';
import { useTanks } from '../hooks/useTanks';
import { formatMoney, runningCost, useMoney } from '../lib/money';
import { safeHref } from '../lib/supplierForm';
import { localIsoDate } from '@/lib/money';
import { LiveMultiplier } from '../components/equipment/LiveMultiplier';
import { SupplierPicker } from '../components/equipment/SupplierPicker';
import EquipmentInvoices from '../components/finance/EquipmentInvoices'; // 35-build-01
import { EquipmentTable } from '../components/equipment/EquipmentTable';
import { GuideButton } from '../components/guides/GuideButton';

const CATEGORIES = EQUIPMENT_TYPES.map((t) => ({ value: t.key, label: t.label }));

const CONDITIONS = [
  { value: 'new', label: 'New' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Poor' },
];

const selectClass = 'neu-inset w-full';

const textareaClass = 'neu-inset w-full';

function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: string; className?: string; }) {
  return (
    <div className={className}>
      <Label className="mb-1.5 flex text-sm font-medium">{label}</Label>
      {children}
      {hint ? <div className="mt-1.5 text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs uppercase tracking-wide text-muted-foreground/70">{label}</span>
      <span className="text-base">{value}</span>
    </div>
  );
}

export type EquipmentScope = 'tank' | 'all' | 'storeroom' | 'pantry';

const EMPTY_ROWS: EquipmentRow[] = [];

const SCOPE_TITLE:Record<Exclude<EquipmentScope, 'tank'>, string> = {
  all: 'All equipment',
  storeroom: 'Storeroom',
  pantry: 'Equipment in the Pantry',
};

export const Equipment = ({ scope, tankId, embedded }: { scope?: Exclude<EquipmentScope, 'tank'>; tankId?: string; embedded?: boolean } = {}) => {
  const { id: routeId } = useParams<{ id: string }>();  // tank id / route :id are STRING
  const id = tankId ?? routeId;
  const mode: EquipmentScope = scope ?? (id ? 'tank' : 'all');
  const units = useUnits();
  const { data: tankList } = useTanks();
  const tanks = tankList ?? [];
  const queryClient = useQueryClient();
  const money = useMoney();
  const kwh = money.kwhPrice;

  const [tank, setTank] = useState<Tank | null>(null);
  const [suppliers, setSuppliers] = useState<Awaited<ReturnType<typeof suppliersRepo.list>>>([]);
  const [expenseCategories, setExpenseCategories] = useState<Awaited<ReturnType<typeof expenseCategoriesRepo.list>>>([]);
  const [removalReasons, setRemovalReasons] = useState<Awaited<ReturnType<typeof removalReasonsRepo.list>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [types, setTypes] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  const [form, setForm] = useState<EquipmentInput | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formSpecs, setFormSpecs] = useState<Specs>({});
  const [formTrackers, setFormTrackers] = useState<Tracker[]>([]);
  const [formPlace, setFormPlace] = useState<EquipmentPlace>({ kind: 'storeroom' });

  const [removeId, setRemoveId] = useState<number | null>(null);
  const [removeReason, setRemoveReason] = useState('');
  const [removeNote, setRemoveNote] = useState('');
  const [removeOk, setRemoveOk] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setError(null);
      setLoading(true);
      try {
        const t = mode === 'tank' ? await tanksRepo.get(id ?? '') : null;
        if (!alive || (mode === 'tank' && !t)) return;
        setTank(t ?? null);
        const [sups, cats, reasons] = await Promise.all([
          suppliersRepo.list(),
          expenseCategoriesRepo.list(),
          removalReasonsRepo.list('equipment'),
        ]);
        if (!alive) return;
        setSuppliers(sups);
        setExpenseCategories(cats);
        setRemovalReasons(reasons);
      } catch (err) {
        if (!alive) return;
        setError(String((err as { message?: string } | undefined)?.message ?? err));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, mode]);

  const rowsReady = mode !== 'tank' || (!!tank && tank.id === id);
  const rowsQuery = useQuery({
    queryKey: ['equipment', 'screen', mode, mode === 'tank' ? (id ?? '') : null],
    enabled: rowsReady,
    queryFn: (): Promise<EquipmentRow[]> => {
      if (mode === 'tank') return equipmentRepo.listByTank(id ?? '');
      if (mode === 'storeroom') return equipmentRepo.listStoreroom();
      if (mode === 'pantry') return equipmentRepo.listPantry();
      return equipmentRepo.listAll();
    },
  });
  const rows = rowsQuery.data ?? EMPTY_ROWS;
  const rowsError = rowsQuery.error;
  useEffect(() => {
    if (rowsError) setError(String((rowsError as { message?: string } | undefined)?.message ?? rowsError));
  }, [rowsError]);

  async function refresh() {
    if (mode === 'tank' && !tank) return;
    setError(null);
    try {
      await invalidate();
      const [sups, cats, reasons] = await Promise.all([
        suppliersRepo.list(),
        expenseCategoriesRepo.list(),
        removalReasonsRepo.list('equipment'),
      ]);
      setSuppliers(sups);
      setExpenseCategories(cats);
      setRemovalReasons(reasons);
    } catch (err) {
      setError(String((err as { message?: string } | undefined)?.message ?? err));
    }
  }

  function set<K extends keyof EquipmentInput>(key: K, value: EquipmentInput[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  }

  function emptyForm(): EquipmentInput {
    const picked = equipmentTabKeys(rows).filter((k) => types.has(k));
    return {
      category: picked.length === 1 ? picked[0]! : 'filter',
      name: '',
      purchase_date_iso: localIsoDate(),
      age_months: 0,
      price_paid: 0,
      condition: 'good',
      notes: '',
      brand: '',
      model: '',
      serial_no: '',
      watts: 0,
      hours_per_day: 0,
      qty: 1,
      warranty_until_iso: '',
      supplier_id: null,
      source_url: '',
      expense_category_id: null,
    };
  }

  function toInput(r: EquipmentRow): EquipmentInput {
    return {
      category: r.category || 'filter',
      name: r.name || '',
      purchase_date_iso: r.purchase_date_iso || '',
      age_months: Math.max(0, r.age_months || 0),
      price_paid: r.price_paid || 0,
      condition: r.condition || 'good',
      notes: r.notes || '',
      brand: r.brand || '',
      model: r.model || '',
      serial_no: r.serial_no || '',
      watts: r.watts || 0,
      hours_per_day: r.hours_per_day || 0,
      qty: r.qty && r.qty > 0 ? r.qty : 1,
      warranty_until_iso: r.warranty_until_iso || '',
      supplier_id: r.supplier_id ?? null,
      source_url: r.source_url || '',
      expense_category_id: r.expense_category_id ?? null,
      specs_json: r.specs_json ?? null,
      trackers_json: r.trackers_json ?? null,
      store: r.store ?? null,
    };
  }

  function homePlace(): EquipmentPlace {
    if (tank) return { kind: 'tank', tankId: tank.id };
    return mode === 'pantry' ? { kind: 'pantry' } : { kind: 'storeroom' };
  }

  function changeCategory(category: string) {
    set('category', category);
    setFormTrackers(defaultTrackers(category));
  }

  function invalidate() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: ['equipment'] }),
      queryClient.invalidateQueries({ queryKey: ['storeroom'] }),
      queryClient.invalidateQueries({ queryKey: ['filtration'] }),
    ]);
  }

  function openAdd() {
    const f = emptyForm();
    setForm(f);
    setFormSpecs({});
    setFormTrackers(defaultTrackers(f.category));
    setFormPlace(homePlace());
    setEditingId(null);
  }
  function openEdit(item: EquipmentRow) {
    setForm(toInput(item));
    setFormSpecs(parseSpecs(item.specs_json));
    setFormTrackers(parseTrackers(item.category, item.trackers_json));
    setFormPlace(placeOf(item));
    setEditingId(item.id);
  }
  function closeForm() {
    setForm(null);
    setEditingId(null);
  }

  async function save() {
    if (!form) return;
    const cols = placeColumns(formPlace);
    const data: EquipmentInput = {
      ...form,
      watts: form.watts || Number(formSpecs.watts ?? formSpecs.lamp_watts ?? 0) || 0,
      specs_json: specsToJson(form.category, formSpecs),
      trackers_json: trackersToJson(formTrackers),
      store: cols.store,
    };
    try {
      if (editingId == null) {
        await equipmentRepo.add(cols.tank_id, data);
      } else {
        await equipmentRepo.update(editingId, data);
        await equipmentRepo.assign(editingId, cols.tank_id, cols.store === 'pantry' ? 'pantry' : 'storeroom');
      }
      closeForm();
      await refresh();
      invalidate();
    } catch (err) {
      setError(String((err as { message?: string } | undefined)?.message ?? err));
    }
  }

  function toggle(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function trackerDone(item: EquipmentRow, key: string) {
    try {
      await equipmentRepo.markTrackerDone(item.id, key);
      await refresh();
      invalidate();
    } catch (err) {
      setError(String((err as { message?: string } | undefined)?.message ?? err));
    }
  }

  async function move(item: EquipmentRow, place: EquipmentPlace) {
    const cols = placeColumns(place);
    try {
      await equipmentRepo.assign(item.id, cols.tank_id, cols.store === 'pantry' ? 'pantry' : 'storeroom');
      await refresh();
      invalidate();
    } catch (err) {
      setError(String((err as { message?: string } | undefined)?.message ?? err));
    }
  }

  function openRemove(item: EquipmentRow) {
    setRemoveId(item.id);
    setRemoveReason(removalReasons[0] ? String(removalReasons[0].id) : '');
    setRemoveNote('');
    setRemoveOk(false);
  }
  function closeRemove() {
    setRemoveId(null);
    setRemoveOk(false);
  }
  async function doRemove() {
    const rid = removeId;
    setRemoveOk(false);
    if (rid == null) return;
    if (!removeReason) return;
    const note = removeNote.trim();
    try {
      await equipmentRepo.remove(rid, { reason_id: Number(removeReason), note: note || undefined });
      await invalidate();
    } catch (err) {
      setError(String((err as { message?: string } | undefined)?.message ?? err));
    }
  }

  if (loading || (rowsReady && rowsQuery.isPending && !rowsError)) {
    return (
      <FluidContainer className="flex items-center justify-center min-h-[40vh]">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader className="size-5 animate-spin" />
          <span>Loading…</span>
        </div>
      </FluidContainer>
    );
  }
  if (mode === 'tank' && !tank) {
    return (
      <FluidContainer>
        <SectionHeader
          title="Tank not found"
          caption="This tank no longer exists. It may have been deleted."
          body={
            <Link to="/tanks" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <Icon icon={icons.chevronsLeft} className="size-4" />
              <span>Back to tank list</span>
            </Link>
          }
        />
      </FluidContainer>
    );
  }

  if (error) {
    return (
      <FluidContainer>
        <SectionHeader
          title="Could not load equipment"
          caption={error}
          body={
            <Button variant="outline" onClick={() => window.location.reload()}>
              <Icon icon={icons.refresh} className="mr-2 size-4" />
              <span>Retry</span>
            </Button>
          }
        />
      </FluidContainer>
    );
  }

  const now = new Date();
  const overdueCount = rows.filter((r) => rowTrackerStatuses(r, now).some((s) => s.overdue)).length;
  const shown = filterEquipment(rows, types, search);
  const typeOptions = equipmentTabKeys(rows)
    .filter((key) => key !== 'all')
    .map((key) => ({ value: key, label: typeOf(key).label, count: rowsForTab(rows, key).length }));
  const prefs = { volume: units.volume, temp: units.temp };
  const placeName = (r: EquipmentRow) => {
    const p = placeOf(r);
    if (p.kind === 'tank') return tanks.find((t) => t.id === p.tankId)?.name ?? 'Aquarium';
    return p.kind === 'pantry' ? 'Pantry' : 'Storeroom';
  };

  return (
    <FluidContainer>
      <PageHeader
        level={mode === 'all' && !embedded ? 1 : 2}
        title={tank ? `Equipment in ${tank.name}` : SCOPE_TITLE[mode as Exclude<EquipmentScope, 'tank'>]}
        info={'Each item\'s own details and its maintenance and replacement trackers, by equipment type. Every item has its type\'s own fields and trackers. Click a column heading to sort; click a name for its trackers, cost and provenance. "Done" on a tracker stamps today\'s date.'}
        badges={
          <>
            <span className="flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-[var(--neu-text)]">
              <Icon icon={icons.box} className="size-4" />
              <span>{rows.length} item{rows.length === 1 ? '' : 's'}</span>
            </span>
            {overdueCount > 0 ? <LevelBadge level="danger" className="whitespace-nowrap">{overdueCount} overdue</LevelBadge> : null}
            {tank ? <LiveMultiplier tank={tank} rows={rows} /> : null}
            {tank ? <GuideButton guide="filter" /> : null}
            {tank ? <GuideButton guide="oxygen" /> : null}
          </>
        }
        actions={
          <Button onClick={openAdd} size="sm" className="gap-1.5">
            <Icon icon={icons.plus} className="size-4" />
            <span>Add equipment</span>
          </Button>
        }
      />

      <FilterToolbar search={{ value: search, onChange: setSearch, label: 'Search equipment' }}>
        <FilterMenu label="Type" emptyMeansAll groups={[{ options: typeOptions }]} selected={types} onChange={setTypes} />
      </FilterToolbar>

      <Card className="py-0">
        <CardContent className="p-3">
          {shown.length ? (
            <EquipmentTable
              rows={shown}
              now={now}
              expanded={expanded}
              onToggle={toggle}
              subtitle={(item) => specsSummary(item.category, parseSpecs(item.specs_json), (u) => unitLabel(u, prefs))}
              place={mode === 'all' ? placeName : undefined}
              renderDetail={(item) => {
                const specs = specsSummary(item.category, parseSpecs(item.specs_json), (u) => unitLabel(u, prefs));
                const statuses = rowTrackerStatuses(item, now);
                const supplier = suppliers.find((s) => s.id === item.supplier_id);
                const cat = expenseCategories.find((c) => c.id === item.expense_category_id);
                const { costPerMonth } = runningCost(item.watts || 0, item.hours_per_day || 0, kwh);
                const warrantyActive = !!item.warranty_until_iso && new Date(item.warranty_until_iso) >= now;
                return (
                  <div className="space-y-3">
                    <EquipmentTrackerList statuses={statuses} onDone={(key) => void trackerDone(item, key)} />

                    <div className="space-y-3 pl-1 text-sm">
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2 md:grid-cols-3 xl:grid-cols-5">
                        <Detail label="Condition" value={CONDITIONS.find((c) => c.value === item.condition)?.label ?? item.condition} />
                        <Detail
                          label="Warranty"
                          value={warrantyActive ? `until ${item.warranty_until_iso}` : 'no active warranty'}
                        />
                        <Detail label="Brand" value={item.brand || '—'} />
                        <Detail label="Model" value={item.model || '—'} />
                        <Detail label="Serial no" value={item.serial_no || '—'} />
                        <Detail
                          label="Installed"
                          value={item.purchase_date_iso ? new Date(item.purchase_date_iso).toLocaleDateString() : 'unknown'}
                        />
                        <Detail label="Hours / day" value={item.hours_per_day ? `${item.hours_per_day} h` : '—'} />
                        <Detail label="Watts" value={item.watts ? `${item.watts} W` : '—'} />
                        <Detail label="Running cost" value={`${formatMoney(costPerMonth, money.currency)}/mo`} />
                        <Detail
                          label="Supplier"
                          value={
                            supplier ? (
                              safeHref(supplier.url) ? (
                                <a href={safeHref(supplier.url)} target="_blank" rel="noreferrer" className="text-primary underline">
                                  {supplier.name}
                                </a>
                              ) : (
                                supplier.name
                              )
                            ) : (
                              '—'
                            )
                          }
                        />
                      </div>
                      {specs ? <Detail label="Specs" value={specs} /> : null}
                      {cat ? <Detail label="Expense" value={cat.name} /> : null}
                      {item.source_url ? (
                        <Detail
                          label="Source"
                          value={
                            safeHref(item.source_url) ? (
                              <a href={safeHref(item.source_url)} target="_blank" rel="noreferrer" className="text-primary underline break-all">
                                {item.source_url}
                              </a>
                            ) : (
                              item.source_url
                            )
                          }
                        />
                      ) : null}
                      {item.notes ? (
                        <p className="whitespace-pre-line rounded-md bg-muted/40 p-2.5 text-xs text-muted-foreground">{item.notes}</p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => openEdit(item)} className="gap-1.5">
                        <Icon icon={icons.edit} className="size-3.5" />
                        <span>Edit</span>
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => openRemove(item)} className="gap-1.5">
                        <Icon icon={icons.trash} className="size-3.5" />
                        <span>remove</span>
                      </Button>
                    </div>

                    <PlaceSelect label="Move to" tanks={tanks} value={placeOf(item)} onChange={(p) => void move(item, p)} />
                  </div>
                );
              }}
            />
          ) : rows.length ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No equipment matches these filters.</p>
          ) : (
            <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
              <div className="flex size-11 items-center justify-center rounded-full bg-muted/60 text-lg text-foreground">
                <Icon icon={icons.box} className="size-5" />
              </div>
              <div className="text-base">No equipment yet</div>
              <div className="text-sm">Add the things you'll need to service: filters, heaters, lights, pumps, dosing bottles.</div>
              <Button onClick={openAdd} className="mt-2 gap-1.5">
                <Icon icon={icons.plus} className="size-4" />
                <span>Add your first item</span>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <dialog.Dialog open={form !== null} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <dialog.DialogContent className="w-[calc(100%-2rem)] max-w-5xl sm:max-w-5xl max-h-[90dvh] overflow-y-auto">
          <dialog.DialogHeader>
            <dialog.DialogTitle>{editingId == null ? 'Add equipment' : 'Edit equipment'}</dialog.DialogTitle>
            <dialog.DialogDescription>
              {editingId == null
                ? 'Tell us what it is and how much it runs — we\'ll flag it when it needs servicing.'
                : 'Update the details below.'}
            </dialog.DialogDescription>
          </dialog.DialogHeader>
          {form ? (
            <form
              className="space-y-6"
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <div className="grid gap-6 md:grid-cols-2">
                <div className="min-w-0 space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="What is it?">
                      <select
                        className={selectClass}
                        value={form.category}
                        onChange={(e) => changeCategory(e.target.value)}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Name">
                      <Input
                        autoFocus
                        placeholder="e.g. AquaTech 1250, Eheim 2213"
                        value={form.name}
                        onChange={(e) => set('name', e.target.value)}
                      />
                    </Field>
                    <Field label="Brand">
                      <Input placeholder="Optional" value={form.brand ?? ''} onChange={(e) => set('brand', e.target.value)} />
                    </Field>
                    <Field label="Model">
                      <Input placeholder="Optional" value={form.model ?? ''} onChange={(e) => set('model', e.target.value)} />
                    </Field>
                    <Field label="Serial no">
                      <Input placeholder="Optional" value={form.serial_no ?? ''} onChange={(e) => set('serial_no', e.target.value)} />
                    </Field>
                    <PlaceSelect tanks={tanks} value={formPlace} onChange={setFormPlace} />
                  </div>

                  <EquipmentSpecFields category={form.category} specs={formSpecs} prefs={prefs} onChange={setFormSpecs} />

                  <EquipmentTrackerEditor category={form.category} trackers={formTrackers} onChange={setFormTrackers} />
                </div>
                <div className="min-w-0 space-y-6">
                  <section aria-label="Cost and provenance">
                    <h3 className="text-sm font-semibold">Cost &amp; provenance</h3>
                    <div className="mt-4 space-y-6">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Installed">
                          <input
                            type="date"
                            className={selectClass}
                            value={form.purchase_date_iso ?? ''}
                            onChange={(e) => set('purchase_date_iso', e.target.value)}
                          />
                        </Field>
                        <Field label="Age (months)">
                          <Input
                            inputMode="numeric"
                            min={0}
                            placeholder="0"
                            value={form.age_months === 0 ? '' : String(form.age_months)}
                            onChange={(e) => set('age_months', Number(e.target.value) || 0)}
                          />
                        </Field>
                        <Field label="Purchase price">
                          <Input
                            inputMode="decimal"
                            min={0}
                            step="0.01"
                            placeholder="0.00"
                            value={form.price_paid === 0 ? '' : String(form.price_paid)}
                            onChange={(e) => set('price_paid', Number(e.target.value) || 0)}
                          />
                          {form.price_paid ? (
                            <div className="mt-1.5 text-xs text-muted-foreground">{formatMoney(form.price_paid, money.currency)}</div>
                          ) : null}
                        </Field>
                        <Field label="Warranty until">
                          <input
                            type="date"
                            className={selectClass}
                            value={form.warranty_until_iso ?? ''}
                            onChange={(e) => set('warranty_until_iso', e.target.value)}
                          />
                        </Field>
                        {editingId != null && (
                          <EquipmentInvoices
                            equipmentId={editingId}
                            supplierId={form.supplier_id ?? null}
                            tankId={rows.find((r) => r.id === editingId)?.tank_id ?? null}
                            price={form.price_paid || null}
                            purchaseDateIso={form.purchase_date_iso || null}
                            onWarranty={(iso) => set('warranty_until_iso', iso)}
                          />
                        )}
                        <Field label="Condition">
                          <select
                            className={selectClass}
                            value={form.condition}
                            onChange={(e) => set('condition', e.target.value)}
                          >
                            {CONDITIONS.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Supplier">
                          <SupplierPicker
                            suppliers={suppliers}
                            value={form.supplier_id ?? null}
                            onChange={(id) => set('supplier_id', id)}
                            onAdded={(s) => setSuppliers((list) => [...list, s])}
                          />
                        </Field>
                        <Field label="Watts">
                          <Input
                            inputMode="decimal"
                            min={0}
                            placeholder="0"
                            value={form.watts === 0 ? '' : String(form.watts)}
                            onChange={(e) => set('watts', Number(e.target.value) || 0)}
                          />
                        </Field>
                        <Field label="Hours / day">
                          <Input
                            inputMode="decimal"
                            min={0}
                            max={24}
                            step="0.5"
                            placeholder="0"
                            value={form.hours_per_day === 0 ? '' : String(form.hours_per_day)}
                            onChange={(e) => set('hours_per_day', Number(e.target.value) || 0)}
                          />
                        </Field>
                        <Field label="Quantity">
                          <Input
                            inputMode="numeric"
                            min={1}
                            step="1"
                            placeholder="1"
                            value={form.qty === 1 ? '' : String(form.qty)}
                            onChange={(e) => set('qty', Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                          />
                        </Field>
                        <Field label="Source URL" className="sm:col-span-2">
                          <Input
                            type="url"
                            placeholder="Where you bought it (optional)"
                            value={form.source_url ?? ''}
                            onChange={(e) => set('source_url', e.target.value)}
                          />
                        </Field>
                        <Field label="Expense category">
                          <select
                            className={selectClass}
                            value={form.expense_category_id != null ? String(form.expense_category_id) : ''}
                            onChange={(e) => set('expense_category_id', e.target.value === '' ? null : Number(e.target.value))}
                          >
                            <option value="">—</option>
                            {expenseCategories.map((c) => (
                              <option key={c.id} value={String(c.id)}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </div>
                    </div>
                  </section>

                  <div>
                    <Label className="mb-1.5 block text-sm font-medium">Notes</Label>
                    <textarea
                      rows={3}
                      className={textareaClass}
                      value={form.notes}
                      onChange={(e) => set('notes', e.target.value)}
                      placeholder="Anything worth remembering: location, setup notes, quirks…"
                    />
                  </div>
                </div>
              </div>
            </form>
          ) : null}
          {form ? (
            <dialog.DialogFooter>
              <FormActions
                isNew={editingId == null}
                confirm={editingId == null}
                onBack={closeForm}
                onDelete={() => {
                  const row = rows.find((r) => r.id === editingId);
                  closeForm();
                  if (row) openRemove(row);
                }}
              />
              <Button onClick={save} disabled={!form.name.trim()}>
                {editingId == null ? 'Add equipment' : 'Save changes'}
              </Button>
            </dialog.DialogFooter>
          ) : null}
        </dialog.DialogContent>
      </dialog.Dialog>

      <dialog.Dialog open={removeId != null} onOpenChange={(open) => { if (!open) closeRemove(); }}>
        <dialog.DialogContent>
          <dialog.DialogHeader>
            <dialog.DialogTitle>Remove equipment</dialog.DialogTitle>
            <dialog.DialogDescription>
              Remove the item and log why. The item is hidden; the tank and its data stay intact.
            </dialog.DialogDescription>
          </dialog.DialogHeader>
          <div className="space-y-6">
            <div>
              <Label className="mb-2 block">Why is it being removed?</Label>
              <div className="grid gap-2">
                {removalReasons.length ? (
                  removalReasons.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRemoveReason(String(r.id))}
                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm ${
                        removeReason === String(r.id) ? 'border-primary bg-primary/5' : 'border-input bg-background'
                      }`}
                    >
                      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border">
                        {removeReason === String(r.id) ? <span className="h-2 w-2 rounded-full bg-primary" /> : null}
                      </span>
                      <span className="flex flex-col">
                        <span className="text-base font-medium">{r.name}</span>
                                              </span>
                    </button>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No reasons configured — add one in Settings.</p>
                )}
              </div>
            </div>
            <div>
              <Label className="mb-2 block">Note</Label>
              <textarea
                rows={3}
                className={textareaClass}
                value={removeNote}
                onChange={(e) => setRemoveNote(e.target.value)}
                placeholder="What happened, and did you replace it?"
              />
            </div>
          </div>
          <dialog.DialogFooter>
            <dialog.DialogClose>
              <Button variant="outline" onClick={closeRemove}>
                Cancel
              </Button>
            </dialog.DialogClose>
            {removeOk ? (
              <>
                <Button variant="ghost" onClick={() => setRemoveOk(false)}>
                  Back
                </Button>
                <Button variant="destructive" onClick={doRemove} disabled={!removeReason}>
                  <Icon icon={icons.trash} className="mr-2 size-4" />
                  <span>Confirm removal</span>
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => setRemoveOk(true)} disabled={!removeReason}>
                Delete equipment…
              </Button>
            )}
          </dialog.DialogFooter>
        </dialog.DialogContent>
      </dialog.Dialog>
    </FluidContainer>
  );
};

export default Equipment;
