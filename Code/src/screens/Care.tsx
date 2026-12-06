import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { careRepo } from '../lib/repos/care';
import { ledgerRepo } from '../lib/repos/ledger';
import { CareTask, TankLedgerEvent } from '../lib/types';
import { readingsRepo } from '../lib/repos/readings';
import { plantStockRepo } from '../lib/repos/plantStock';
import { loadTankLoad } from '../lib/tankLoad';
import { cycleStage } from '../lib/cycle';
import { suggestTasks, newSuggestions } from '../lib/careSuggest';
import { weeklyStreak } from '../lib/careStreak';
import { addDays, localIsoDate, parseIsoDate, formatDate } from '../lib/money';
import { Check } from 'lucide-react';
import { SectionTitle } from '../components/ui/sectionTitle';
import { FormActions } from '../components/ui/formActions';
import { DenseTable, FluidContainer, FormGrid, PageHeader } from '../components/ui/page';
import { Button } from '../components/ui/button';
import { LevelBadge } from '../components/ui/levelBadge';

export const SELECT_CLASS =
  'mt-1 neu-inset w-full appearance-none pr-10 bg-no-repeat ' +
  '[background-image:url(data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%2716%27%20height=%2716%27%20viewBox=%270%200%2024%2024%27%20fill=%27none%27%20stroke=%27%2317876f%27%20stroke-width=%272%27%20stroke-linecap=%27round%27%20stroke-linejoin=%27round%3E%3Cpath%20d=%27m6%209%206%206%206-6%27/%3E%3C/svg%3E)] ' +
  '[background-position:right_0.625rem_center]';

export type RepeatKind = 'days' | 'weekly' | 'monthly' | 'yearly';

export interface CareTaskForm {
  task: string;
  repeat: RepeatKind;
  interval_days: number; // "Every N days"
  weeks: number; // "every N weeks" (a weekly task stores interval_days = weeks × 7)
  weekdays: string[]; // the toggled weekday digits 0-6 (0 = Sunday)
  month_day: number; // 1-31
  year_date: string; // the yearly date input's value, "YYYY-MM-DD" (stored as MM-DD)
  end_date: string; // optional "YYYY-MM-DD"
  priority: string;
  notes: string;
  size_band: string;
  log_as: string; // the maintenance kind a completion is filed under, or '' for none
}

export function emptyTaskForm(): CareTaskForm {
  return {
    task: '',
    repeat: 'weekly',
    interval_days: 7,
    weeks: 1,
    weekdays: [],
    month_day: 1,
    year_date: '',
    end_date: '',
    priority: 'medium',
    notes: '',
    size_band: '',
    log_as: '',
  };
}

