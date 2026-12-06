import { useState, useEffect, type ChangeEvent } from 'react';
import { APP_VERSION, APP_SEMVER } from "@/lib/version";
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { FluidContainer, FormGrid, PageHeader } from '@/components/ui/page';
import { exportAll, importAll, exportSettings, importSettings, compact } from '@/lib/backup';
import { notifyDueTasks } from '@/lib/notifications';
import { useUnits } from '@/hooks/useUnits';
import {
  useMoney,
  CURRENCIES,
  formatMoney,
  type Currency,
  localIsoDate,
  DATE_FORMATS,
  DATE_FORMAT_EXAMPLES,
  saveDateFormat,
  loadDateFormat,
  type DateFormat,
} from '@/lib/money';
import {
  READING_PARAMS,
  READING_LABEL_DEFAULTS,
  saveReadingLabel,
  loadReadingLabels,
  type ReadingParam,
  type ReadingLabel,
} from '@/lib/readingLabels';
import { settingsRepo } from '@/lib/repos/settings';
import { AI_MODEL_KEY } from '@/lib/ai';
import { expenseCategoriesRepo, removalReasonsRepo } from '@/lib/repos/lookups';
import {
  type ExpenseCategory,
  type RemovalReason,
  type RemovableDomain,
} from '@/lib/types';
import { AppearanceSettings } from '@/components/AppearanceSettings';
import { type Appearance, loadAppearance, saveAppearance, applyAppearance } from '@/lib/appearance';
import { loadPresets, savePresets, DEFAULT_PRESETS } from '@/lib/logPresets';
import { DUE_PROMPT_KEY } from '@/components/DueTodayPrompt';
import { WelcomeDialog } from '@/components/Welcome';
import { SampleDataSettings } from '@/components/SampleDataSettings';
import { askConfirm, showMessage } from '@/lib/confirm';

const selectClass = 'neu-inset';

const READING_UNIT_PARAMS: ReadingParam[] = ["conductivity", "salinity"];

export function readNotifySetting(): boolean {
  try {
    return Boolean(JSON.parse(localStorage.getItem('settings') ?? '{}')?.notifyOnDueTasks);
  } catch {
    return false;
  }
}

