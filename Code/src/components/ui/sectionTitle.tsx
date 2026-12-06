import type { ReactNode } from "react";

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3
      data-section-title
      className="col-span-full mt-2 text-xs font-bold tracking-[0.07em] text-[var(--neu-text-muted)] uppercase first:mt-0"
    >
      {children}
    </h3>
  );
}
