import { Link } from "react-router-dom";
import { useUnits } from "../hooks/useUnits";
import { formatVolume } from "../lib/units";
import type { Tank } from "../lib/types";

export function OtherTanks({ tanks, currentId }: { tanks: Tank[]; currentId: string | undefined }) {
  const { volume } = useUnits();
  if (tanks.length <= 1) return null;
  return (
    <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
      {tanks.map((t) => (
        <Link
          key={t.id}
          to={`/tank/${t.id}`}
          data-tank-card
          aria-current={t.id === currentId ? "page" : undefined}
          className="neu-raised neu-slab grid gap-1 p-2.5 text-left"
        >
          {t.vol_total_litres != null && (
            <span className="neu-data text-xs text-[var(--neu-text-muted)]">{formatVolume(t.vol_total_litres, volume)}</span>
          )}
          <h3 className="neu-heading text-lg">{t.name}</h3>
        </Link>
      ))}
    </div>
  );
}
