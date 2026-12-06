import { useEffect, useState } from 'react';
import type { Tank } from '../../lib/types';
import { tanksRepo } from '../../lib/repos/tanks';
import { findTank } from '../../lib/tankKits';
import { resolveFiltrationMultiplier } from '../../lib/filtration';
import { LIVE_MULTIPLIER_HELP } from '../../lib/filterEquipment';
import { typeOf } from '../../lib/equipmentTypes';
import { InfoTip } from '../ui/infoTip';

export function LiveMultiplierView({ multiplier, hasFilter }: { multiplier: number | null; hasFilter: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-[var(--neu-text-muted)]">
      <span>Live multiplier</span>
      <InfoTip text={LIVE_MULTIPLIER_HELP} label="Live multiplier:" />
      <span className="font-semibold tabular-nums text-[var(--neu-text)]">{multiplier == null ? '--' : `×${multiplier.toFixed(2)}`}</span>
      {hasFilter ? null : <span>· add a filter to raise it</span>}
    </span>
  );
}

export function LiveMultiplier({ tank, rows }: { tank: Tank; rows: readonly { category: string }[] }) {
  const [multiplier, setMultiplier] = useState<number | null>(1);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const [kit, cfg] = await Promise.all([findTank(tank.tank_kit_id), tanksRepo.getFiltration(tank.id)]);
      if (alive) setMultiplier(resolveFiltrationMultiplier(kit?.litres ?? tank.vol_total_litres ?? 0, cfg));
    })().catch((error) => {
      console.error('Error working out the Live multiplier:', error);
      if (alive) setMultiplier(null); // neutral "--", not a stale value
    });
    return () => {
      alive = false;
    };
  }, [tank, rows]);
  const hasFilter = rows.some((r) => typeOf(r.category).key === 'filter');
  return <LiveMultiplierView multiplier={multiplier} hasFilter={hasFilter} />;
}

export default LiveMultiplier;
