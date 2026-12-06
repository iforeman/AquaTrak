import * as React from "react";
import { cn } from "cn";
import type { ReadingLevel } from "../../lib/waterGuide";

export const levelBadgeClass: Record<ReadingLevel, string> = {
  safe: "bg-green-100 text-green-800",
  caution: "bg-amber-100 text-amber-800",
  danger: "bg-red-100 text-red-800",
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
      {children ?? levelLabel[level]}
    </span>
  );
}

export { LevelBadge };
