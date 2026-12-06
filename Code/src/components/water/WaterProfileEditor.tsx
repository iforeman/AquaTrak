import { useUnits } from '../../hooks/useUnits';
import { useWaterProfile } from '../../hooks/useWaterProfile';
import {
  DEFAULT_PROFILE,
  PARAM_INFO,
  fromDisplay,
  paramsOfTier,
  toDisplay,
  unitOf,
  type ProfileParam,
  type Tier,
  type WaterProfile,
} from '../../lib/waterProfile';

const GROUPS: { tier: Tier; title: string; hint: string }[] = [
  { tier: 'regular', title: 'Regular tests', hint: 'Weekly core tracking: shown first when you log a test and on the dashboard.' },
  { tier: 'adhoc', title: 'Ad-Hoc tests', hint: 'Monthly, troubleshooting or optional: one click away when you log a test.' },
  { tier: 'hidden', title: 'Hidden', hint: 'Not offered when logging and not charted.' },
];

const TIER_LABEL: Record<Tier, string> = { regular: 'Regular', adhoc: 'Ad-Hoc', hidden: 'Hidden' };

export function WaterProfileEditor({ tankId }: { tankId: string }) {
  const { profile, loaded, save } = useWaterProfile(tankId);
  const units = useUnits();
  const set = (p: ProfileParam, patch: Partial<WaterProfile[ProfileParam]>) =>
    void save({ ...profile, [p]: { ...profile[p], ...patch } });

  const commit = (p: ProfileParam, which: 'min' | 'max', raw: string) => {
    const t = raw.trim();
    if (t === '') return set(p, { [which]: null });
    const n = Number(t);
    if (Number.isFinite(n)) set(p, { [which]: fromDisplay(p, n, units) });
  };
  const shown = (p: ProfileParam, v: number | null) => (v == null ? '' : String(toDisplay(p, v, units)));

  return (
    <section aria-labelledby={`wp-${tankId}`} className="neu-raised min-w-0 space-y-3 p-4">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 id={`wp-${tankId}`} className="text-lg font-semibold text-[var(--neu-text)]">
          Water tests and target ranges
        </h2>
        <button type="button" className="neu-btn ml-auto text-sm" onClick={() => void save(DEFAULT_PROFILE)}>
          Reset to high-tech planted defaults
        </button>
      </div>
      {GROUPS.map((g) => {
        const params = paramsOfTier(profile, g.tier);
        return (
          <div key={g.tier} role="group" aria-label={g.title} className="space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h3 className="text-sm font-semibold uppercase text-[var(--neu-text)]">
                {g.title} <span className="font-normal normal-case text-[var(--neu-text-muted)]">({params.length})</span>
              </h3>
              <p className="text-xs text-[var(--neu-text-muted)]">{g.hint}</p>
            </div>
            {params.length ? (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,29rem),1fr))] gap-x-6">
                {params.map((p) => {
                  const label = PARAM_INFO[p].label;
                  const unit = unitOf(p, units);
                  return (
                    <li key={p} className="grid grid-cols-[8rem_auto_1fr] items-center gap-3 border-b border-[var(--neu-border)] py-0.5 text-sm">
                      <span className="font-medium text-[var(--neu-text)]">{label}</span>
                      <select
                        aria-label={`${label} test type`}
                        value={profile[p].tier}
                        onChange={(e) => set(p, { tier: e.target.value as Tier })}
                        className="neu-inset px-2 py-1 text-sm"
                      >
                        {(Object.keys(TIER_LABEL) as Tier[]).map((t) => (
                          <option key={t} value={t}>{TIER_LABEL[t]}</option>
                        ))}
                      </select>
                      <span className="flex flex-wrap items-center gap-1.5 text-[var(--neu-text-muted)]">
                        Target
                        {(['min', 'max'] as const).map((w, i) => (
                          <span key={w} className="contents">
                            {i === 1 ? '–' : null}
                            <input
                              key={`${w}-${shown(p, profile[p][w])}-${loaded}`}
                              aria-label={`${label} target ${w}`}
                              type="number"
                              step="any"
                              defaultValue={shown(p, profile[p][w])}
                              onBlur={(e) => commit(p, w, e.target.value)}
                              className="neu-inset w-20 px-2 py-1 text-sm tabular-nums"
                            />
                          </span>
                        ))}
                        {unit}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-[var(--neu-text-muted)]">None.</p>
            )}
          </div>
        );
      })}
    </section>
  );
}

export default WaterProfileEditor;