export default function Settings() {
  const [tab, setTab] = useState<'general' | 'units'>('general');
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [notifyOnDueTasks, setNotifyOnDueTasks] = useState(readNotifySetting);
  const [aiModel, setAiModelState] = useState('');
  const {
    volume,
    setVolume,
    volumeOptions,
    length,
    setLength,
    lengthOptions,
    temp,
    setTemp,
    tempOptions,
    hardness,
    setHardness,
    hardnessOptions,
  } = useUnits();
  const { currency, kwhPrice, setCurrency, setKwhPrice } = useMoney();

  const [dateFormat, setDateFormatState] = useState<DateFormat>("dmy-short");
  useEffect(() => {
    void loadDateFormat().then(setDateFormatState);
  }, []);
  const changeDateFormat = (value: DateFormat) => {
    setDateFormatState(value);
    void saveDateFormat(value);
  };

  const [readingLabels, setReadingLabels] =
    useState<Record<ReadingParam, ReadingLabel>>(READING_LABEL_DEFAULTS);
  useEffect(() => {
    void loadReadingLabels().then(setReadingLabels);
  }, []);
  const updateReadingLabel = async (param: ReadingParam, patch: Partial<ReadingLabel>) => {
    setReadingLabels((prev) => ({ ...prev, [param]: { ...prev[param], ...patch } }));
    void saveReadingLabel(param, patch);
  };
  const resetReadingLabels = async () => {
    setReadingLabels(READING_LABEL_DEFAULTS);
    await Promise.all(
      READING_PARAMS.map((p) => saveReadingLabel(p, READING_LABEL_DEFAULTS[p])),
    );
  };

  const [compactAfterBackup, setCompactAfterBackup] = useState(true);
  const [compactionMsg, setCompactionMsg] = useState("");
  const loadCompactAfterBackup = () => {
    void settingsRepo.get("compact_after_backup", "1").then((v) => setCompactAfterBackup(v !== "0"));
  };
  useEffect(() => loadCompactAfterBackup(), []);
  const changeCompactAfterBackup = (on: boolean) => {
    setCompactAfterBackup(on);
    void settingsRepo.set("compact_after_backup", on ? "1" : "0");
  };

  const [startupDuePrompt, setStartupDuePrompt] = useState(true);
  useEffect(() => {
    void settingsRepo.get(DUE_PROMPT_KEY, "1").then((v) => setStartupDuePrompt(v !== "0"));
  }, []);
  const changeStartupDuePrompt = (on: boolean) => {
    setStartupDuePrompt(on);
    void settingsRepo.set(DUE_PROMPT_KEY, on ? "1" : "0");
  };

  const [appearance, setAppearance] = useState(loadAppearance);
  const changeAppearance = (a: Appearance) => {
    setAppearance(a);
    saveAppearance(a);
    applyAppearance(a);
  };

  useEffect(() => {
    let active = true;
    settingsRepo.get(AI_MODEL_KEY, '').then((v) => {
      if (active) setAiModelState(v);
    });
    return () => {
      active = false;
    };
  }, []);

  const changeNotify = (on: boolean) => {
    setNotifyOnDueTasks(on);
    try {
      let prev: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(localStorage.getItem('settings') ?? '{}');
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) prev = parsed;
      } catch {
        prev = {};
      }
      localStorage.setItem('settings', JSON.stringify({ ...prev, notifyOnDueTasks: on }));
    } catch (error) {
      console.error('Error saving settings:', error);
    }
    if (on) void notifyDueTasks();
  };

  const handleExport = async () => {
    try {
      setCompactionMsg("");
      const data = await exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aquatic-backup-${localIsoDate()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      if (compactAfterBackup) {
        const { before, after } = await compact();
        setCompactionMsg(`Freed ${Math.max(0, Math.round((before - after) / 1024))} KB`);
      }
    } catch (error) {
      console.error('Error exporting data:', error);
      await showMessage('Failed to export data');
    }
  };

  const handleImport = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';

    input.onchange = async (e: Event) => {
      try {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;

        if (!(await askConfirm('This will overwrite all current data with the file you picked.', { confirmLabel: 'Import and overwrite', danger: true }))) {
          return;
        }

        const text = await file.text();
        const data = JSON.parse(text);
        await importAll(data);
        await showMessage('Data imported successfully');

        window.location.reload();
      } catch (error) {
        console.error('Error importing data:', error);
        await showMessage('Failed to import data. Please check the file format.');
      }
    };

    input.click();
  };

  const handleExportSettings = async () => {
    try {
      const data = await exportSettings();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aquatrak-settings-${localIsoDate()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting settings:', error);
      await showMessage('Failed to export settings');
    }
  };

  const handleImportSettings = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';

    input.onchange = async (e: Event) => {
      try {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;

        const text = await file.text();
        const json = JSON.parse(text);
        const n = await importSettings(json);
        await showMessage(`Loaded ${n} settings`);
        window.location.reload();
      } catch (error) {
        console.error('Error importing settings:', error);
        await showMessage('Failed to import settings. Please check the file format.');
      }
    };

    input.click();
  };

  const setAiModel = (value: string) => {
    setAiModelState(value);
    void settingsRepo.set(AI_MODEL_KEY, value);
  };

  return (
    <FluidContainer>
      <PageHeader
        title="Settings"
        toolbar={
      <div role="tablist" aria-label="Settings sections" className="flex gap-2">
        <button
          type="button"
          role="tab"
          id="settings-tab-general"
          aria-controls="settings-panel-general"
          aria-selected={tab === 'general'}
          data-active={tab === 'general' ? 'true' : undefined}
          className="neu-btn"
          onClick={() => setTab('general')}
        >
          General
        </button>
        <button
          type="button"
          role="tab"
          id="settings-tab-units"
          aria-controls="settings-panel-units"
          aria-selected={tab === 'units'}
          data-active={tab === 'units' ? 'true' : undefined}
          className="neu-btn"
          onClick={() => setTab('units')}
        >
          Unit Settings
        </button>
      </div>
        }
      />

      <div role="tabpanel" id="settings-panel-general" aria-labelledby="settings-tab-general" hidden={tab !== 'general'} className="space-y-3">

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 [&_button]:h-auto [&_button]:min-h-8 [&_button]:whitespace-normal">
        <div className="neu-raised p-4">
          <AppearanceSettings value={appearance} onChange={changeAppearance} />
        </div>

        <div className="neu-raised p-4">
          <h2 className="text-lg font-semibold mb-3">Backup & Restore</h2>

          <div className="flex flex-col gap-2">
            <Button onClick={handleExport} className="w-full">
              Export Data
            </Button>
            <Button onClick={handleImport} variant="outline" className="w-full">
              Import Data
            </Button>
          </div>

          <div className="mt-2 flex flex-col gap-2">
            <Button onClick={handleExportSettings} variant="outline" className="w-full">
              Export settings
            </Button>
            <Button onClick={handleImportSettings} variant="outline" className="w-full">
              Import settings
            </Button>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <Label htmlFor="compact_after_backup">Compact after backup</Label>
            <input
              id="compact_after_backup"
              type="checkbox"
              className="neu-toggle"
              checked={compactAfterBackup}
              onChange={(e) => changeCompactAfterBackup(e.target.checked)}
            />
          </div>

          {compactionMsg && (
            <p className="mt-2 text-sm text-[var(--neu-ok)]">{compactionMsg}</p>
          )}
        </div>

        <div className="neu-raised p-4">
          <h2 className="text-lg font-semibold mb-3">AI</h2>

          <div className="flex flex-col gap-1">
            <Label htmlFor="ai-model">Vision model</Label>
            <Input
              id="ai-model"
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              placeholder="e.g. qwen3.8:27b (leave blank for the app default)"
            />
          </div>

          <p className="mt-2 text-sm text-[var(--neu-text-muted)]">
            The on-device Ollama model used for stock photo ID, strip reads and tank
            scans. Leave blank to use the app default.
          </p>
        </div>

        <SampleDataSettings />
        </div>

        <div className="neu-raised p-4">
          <h2 className="text-lg font-semibold mb-3">Presets</h2>
          <div className="grid gap-4 lg:grid-cols-3">
            <section aria-label="Expense categories">
              <h3 className="text-lg font-semibold mb-3">Expense categories</h3>
              <ExpenseCategoryList />
            </section>
            <section aria-label="Removal reasons">
              <h3 className="text-lg font-semibold mb-3">Removal reasons</h3>
              <RemovalReasonsList />
            </section>
            <section aria-label="Logbook presets">
              <h3 className="text-lg font-semibold mb-3">Logbook presets</h3>
              <LogbookPresets />
            </section>
          </div>
        </div>

        <div className="neu-raised p-4 grid gap-4 md:grid-cols-2">
            <section aria-label="Report">
              <h2 className="text-lg font-semibold mb-3">Report</h2>
              <ReportSettings />
            </section>
            <section aria-label="Notifications">
              <h2 className="text-lg font-semibold mb-3">Notifications</h2>

              <div className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  id="notify-on-due-tasks"
                  checked={notifyOnDueTasks}
                  onChange={(e) => changeNotify(e.target.checked)}
                  className="neu-toggle"
                />
                <Label htmlFor="notify-on-due-tasks">Notify on due tasks</Label>
              </div>

              <p className="mt-2 text-sm text-[var(--neu-text-muted)]">
                Enable notifications for care tasks that are due
              </p>

              <div className="mt-4 flex items-center space-x-3">
                <input
                  type="checkbox"
                  id="startup-due-prompt"
                  checked={startupDuePrompt}
                  onChange={(e) => changeStartupDuePrompt(e.target.checked)}
                  className="neu-toggle"
                />
                <Label htmlFor="startup-due-prompt">Show tasks due today when the app opens</Label>
              </div>

              <p className="mt-2 text-sm text-[var(--neu-text-muted)]">
                Greet you with the care tasks due today as you open the app
              </p>
            </section>
        </div>
        <p className="text-sm text-[var(--neu-text-muted)]">AquaTrak {APP_VERSION} <span className="tabular-nums">({APP_SEMVER})</span></p>
      </div>

      <div role="tabpanel" id="settings-panel-units" aria-labelledby="settings-tab-units" hidden={tab !== 'units'} className="grid gap-3 xl:grid-cols-2">
        <div className="neu-raised p-4">
          <h2 className="text-lg font-semibold mb-3">Money</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="currency">Currency</Label>
              <select
                id="currency"
                value={currency}
                onChange={(e) => void setCurrency(e.target.value as Currency)}
                className={selectClass}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="kwhPrice">Electricity price per kWh</Label>
              <Input
                id="kwhPrice"
                type="number"
                min={0}
                step={0.01}
                inputMode="decimal"
                value={kwhPrice}
                onChange={(e) => void setKwhPrice(Number(e.target.value) || 0)}
              />
            </div>
          </div>

          <p className="mt-2 text-sm text-[var(--neu-text-muted)]">
            Used for the filtration running-cost estimate ({formatMoney(kwhPrice, currency)}/kWh).
          </p>
        </div>

        <div className="neu-raised p-4">
          <h2 className="text-lg font-semibold mb-3">Date format</h2>

          <div className="flex flex-col gap-1">
            <Label htmlFor="date-format">Date format</Label>
            <select
              id="date-format"
              value={dateFormat}
              onChange={(e) => changeDateFormat(e.target.value as DateFormat)}
              className={selectClass}
            >
              {DATE_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {DATE_FORMAT_EXAMPLES[f]}
                </option>
              ))}
            </select>
          </div>

          <p className="mt-2 text-sm text-[var(--neu-text-muted)]">
            How a date such as 02 Nov 2026 shows across the app.
          </p>
        </div>

        <div className="neu-raised p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Units</h2>
            <Button variant="outline" size="sm" onClick={() => setWelcomeOpen(true)}>
              Show the welcome again
            </Button>
          </div>
          <WelcomeDialog open={welcomeOpen} onOpenChange={setWelcomeOpen} />

          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            <UnitSelect
              label="Volume"
              value={volume}
              options={volumeOptions}
              onChange={setVolume}
            />
            <UnitSelect
              label="Length"
              value={length}
              options={lengthOptions}
              onChange={setLength}
            />
            <UnitSelect
              label="Temperature"
              value={temp}
              options={tempOptions}
              onChange={setTemp}
            />
            <UnitSelect
              label="Hardness"
              value={hardness}
              options={hardnessOptions}
              onChange={setHardness}
              displayFor={(u) => (u === "dH" ? "°dH / °KH" : "mg/L (ppm)")}
            />
          </div>

          <p className="mt-2 text-sm text-[var(--neu-text-muted)]">
            These preferences are stored locally and apply across the app.
          </p>
        </div>

        <div className="neu-raised p-4 xl:col-span-2">
          <h2 className="text-lg font-semibold mb-3">Reading labels</h2>

          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {READING_PARAMS.map((param) => (
              <div key={param} className="grid gap-2 sm:grid-cols-2 sm:items-end">
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`reading-label-${param}`}>
                    {READING_LABEL_DEFAULTS[param].label} label
                  </Label>
                  <Input
                    id={`reading-label-${param}`}
                    value={readingLabels[param].label}
                    onChange={(e) => void updateReadingLabel(param, { label: e.target.value })}
                  />
                </div>
                {READING_UNIT_PARAMS.includes(param) && (
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`reading-unit-${param}`}>{READING_LABEL_DEFAULTS[param].label} unit</Label>
                    <Input
                      id={`reading-unit-${param}`}
                      value={readingLabels[param].unit}
                      onChange={(e) => void updateReadingLabel(param, { unit: e.target.value })}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          <p className="mt-2 text-sm text-[var(--neu-text-muted)]">
            Temperature and KH keep the app's temperature / hardness unit, so only
            conductivity and salinity have an editable unit here.
          </p>

          <div className="mt-3">
            <Button onClick={() => void resetReadingLabels()} variant="outline">
              Reset labels
            </Button>
          </div>
        </div>
      </div>
    </FluidContainer>
  );
}

function UnitSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  displayFor,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  displayFor?: (value: T) => string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`unit-${label}`}>{label}</Label>
      <select
        id={`unit-${label}`}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={selectClass}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {displayFor ? displayFor(opt) : opt}
          </option>
        ))}
      </select>
    </div>
  );
}

