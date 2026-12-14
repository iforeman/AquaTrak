import { useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { Button } from '../components/ui/button';
import * as dialog from '../components/ui/dialog';
import { FormActions } from '../components/ui/formActions';
import { DenseTable, FilterMenu, FilterToolbar, FluidContainer, FormGrid, PageHeader } from '../components/ui/page';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Icon, icons } from '../components/icons';
import { Loader } from '../components/Loader';
import { SectionHeader } from '../components/SectionHeader';
import { LevelBadge } from '../components/ui/levelBadge';
import { SectionTitle } from '../components/ui/sectionTitle';
import { suppliesRepo } from '../lib/repos/supplies';
import { tanksRepo } from '../lib/repos/tanks';
import type { Tank, TankSupply as SupplyRow } from '../lib/types';
import { Equipment } from './Equipment';
import { suppliersRepo } from '../lib/repos/suppliers';
import { expenseCategoriesRepo } from '../lib/repos/lookups';
import {
  SUPPLY_CATEGORIES,
  defaultSupplyExpenseCategory,
  filterSupplies,
  supplyFormToInput,
  supplyStatus,
  type SupplyForm,
  type SupplyStatus,
} from '../lib/supplies';
import { formatDate, formatMoney, useMoney } from '../lib/money';
import { safeHref } from '../lib/supplierForm';

const STATUS_BADGE: Record<SupplyStatus, { level: 'safe' | 'caution' | 'danger'; label: string }> = {
  ok: { level: 'safe', label: 'OK' },
  expiring: { level: 'caution', label: 'Expiring soon' },
  expired: { level: 'danger', label: 'Expired' },
};

const selectClass = 'neu-inset w-full';

const textareaClass = 'neu-inset w-full';

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label className="mb-1.5 flex text-sm font-medium">{label}</Label>
      {children}
    </div>
  );
}

function Link({ url, text }: { url: string; text: string }) {
  const href = safeHref(url);
  return href ? (
    <a href={href} target="_blank" rel="noreferrer" title={url} className="text-primary underline break-words">
      {text}
    </a>
  ) : (
    <>{text}</>
  );
}

const EMPTY_ROWS: SupplyRow[] = [];

