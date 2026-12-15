import { Link } from "react-router-dom";
import { useUnits } from "../hooks/useUnits";
import { formatVolume } from "../lib/units";
import { LevelBadge } from "./ui/levelBadge";
import type { Tank } from "../lib/types";

export function TankCards({ tanks, currentId }: { tanks: Tank[]; currentId: string | undefined }) {
  const { volume } = useUnits();
  if (tanks.length === 0) return null;
  return (
    <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(12rem,1fr))]">
      {tanks.map((t, i) => (
        <Link
          key={t.id}
          to={`/tank/${t.id}`}
          data-tank-card
          aria-current={t.id === currentId ? "page" : undefined}
          className="neu-raised neu-slab grid gap-1 p-2.5 text-left"
        >
          <span className="neu-data text-xs text-[var(--neu-text-muted)]">{String(i + 1).padStart(2, "0")}</span>
          <h3 className="neu-heading text-lg">{t.name}</h3>
          {t.vol_total_litres != null && (
            <span className="neu-data text-xs text-[var(--neu-text-muted)]">{formatVolume(t.vol_total_litres, volume)}</span>
          )}
          {t.id === currentId && (
            <span>
              <LevelBadge level="safe">Viewing</LevelBadge>
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
