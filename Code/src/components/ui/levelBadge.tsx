import * as React from "react";
import { cn } from "cn";
import type { ReadingLevel } from "../../lib/waterGuide";

export const levelBadgeClass: Record<ReadingLevel, string> = {
  safe: "bg-[color-mix(in_srgb,var(--neu-ok)_14%,var(--neu-card))] text-[var(--neu-ok)]",
  caution: "bg-[color-mix(in_srgb,var(--neu-warn)_14%,var(--neu-card))] text-[var(--neu-warn)]",
  danger: "bg-[color-mix(in_srgb,var(--neu-bad)_14%,var(--neu-card))] text-[var(--neu-bad)]",
};

const levelLabel: Record<ReadingLevel, string> = {
  safe: "Safe",
  caution: "Caution",
  danger: "Danger",
};

interface LevelBadgeProps extends React.ComponentProps<"span"> {
  level: ReadingLevel;
}

function LevelBadge({ level, className, children, ...props }: LevelBadgeProps) {
  return (
    <span
      data-slot="level-badge"
      data-level={level}
      className={cn(
        "inline-block px-2.5 py-0.5 rounded-full text-xs font-medium",
        levelBadgeClass[level],
        className,
      )}
      {...props}
    >
      <span data-level-dot aria-hidden="true" className="hidden" />
      {children ?? levelLabel[level]}
    </span>
  );
}

export { LevelBadge };