export const Supplies = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const money = useMoney();

  const [tank, setTank] = useState<Tank | null>(null);
  const [suppliers, setSuppliers] = useState<Awaited<ReturnType<typeof suppliersRepo.list>>>([]);
  const [expenseCategories, setExpenseCategories] = useState<Awaited<ReturnType<typeof expenseCategoriesRepo.list>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState<SupplyForm | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [search, setSearch] = useState('');
  const [categories, setCategories] = useState<Set<string>>(new Set());
  const [statuses, setStatuses] = useState<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    (async () => {
      setError(null);
      setLoading(true);
      try {
        const t = await tanksRepo.get(id ?? '');
        if (!alive || !t) return;
        setTank(t);
        const [sups, cats] = await Promise.all([
          suppliersRepo.list(),
          expenseCategoriesRepo.list(),
        ]);
        if (!alive) return;
        setSuppliers(sups);
        setExpenseCategories(cats);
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
  }, [id]);

  const rowsQuery = useQuery({
    queryKey: ['pantry', 'supplies'],
    enabled: !!tank,
    queryFn: (): Promise<SupplyRow[]> => suppliesRepo.listPantry(),
  });
  const rows = rowsQuery.data ?? EMPTY_ROWS;
  const rowsError = rowsQuery.error;
  useEffect(() => {
    if (rowsError) setError(String((rowsError as { message?: string } | undefined)?.message ?? rowsError));
  }, [rowsError]);

  async function refresh() {
    if (!tank) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pantry'] }),
      queryClient.invalidateQueries({ queryKey: ['tank-ops', tank.id] }),
    ]);
  }

  function set<K extends keyof SupplyForm>(key: K, value: SupplyForm[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  }

  function defaultExpenseId(category: string): number | null {
    const name = defaultSupplyExpenseCategory(category);
    return expenseCategories.find((c) => c.name === name)?.id ?? null;
  }

  function openAdd() {
    setForm({
      category: 'food',
      product_name: '',
      opened_date_iso: '',
      expiry_date_iso: '',
      quantity_left: '',
      quantity_unit: '',
      in_stock: true,
      price: '',
      notes: '',
      supplier_id: null,
      source_url: '',
      expense_category_id: defaultExpenseId('food'),
    });
    setEditingId(null);
  }

  function openEdit(r: SupplyRow) {
    setForm({
      category: r.category,
      product_name: r.product_name,
      opened_date_iso: r.opened_date_iso ?? '',
      expiry_date_iso: r.expiry_date_iso ?? '',
      quantity_left: r.quantity_left == null ? '' : String(r.quantity_left),
      quantity_unit: r.quantity_unit ?? '',
      in_stock: r.in_stock === 1,
      price: r.price_paid == null ? '' : String(r.price_paid),
      notes: r.notes,
      supplier_id: r.supplier_id,
      source_url: r.source_url ?? '',
      expense_category_id: r.expense_category_id,
    });
    setEditingId(r.id);
  }

  function closeForm() {
    setForm(null);
    setEditingId(null);
  }

  async function save() {
    if (!form || !tank || !form.product_name.trim()) return;
    try {
      const input = supplyFormToInput(form);
      if (editingId == null) await suppliesRepo.add(null, input);
      else await suppliesRepo.update(editingId, input);
      closeForm();
      await refresh();
    } catch (err) {
      setError(String((err as { message?: string } | undefined)?.message ?? err));
    }
  }

  async function usedUp(item: SupplyRow) {
    try {
      await suppliesRepo.archive(item.id);
      await refresh();
    } catch (err) {
      setError(String((err as { message?: string } | undefined)?.message ?? err));
    }
  }

  if (loading || (!!tank && rowsQuery.isPending && !rowsError)) {
    return (
      <FluidContainer className="flex items-center justify-center min-h-[40vh]">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader className="size-5 animate-spin" />
          <span>Loading…</span>
        </div>
      </FluidContainer>
    );
  }
  if (!tank) {
    return (
      <FluidContainer>
        <SectionHeader
          title="Tank not found"
          caption="This tank no longer exists."
          body={
            <RouterLink to="/tanks" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <Icon icon={icons.chevronsLeft} className="size-4" />
              <span>Back to tank list</span>
            </RouterLink>
          }
        />
      </FluidContainer>
    );
  }
  if (error) {
    return (
      <FluidContainer>
        <SectionHeader
          title="Could not load supplies"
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
  const expiredCount = rows.filter((r) => supplyStatus(r, now) === 'expired').length;

  const shown = filterSupplies(rows, { categories, statuses, search }, now);
  const categoryOptions = SUPPLY_CATEGORIES.map((c) => ({
    value: c.id,
    label: c.label,
    count: rows.filter((r) => r.category === c.id).length,
  }));
  const statusOptions = Object.entries(STATUS_BADGE).map(([value, b]) => ({ value, label: b.label }));

  return (
    <FluidContainer>
      <PageHeader
        level={2}
        title="Pantry"
        info={'Food, water treatments and fertiliser, shared by every aquarium. Opened food with no printed expiry counts as expired 90 days after opening. "Used up" hides the item.'}
        badges={
          <>
            <span className="neu-chip">{rows.length} item{rows.length === 1 ? '' : 's'}</span>
            {expiredCount > 0 ? <LevelBadge level="danger">{expiredCount} expired</LevelBadge> : null}
          </>
        }
        actions={
          <Button onClick={openAdd} size="sm" className="gap-1.5">
            <Icon icon={icons.plus} className="size-4" />
            <span>Add supply</span>
          </Button>
        }
      />

      {rows.length ? (
        <>
          <FilterToolbar search={{ value: search, onChange: setSearch, label: 'Search supplies' }}>
            <FilterMenu
              label="Category"
              groups={[{ options: categoryOptions }]}
              selected={categories}
              onChange={setCategories}
              emptyMeansAll
            />
            <FilterMenu
              label="Status"
              groups={[{ options: statusOptions }]}
              selected={statuses}
              onChange={setStatuses}
              emptyMeansAll
            />
          </FilterToolbar>
          {shown.length ? (
            <DenseTable label="Supplies" minWidth="46rem" cols={['auto', '7.5rem', '6.5rem', '6.5rem', '4.25rem', '13%', '9.5rem']}>
              <thead>
                <tr>
                  {['Product', 'Status', 'Opened', 'Expires', 'Price', 'Supplier', 'Actions'].map((h) => (
                    <th key={h} scope="col">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((item) => {
                  const badge = STATUS_BADGE[supplyStatus(item, now)];
                  const supplier = suppliers.find((s) => s.id === item.supplier_id);
                  const cat = expenseCategories.find((c) => c.id === item.expense_category_id);
                  const category = SUPPLY_CATEGORIES.find((c) => c.id === item.category)?.label ?? item.category;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="line-clamp-2 text-xs text-[var(--neu-text-muted)]" title={item.notes || undefined}>
                          <span className="text-sm font-semibold text-[var(--neu-text)]">{item.product_name || 'Unnamed'}</span>
                          {' · '}{category}
                          {item.quantity_left != null ? ` · ${item.quantity_left} ${item.quantity_unit ?? ''} left` : null}
                          {item.in_stock === 0 ? <span className="font-semibold text-[var(--neu-bad)]"> · Out of stock</span> : null}
                          {item.notes ? ` · ${item.notes}` : null}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <LevelBadge level={badge.level}>{badge.label}</LevelBadge>
                      </td>
                      <td className="whitespace-nowrap">{item.opened_date_iso ? formatDate(item.opened_date_iso) : '—'}</td>
                      <td className="whitespace-nowrap">{item.expiry_date_iso ? formatDate(item.expiry_date_iso) : '—'}</td>
                      <td className="whitespace-nowrap">{item.price_paid != null ? formatMoney(item.price_paid, money.currency) : '—'}</td>
                      <td>
                        <div className="flex items-center gap-x-2">
                          <span className="truncate" title={supplier?.name}>
                            {supplier ? (supplier.url ? <Link url={supplier.url} text={supplier.name} /> : supplier.name) : '—'}
                          </span>
                          {item.source_url ? (
                            <span className={safeHref(item.source_url) ? 'shrink-0' : 'min-w-0 truncate'} title={item.source_url}>
                              <Link url={item.source_url} text={safeHref(item.source_url) ? 'Source' : item.source_url} />
                            </span>
                          ) : null}
                        </div>
                        {cat ? <div className="truncate text-xs text-[var(--neu-text-muted)]" title={cat.name}>{cat.name}</div> : null}
                      </td>
                      <td>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                            Edit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => usedUp(item)}>
                            Used up
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DenseTable>
          ) : (
            <p className="py-4 text-center text-sm text-[var(--neu-text-muted)]">No supplies match these filters.</p>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center gap-2 py-6 text-muted-foreground">
          <div className="text-base">No supplies yet</div>
          <div className="text-sm">Track food, water conditioner and test kits so you know when they expire.</div>
          <Button onClick={openAdd} className="mt-2 gap-1.5">
            <Icon icon={icons.plus} className="size-4" />
            <span>Add your first supply</span>
          </Button>
        </div>
      )}

      <dialog.Dialog open={form !== null} onOpenChange={(open) => { if (!open) closeForm(); }}>
        <dialog.DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
          <dialog.DialogHeader>
            <dialog.DialogTitle>{editingId == null ? 'Add supply' : 'Edit supply'}</dialog.DialogTitle>
            <dialog.DialogDescription>Leave anything you don't know blank.</dialog.DialogDescription>
          </dialog.DialogHeader>
          {form ? (
            <form
              className="space-y-6"
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <FormGrid cols={3}>
                <SectionTitle>Item</SectionTitle>
                <Field label="Type">
                  <select
                    className={selectClass}
                    value={form.category}
                    onChange={(e) => {
                      const category = e.target.value;
                      setForm((f) => (f ? { ...f, category, expense_category_id: defaultExpenseId(category) } : f));
                    }}
                  >
                    {SUPPLY_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Product name">
                  <Input
                    autoFocus
                    placeholder="e.g. TetraMin flakes"
                    value={form.product_name}
                    onChange={(e) => set('product_name', e.target.value)}
                  />
                </Field>
                <Field label="Opened">
                  <input
                    type="date"
                    className={selectClass}
                    value={form.opened_date_iso}
                    onChange={(e) => set('opened_date_iso', e.target.value)}
                  />
                </Field>
                <Field label="Expires">
                  <input
                    type="date"
                    className={selectClass}
                    value={form.expiry_date_iso}
                    onChange={(e) => set('expiry_date_iso', e.target.value)}
                  />
                </Field>
                <Field label="Amount left">
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step="any"
                      className="neu-inset min-w-0 flex-1"
                      placeholder="e.g. 250"
                      value={form.quantity_left}
                      onChange={(e) => set('quantity_left', e.target.value)}
                    />
                    <select
                      className="neu-inset w-24"
                      value={form.quantity_unit}
                      onChange={(e) => set('quantity_unit', e.target.value)}
                    >
                      <option value="">—</option>
                      <option value="ml">ml</option>
                      <option value="g">g</option>
                      <option value="pcs">pcs</option>
                    </select>
                  </div>
                </Field>
                <label className="flex items-center gap-2 text-sm text-[var(--neu-text)] md:col-span-2 xl:col-span-1 xl:self-end xl:pb-2">
                  <input
                    type="checkbox"
                    checked={form.in_stock}
                    onChange={(e) => set('in_stock', e.target.checked)}
                  />
                  In stock
                </label>
                <SectionTitle>Purchase</SectionTitle>
                <Field label="Price">
                  <Input
                    inputMode="decimal"
                    placeholder="Optional"
                    value={form.price}
                    onChange={(e) => set('price', e.target.value)}
                  />
                </Field>
                <Field label="Supplier">
                  <select
                    className={selectClass}
                    value={form.supplier_id != null ? String(form.supplier_id) : ''}
                    onChange={(e) => set('supplier_id', e.target.value === '' ? null : Number(e.target.value))}
                  >
                    <option value="">—</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Source URL">
                  <Input
                    type="url"
                    placeholder="Where you bought it (optional)"
                    value={form.source_url}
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
              </FormGrid>
              <div>
                <Label className="mb-1.5 block text-sm font-medium">Notes</Label>
                <textarea
                  rows={3}
                  className={textareaClass}
                  value={form.notes}
                  onChange={(e) => set('notes', e.target.value)}
                />
              </div>
            </form>
          ) : null}
          {form ? (
            <dialog.DialogFooter>
              <FormActions
                isNew={editingId == null}
                onBack={closeForm}
                onDelete={async () => {
                  const id = editingId;
                  closeForm();
                  if (id == null) return;
                  try {
                    await suppliesRepo.archive(id);
                    await refresh();
                  } catch (err) {
                    setError(String((err as { message?: string } | undefined)?.message ?? err));
                  }
                }}
              />
              <Button onClick={save} disabled={!form.product_name.trim()}>
                {editingId == null ? 'Add supply' : 'Save changes'}
              </Button>
            </dialog.DialogFooter>
          ) : null}
        </dialog.DialogContent>
      </dialog.Dialog>
      <Equipment scope="pantry" />
    </FluidContainer>
  );
};

export default Supplies;
