import type { ReactNode } from "react";
import { LevelBadge } from "./ui/levelBadge";

export type CalloutTone = "ok" | "warn" | "bad";

const toneLevel = { ok: "safe", warn: "caution", bad: "danger" } as const;
const toneColour = { ok: "var(--neu-accent)", warn: "var(--neu-warn)", bad: "var(--neu-bad)" } as const;

export function Callout({ title, badge, tone, children }: { title: string; badge: ReactNode; tone: CalloutTone; children: ReactNode }) {
  return (
    <div data-callout className="neu-raised neu-slab p-2.5" style={{ ["--neu-tone" as string]: toneColour[tone] }}>
      <div className="neu-heading flex items-start justify-between gap-2">
        <span>{title}</span>
        <LevelBadge level={toneLevel[tone]}>{badge}</LevelBadge>
      </div>
      <p className="text-xs neu-data text-[var(--neu-text-muted)]">{children}</p>
    </div>
  );
}

export function TankStage({ left, centre, right }: { left: ReactNode; centre: ReactNode; right: ReactNode }) {
  return (
    <div data-tank-stage className="grid grid-cols-1 gap-4 items-center md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]">
      <div data-stage-col="left" className="grid gap-4">{left}</div>
      <div className="order-first md:order-none">{centre}</div>
      <div data-stage-col="right" className="grid gap-4">{right}</div>
    </div>
  );
}

export function zoneStock<T extends { fish?: { swimZone?: string | null } | null }>(stock: T[]) {
  const inZone = (match: RegExp) => stock.filter((s) => match.test(s.fish?.swimZone?.toLowerCase() ?? ""));
  return { top: inZone(/top|all/), mid: inZone(/mid|all/), bottom: inZone(/bottom|all/) };
}
