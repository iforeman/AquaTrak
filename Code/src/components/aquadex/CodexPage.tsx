import { useState, type ReactNode } from "react";
import { Specimen } from "../../lib/aquadex/specimen";
import { WaterType } from "../../lib/aquadex/catalog";
import { type JumpLink } from "./SpotlightArticle";
import { WaterGauges } from "./WaterGauges";

const WATER_LABEL: Record<WaterType, string> = {
  freshwater: "Freshwater",
  brackish: "Brackish",
  marine: "Seawater",
};

export interface CodexPageProps {
  specimen: Specimen | null;
  jumps: JumpLink[];
  record?: ReactNode;
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-xs uppercase tracking-wider text-[var(--neu-text-muted)]">
      {children}
    </h3>
  );
}

export function CodexPage({ specimen, jumps, record }: CodexPageProps) {
  const tabs = specimen && specimen.waterTypes.length > 1 ? specimen.waterTypes : [];
  const [active, setActive] = useState(0);
  const activeTab = Math.min(active, Math.max(0, tabs.length - 1));

  return (
    <aside className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm uppercase tracking-widest text-[var(--neu-text)]">
          Codex Page
        </h2>
        <span className="text-[10px] uppercase tracking-wider text-[var(--neu-text-muted)]">
          water parameters
        </span>
      </div>

      {!specimen ? (
        <p className="neu-inset rounded-xl p-3.5 text-sm text-[var(--neu-text-muted)]">
          Choose a species from the list to see its water parameters here.
        </p>
      ) : (
        <>
          {tabs.length > 0 && (
            <div role="tablist" aria-label="Water type" className="flex flex-wrap gap-1.5">
              {tabs.map((wt, i) => {
                const label = `${WATER_LABEL[wt] ?? wt}${i === 0 ? "" : " (tolerates)"}`;
                const pressed = i === activeTab;
                return (
                  <button
                    key={wt}
                    type="button"
                    role="tab"
                    aria-selected={pressed}
                    data-active={pressed ? "true" : undefined}
                    onClick={() => setActive(i)}
                    className={`neu-chip text-xs ${
                      pressed
                        ? "text-[var(--neu-accent-ink)]"
                        : "text-[var(--neu-text-muted)]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="neu-inset rounded-xl p-3.5">
            <WaterGauges specimen={specimen} />
          </div>

          <hr className="border-[var(--neu-shadow)]" />

          <div className="flex flex-col gap-2">
            <Heading>On this page</Heading>
            <ul role="list" className="flex flex-col gap-1">
              {jumps.map((j) => (
                <li key={j.id}>
                  <button
                    type="button"
                    onClick={() =>
                      document.getElementById(j.id)?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      })
                    }
                    className="neu-btn w-full justify-start rounded-lg text-xs"
                  >
                    {j.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {specimen.otherNames.length > 0 && (
            <div className="flex flex-col gap-2">
              <Heading>Also known as</Heading>
              <div className="flex flex-wrap gap-1.5">
                {specimen.otherNames.map((n) => (
                  <span
                    key={n}
                    className="neu-chip px-2 py-0.5 text-xs text-[var(--neu-text)]"
                  >
                    {n}
                  </span>
                ))}
              </div>
            </div>
          )}

          {record != null && (
            <div className="flex flex-col gap-2">
              <Heading>This record</Heading>
              <div>{record}</div>
            </div>
          )}
        </>
      )}
    </aside>
  );
}

export default CodexPage;