export const LOG_AS_KINDS: { kind: string; label: string }[] = [
  { kind: '', label: 'None' },
  { kind: 'water_change', label: 'Water change' },
  { kind: 'fert_dose', label: 'Fertiliser dose' },
  { kind: 'filter_clean', label: 'Filter clean' },
  { kind: 'gravel_clean', label: 'Gravel clean' },
  { kind: 'note', label: 'Note' },
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_CHIPS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return 'th';
  switch (n % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

function yearlyLabel(yearDate: string | null | undefined): string {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(String(yearDate ?? ''));
  if (!m || m[1] === undefined || m[2] === undefined) return '';
  return `${+m[2]} ${MONTH_SHORT[+m[1] - 1] ?? ''}`.trim();
}

export function repeatLabel(
  task: Pick<CareTask, 'repeat_kind' | 'weekdays' | 'interval_days' | 'month_day' | 'year_date' | 'end_date'>,
): string {
  const kind = task.repeat_kind ?? 'days';
  let base: string;
  if (kind === 'weekly') {
    const days = String(task.weekdays ?? '')
      .split('')
      .filter((c) => c >= '0' && c <= '9')
      .sort()
      .map((d) => WEEKDAY_SHORT[+d])
      .filter(Boolean);
    const label = days.length ? days.join(', ') : 'weekly';
    const weeks = Math.round((task.interval_days || 7) / 7);
    base = weeks > 1 ? `${label} every ${weeks} weeks` : label;
  } else if (kind === 'monthly') {
    base = `monthly on the ${ordinal(task.month_day ?? 1)}`;
  } else if (kind === 'yearly') {
    base = `yearly on ${yearlyLabel(task.year_date)}`;
  } else {
    base = `every ${task.interval_days ?? 0} days`;
  }
  if (task.end_date) base += ` until ${formatDate(task.end_date)}`;
  return base;
}

export function formToTaskInput(
  form: CareTaskForm,
): Omit<CareTask, 'id' | 'tank_id' | 'created_at' | 'next_due'> {
  const kind = form.repeat;
  let interval_days: number;
  let weekdays: string | null = null;
  let month_day: number | null = null;
  let year_date: string | null = null;
  if (kind === 'days') {
    interval_days = form.interval_days || 1;
  } else if (kind === 'weekly') {
    interval_days = (form.weeks || 1) * 7;
    weekdays = [...new Set(form.weekdays)].sort().join('') || null;
  } else if (kind === 'monthly') {
    month_day = form.month_day || 1;
    interval_days = month_day;
  } else {
    month_day = null;
    year_date = form.year_date.length >= 10 ? form.year_date.slice(5, 10) : null;
    interval_days = 365;
  }
  return {
    task: form.task,
    frequency: kind === 'days' ? 'daily' : kind,
    interval_days,
    priority: form.priority,
    notes: form.notes,
    size_band: form.size_band,
    repeat_kind: kind,
    weekdays,
    month_day,
    year_date,
    end_date: form.end_date || null,
    log_kind: form.log_as || null,
    notification_base_id: 0,
    notification_count: 0,
  };
}

export function copyMessage(n: number): string {
  return `Copied to ${n} aquarium${n === 1 ? '' : 's'}`;
}

export interface CareColumn {
  key: string;
  title: string;
  items: CareTask[];
}

export function dayColumns(tasks: CareTask[], today: string = localIsoDate()): CareColumn[] {
  const d = (s: string | null | undefined) => String(s ?? '').slice(0, 10);
  const yesterday = addDays(parseIsoDate(today), -1);
  const tomorrow = addDays(parseIsoDate(today), 1);
  const nextDay = addDays(parseIsoDate(today), 2);
  return [
    { key: 'yesterday', title: 'Yesterday', items: tasks.filter((t) => d(t.next_due) <= yesterday) },
    { key: 'today', title: 'Today', items: tasks.filter((t) => d(t.next_due) === today) },
    { key: 'tomorrow', title: 'Tomorrow', items: tasks.filter((t) => d(t.next_due) === tomorrow) },
    { key: 'next', title: 'Next day', items: tasks.filter((t) => d(t.next_due) === nextDay) },
  ];
}

export async function doSkip(id: number, reload: () => Promise<void> | void): Promise<void> {
  await careRepo.skip(id);
  await reload();
}

export async function doSnooze(id: number, reload: () => Promise<void> | void): Promise<void> {
  await careRepo.snooze(id);
  await reload();
}

export async function doCopyAll(
  id: number,
  reload: () => Promise<void> | void,
  onCopied?: (message: string) => void,
): Promise<void> {
  const n = await careRepo.copyToAll(id);
  await reload();
  onCopied?.(copyMessage(n));
}

export interface CareSeed {
  tasks?: CareTask[];
  today?: string;
}

const CareScreen: React.FC<CareSeed> = (seed) => {
  const { id: tankId } = useParams<{ id: string }>();
  const [tasks, setTasks] = useState<CareTask[]>(seed?.tasks ?? []);
  const [ledgerEvents, setLedgerEvents] = useState<TankLedgerEvent[]>([]);
  const [form, setForm] = useState<CareTaskForm>(emptyTaskForm());
  const [loading, setLoading] = useState<boolean>(seed?.tasks ? false : true);
  const [error, setError] = useState<string | null>(null);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);

  const today = seed?.today ?? localIsoDate();
  const columns = dayColumns(tasks, today);
  const overdueIds = new Set(columns.find((c) => c.key === 'yesterday')?.items.map((t) => t.id));
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!tankId) return;

    const loadTasksAndLedger = async () => {
      try {
        setLoading(true);
        const tasksResult = await careRepo.listByTank(tankId);
        const ledgerResult = await ledgerRepo.listByTank(tankId);

        setTasks(tasksResult);
        setLedgerEvents(ledgerResult);
      } catch (err) {
        setError('Failed to load data');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadTasksAndLedger();
  }, [tankId]);

  const reload = async () => {
    if (!tankId) return;
    try {
      const [nextTasks, nextEvents] = await Promise.all([
        careRepo.listByTank(tankId),
        ledgerRepo.listByTank(tankId),
      ]);
      setTasks(nextTasks);
      setLedgerEvents(nextEvents);
    } catch (err) {
      setError('Failed to load data');
      console.error(err);
    }
  };

  const run = (p: Promise<void>) =>
    p.catch((err) => {
      setError('Action failed');
      console.error(err);
    });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        name === 'interval_days' || name === 'weeks' || name === 'month_day'
          ? parseInt(value || '0', 10) || 0
          : value,
    }));
  };

  const toggleWeekday = (digit: string) => {
    setForm((prev) => ({
      ...prev,
      weekdays: prev.weekdays.includes(digit)
        ? prev.weekdays.filter((d) => d !== digit)
        : [...prev.weekdays, digit],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!tankId) return;

    try {
      await careRepo.create(tankId, formToTaskInput(form));

      const newTasks = await careRepo.listByTank(tankId);
      setTasks(newTasks);

      setForm(emptyTaskForm());
      setCopyMsg(null);
      setAdding(false);
    } catch (err) {
      setError('Failed to create task');
      console.error(err);
    }
  };

  const [suggestMsg, setSuggestMsg] = useState<string | null>(null);
  const handleSuggest = async () => {
    if (!tankId) return;
    try {
      const [loaded, readings, plants] = await Promise.all([
        loadTankLoad(tankId),
        readingsRepo.listByTank(tankId),
        plantStockRepo.listByTank(tankId),
      ]);
      const suggested = suggestTasks({
        litres: loaded.litres,
        bioloadRatio: loaded.ratio,
        hasPlants: loaded.plants !== 'none' || plants.length > 0,
        cycled: cycleStage(readings) === 'cycled',
      });
      const toAdd = newSuggestions(suggested, tasks.map((t) => t.task));
      for (const s of toAdd) {
        await careRepo.create(tankId, { ...s, size_band: '', notification_base_id: 0, notification_count: 0 });
      }
      setTasks(await careRepo.listByTank(tankId));
      setSuggestMsg(toAdd.length ? `Added ${toAdd.length} suggested task${toAdd.length === 1 ? '' : 's'}.` : 'You already have every suggested task.');
    } catch (err) {
      setError('Failed to suggest a schedule');
      console.error(err);
    }
  };

  const handleCompleteTask = (taskId: number) => {
    run((async () => {
      await careRepo.complete(taskId);
      await reload();
    })());
  };

  const streak = weeklyStreak(
    ledgerEvents.filter((e) => e.event_type === 'care_done').map((e) => e.occurred_at),
    new Date(),
  );

  if (loading) {
    return (
      <FluidContainer>
        <div className="neu-pressed p-4">Loading...</div>
      </FluidContainer>
    );
  }

  if (error) {
    return (
      <FluidContainer>
        <div className="neu-pressed p-4 text-[var(--neu-bad)]">Error: {error}</div>
      </FluidContainer>
    );
  }

  return (
    <FluidContainer>
      <PageHeader
        level={2}
        title="Care tasks"
        badges={
          <>
            <span className="neu-chip whitespace-nowrap">
              {tasks.length} task{tasks.length === 1 ? '' : 's'}
            </span>
            {overdueIds.size > 0 ? (
              <LevelBadge level="danger" className="whitespace-nowrap">{overdueIds.size} overdue</LevelBadge>
            ) : null}
            <span className="neu-chip whitespace-nowrap">
              Care streak: {streak} week{streak === 1 ? '' : 's'}
            </span>
          </>
        }
        actions={
          <>
            {suggestMsg && <span className="text-sm text-[var(--neu-text-muted)]">{suggestMsg}</span>}
            <button type="button" onClick={handleSuggest} className="neu-btn">
              Suggest schedule
            </button>
            <button type="button" aria-expanded={adding} onClick={() => setAdding((v) => !v)} className="neu-btn-primary">
              + Add task
            </button>
          </>
        }
      />

      {adding && (
      <div className="neu-raised p-4">
        <form onSubmit={handleSubmit} aria-label="Add New Care Task">
        <FormGrid cols={4}>
          <SectionTitle>Task</SectionTitle>
          <div className="col-span-full xl:col-span-2">
            <label className="block text-sm font-semibold text-[var(--neu-text)]">Task</label>
            <input
              type="text"
              name="task"
              value={form.task}
              onChange={handleInputChange}
              required
              className="mt-1 neu-inset w-full"
            />
          </div>

          <SectionTitle>Repeat</SectionTitle>
          <div>
            <label className="block text-sm font-semibold text-[var(--neu-text)]">Repeat</label>
            <select
              name="repeat"
              value={form.repeat}
              onChange={handleInputChange}
              className={SELECT_CLASS}
            >
              <option value="days">Every N days</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>

          {form.repeat === 'days' && (
            <div>
              <label className="block text-sm font-semibold text-[var(--neu-text)]">Every N days</label>
              <input
                type="number"
                name="interval_days"
                value={form.interval_days}
                onChange={handleInputChange}
                required
                min="1"
                className="mt-1 neu-inset w-full"
              />
            </div>
          )}

          {form.repeat === 'weekly' && (
            <div>
              <label className="block text-sm font-semibold text-[var(--neu-text)]">Every (weeks)</label>
              <input
                type="number"
                name="weeks"
                value={form.weeks}
                onChange={handleInputChange}
                min="1"
                className="mt-1 neu-inset w-full"
              />
            </div>
          )}

          {form.repeat === 'monthly' && (
            <div>
              <label className="block text-sm font-semibold text-[var(--neu-text)]">Day of month (1-31)</label>
              <input
                type="number"
                name="month_day"
                value={form.month_day}
                onChange={handleInputChange}
                min="1"
                max="31"
                className="mt-1 neu-inset w-full"
              />
            </div>
          )}

          {form.repeat === 'yearly' && (
            <div>
              <label className="block text-sm font-semibold text-[var(--neu-text)]">Yearly date</label>
              <input
                type="date"
                name="year_date"
                value={form.year_date}
                onChange={handleInputChange}
                className="mt-1 neu-inset w-full"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-[var(--neu-text)]">Ends on (optional)</label>
            <input
              type="date"
              name="end_date"
              value={form.end_date}
              onChange={handleInputChange}
              className="mt-1 neu-inset w-full"
            />
          </div>

          {form.repeat === 'weekly' && (
            <div className="col-span-full">
              <span className="block text-sm font-semibold text-[var(--neu-text)]">Weeks</span>
              <div
                className="mt-1 flex flex-wrap gap-2"
                role="group"
                aria-label="Repeat days"
              >
                {DAY_CHIPS.map((label, i) => {
                  const digit = String(i);
                  const active = form.weekdays.includes(digit);
                  return (
                    <button
                      key={digit}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleWeekday(digit)}
                      className={`neu-chip px-3 py-1 ${active ? 'neu-pressed' : 'neu-inset'}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <SectionTitle>Details</SectionTitle>
          <div>
            <label className="block text-sm font-semibold text-[var(--neu-text)]">Log as</label>
            <select
              name="log_as"
              value={form.log_as}
              onChange={handleInputChange}
              className={SELECT_CLASS}
            >
              {LOG_AS_KINDS.map((o) => (
                <option key={o.kind} value={o.kind}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[var(--neu-text)]">Priority</label>
            <select
              name="priority"
              value={form.priority}
              onChange={handleInputChange}
              className={SELECT_CLASS}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[var(--neu-text)]">Size Band</label>
            <input
              type="text"
              name="size_band"
              value={form.size_band}
              onChange={handleInputChange}
              className="mt-1 neu-inset w-full"
            />
          </div>

          <div className="col-span-full">
            <label className="block text-sm font-semibold text-[var(--neu-text)]">Notes</label>
            <textarea
              name="notes"
              value={form.notes}
              onChange={handleInputChange}
              rows={2}
              className="mt-1 neu-inset w-full"
            />
          </div>

          <div className="col-span-full flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="neu-btn-primary"
            >
              Add Task
            </button>
            <FormActions
              isNew
              onBack={() => window.history.back()}
              onDelete={() => {
                setForm(emptyTaskForm());
                setAdding(false);
              }}
            />
          </div>
        </FormGrid>
        </form>
      </div>
      )}

      <div className="neu-raised p-3">
        <h3 className="mb-2 text-sm font-semibold">Next four days</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
          {columns.map((col) => (
            <div key={col.key} className="neu-inset p-2">
              <h4 className="font-bold text-[var(--neu-text)]">{col.title}</h4>
              {col.items.length === 0 ? (
                <p className="text-[var(--neu-text-muted)]">None</p>
              ) : (
                <ul>
                  {col.items.map((t) => (
                    <li key={t.id} className="text-[var(--neu-text)]">
                      {t.task}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="neu-raised p-3">
        <h3 className="mb-2 text-base font-semibold">Care Tasks</h3>
        {copyMsg && <p className="text-sm text-[var(--neu-text-muted)] mb-2">{copyMsg}</p>}
        {tasks.length === 0 ? (
          <p>No care tasks found for this tank.</p>
        ) : (
          <DenseTable label="Care tasks" cols={['30%', '23%', '47%']} minWidth="45rem">
            <thead>
              <tr>
                <th>Task</th>
                <th>Next due</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => {
                const overdue = overdueIds.has(task.id);
                return (
                  <tr key={task.id}>
                    <td>
                      <span className="font-bold text-[var(--neu-text)]">{task.task}</span>
                      <span className="text-[var(--neu-text-muted)]"> · {repeatLabel(task)}</span>
                    </td>
                    <td className={overdue ? 'whitespace-nowrap text-[var(--neu-bad)]' : 'whitespace-nowrap'}>
                      {formatDate(task.next_due)}
                      {overdue ? ' overdue' : ''}
                    </td>
                    <td>
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleCompleteTask(task.id)}
                          className="text-[var(--neu-ok)]"
                        >
                          <Check aria-hidden />
                          Done
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => run(doSkip(task.id, reload))}
                          className="text-[var(--neu-text-muted)]"
                        >
                          Skip
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => run(doSnooze(task.id, reload))}
                          className="text-[var(--neu-text-muted)]"
                        >
                          Snooze 1 day
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => run(doCopyAll(task.id, reload, (msg) => setCopyMsg(msg)))}
                          className="text-[var(--neu-text-muted)]"
                        >
                          Copy to all
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DenseTable>
        )}
      </div>

      <div className="neu-raised p-3">
        <h3 className="mb-2 text-base font-semibold">Tank Ledger</h3>
        {ledgerEvents.length === 0 ? (
          <p>No ledger events found for this tank.</p>
        ) : (
          <DenseTable label="Tank ledger" cols={['11rem', '26%', '24%', 'auto']} minWidth="45rem">
            <thead>
              <tr>
                <th>Date</th>
                <th>Event</th>
                <th>Details</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {ledgerEvents.map((event) => (
                <tr key={event.id}>
                  <td className="whitespace-nowrap text-[var(--neu-text-muted)]">
                    {new Date(event.occurred_at).toLocaleString()}
                  </td>
                  <td className="font-bold">{event.title}</td>
                  <td className="text-[var(--neu-text-muted)]">{event.subtitle}</td>
                  <td>{event.note}</td>
                </tr>
              ))}
            </tbody>
          </DenseTable>
        )}
      </div>
    </FluidContainer>
  );
};

export default CareScreen;
