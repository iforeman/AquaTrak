import * as React from "react";

type DialTone = "ok" | "warn" | "bad";

const TONE_COLOR: Record<DialTone, string> = {
  ok: "var(--neu-ok)",
  warn: "var(--neu-warn)",
  bad: "var(--neu-bad)",
};

interface NeuDialProps {
  value: number;
  label: string;
  tone: DialTone;
  size?: number; // px, default 160
  className?: string; // responsive sizing needs important, e.g. "md:size-[200px]!" (beats the inline size)
}

export const NeuDial: React.FC<NeuDialProps> = ({
  value,
  label,
  tone = "ok",
  size = 160,
  className = "",
}) => {
  const pct = Math.max(0, Math.min(100, value));
  const color = TONE_COLOR[tone];
  return (
    <div
      role="img"
      aria-label={`${label}: ${value}%`}
      className={`neu-raised rounded-full relative flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        aria-hidden
        className="absolute inset-0 rounded-full"
        style={{
          background: `conic-gradient(${color} ${pct}%, var(--neu-surface) 0)`,
          WebkitMask: "radial-gradient(circle, transparent 62%, black 63%)",
          mask: "radial-gradient(circle, transparent 62%, black 63%)",
        }}
      />
      <div
        className="neu-pressed rounded-full flex flex-col items-center justify-center text-center px-2"
        style={{ width: "66%", height: "66%" }}
      >
        <span className="font-bold text-[var(--neu-text)] text-2xl leading-none">{value}%</span>
        <span className="mt-1 text-xs text-[var(--neu-text-muted)]">{label}</span>
      </div>
    </div>
  );
};

export type { DialTone };