function ExpenseCategoryList() {
  const [items, setItems] = useState<ExpenseCategory[]>([]);
  const [name, setName] = useState('');

  useEffect(() => {
    void (async () => setItems(await expenseCategoriesRepo.list()))();
  }, []);

  const handleAdd = async () => {
    const next = name.trim();
    if (!next) return;
    try {
      await expenseCategoriesRepo.add(next);
      setName('');
      setItems(await expenseCategoriesRepo.list());
    } catch (err) {
      console.error(err);
      await showMessage('Could not add the category. It may already exist.');
    }
  };

  const handleRemove = async (id: number) => {
    try {
      await expenseCategoriesRepo.remove(id);
      setItems(await expenseCategoriesRepo.list());
    } catch (err) {
      console.error(err);
      await showMessage('Could not remove the category.');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          aria-label="New expense category"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Substrate"
          className="sm:max-w-xs"
        />
        <Button onClick={() => void handleAdd()} variant="outline">
          Add category
        </Button>
      </div>

      <ul className="space-y-1">
        {items.map((cat) => (
          <li key={cat.id} className="flex items-center justify-between gap-3">
            <span>{cat.name}</span>
            <Button
              onClick={() => void handleRemove(cat.id)}
              variant="destructive"
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const DOMAIN_OPTIONS: { value: RemovableDomain; label: string }[] = [
  { value: 'fauna', label: 'Fauna' },
  { value: 'flora', label: 'Flora' },
  { value: 'equipment', label: 'Equipment' },
];

function RemovalReasonsList() {
  const [items, setItems] = useState<RemovalReason[]>([]);
  const [appliesTo, setAppliesTo] = useState<RemovableDomain>('fauna');
  const [name, setName] = useState('');

  useEffect(() => {
    void (async () => setItems(await removalReasonsRepo.list()))();
  }, []);

  const handleAdd = async () => {
    const next = name.trim();
    if (!next) return;
    try {
      await removalReasonsRepo.add(appliesTo, next);
      setName('');
      setItems(await removalReasonsRepo.list());
    } catch (err) {
      console.error(err);
      await showMessage('Could not add the reason. It may already exist.');
    }
  };

  const handleRemove = async (id: number) => {
    try {
      await removalReasonsRepo.remove(id);
      setItems(await removalReasonsRepo.list());
    } catch (err) {
      console.error(err);
      await showMessage('Could not remove the reason.');
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[160px_1fr_auto] sm:items-end">
        <div className="flex flex-col gap-1">
          <Label htmlFor="reason-applies-to">Applies to</Label>
          <select
            id="reason-applies-to"
            value={appliesTo}
            onChange={(e) => setAppliesTo(e.target.value as RemovableDomain)}
            className={selectClass}
          >
            {DOMAIN_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="reason-name">Reason</Label>
          <Input
            id="reason-name"
            aria-label="New removal reason"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Quarantine"
          />
        </div>
        <Button onClick={() => void handleAdd()} variant="outline">
          Add reason
        </Button>
      </div>

      <ul className="space-y-1">
        {items.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3">
            <span>
              {r.name}
              <span className="ml-2 text-xs text-[var(--neu-text-muted)]">{r.applies_to}</span>
            </span>
            <Button
              onClick={() => void handleRemove(r.id)}
              variant="destructive"
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LogbookPresets() {
  const [items, setItems] = useState<string[]>([]);
  const [name, setName] = useState("");

  useEffect(() => {
    void loadPresets().then(setItems);
  }, []);

  const persist = async (next: string[]) => {
    setItems(next);
    await savePresets(next);
  };

  const handleAdd = async () => {
    const next = name.trim();
    if (!next) return;
    setName("");
    await persist([...items, next]);
  };

  const handleRemove = async (i: number) => {
    await persist(items.filter((_, idx) => idx !== i));
  };

  const handleReset = async () => {
    await persist(DEFAULT_PRESETS);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          aria-label="New logbook preset"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Water change"
          className="sm:max-w-xs"
        />
        <Button onClick={() => void handleAdd()} variant="outline">
          Add preset
        </Button>
      </div>

      <ul className="space-y-1">
        {items.map((p, i) => (
          <li key={`${i}-${p}`} className="flex items-center justify-between gap-3">
            <span>{p}</span>
            <Button onClick={() => void handleRemove(i)} variant="destructive">
              Remove
            </Button>
          </li>
        ))}
      </ul>

      <div className="mt-3">
        <Button onClick={() => void handleReset()} variant="outline">
          Reset
        </Button>
      </div>
    </div>
  );
}

function ReportSettings() {
  const [footer, setFooter] = useState("");
  const [logo, setLogo] = useState("");
  const [includeCosts, setIncludeCosts] = useState(true);
  const [includeFert, setIncludeFert] = useState(true);

  useEffect(() => {
    void Promise.all([
      settingsRepo.get("report_footer", ""),
      settingsRepo.get("report_logo", ""),
      settingsRepo.get("report_include_costs", "1"),
      settingsRepo.get("report_include_fert", "1"),
    ]).then(([f, l, c, ft]) => {
      setFooter(f);
      setLogo(l);
      setIncludeCosts(c !== "0");
      setIncludeFert(ft !== "0");
    });
  }, []);

  const changeFooter = (v: string) => {
    setFooter(v);
    void settingsRepo.set("report_footer", v);
  };

  const onLogoFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 300 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
        }
        const dataUrl = canvas.toDataURL("image/png");
        setLogo(dataUrl);
        void settingsRepo.set("report_logo", dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    setLogo("");
    void settingsRepo.set("report_logo", "");
  };

  const changeIncludeCosts = (on: boolean) => {
    setIncludeCosts(on);
    void settingsRepo.set("report_include_costs", on ? "1" : "0");
  };

  const changeIncludeFert = (on: boolean) => {
    setIncludeFert(on);
    void settingsRepo.set("report_include_fert", on ? "1" : "0");
  };

  return (
    <div className="space-y-3">
      <FormGrid cols={2}>
      <div className="flex flex-col gap-1">
        <Label htmlFor="report-footer">Footer text</Label>
        <Input
          id="report-footer"
          value={footer}
          onChange={(e) => changeFooter(e.target.value)}
          placeholder="e.g., Printed with AquaTrak"
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="report-logo">Logo</Label>
        <input
          id="report-logo"
          type="file"
          accept="image/*"
          onChange={(e) => onLogoFile(e)}
          className="neu-inset text-sm"
        />
        {logo && (
          <div className="mt-2 flex items-center gap-3">
            <img src={logo} alt="Report logo preview" className="h-14 w-auto rounded" />
            <Button onClick={() => void removeLogo()} variant="outline">
              Remove
            </Button>
          </div>
        )}
      </div>
      </FormGrid>

      <div className="flex flex-col gap-2">
        <div className="flex items-center space-x-3">
          <input
            type="checkbox"
            id="report-include-costs"
            checked={includeCosts}
            onChange={(e) => changeIncludeCosts(e.target.checked)}
            className="neu-toggle"
          />
          <Label htmlFor="report-include-costs">Include costs</Label>
        </div>
        <div className="flex items-center space-x-3">
          <input
            type="checkbox"
            id="report-include-fert"
            checked={includeFert}
            onChange={(e) => changeIncludeFert(e.target.checked)}
            className="neu-toggle"
          />
          <Label htmlFor="report-include-fert">Include fertiliser plans</Label>
        </div>
      </div>
    </div>
  );
}
