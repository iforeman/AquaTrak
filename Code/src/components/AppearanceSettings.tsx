import { Sun, Moon, Monitor } from "lucide-react";
import { SectionTitle } from "./ui/sectionTitle";
import { ACCENTS, ACCENT_SWATCH, STYLES, SWATCHES, type Appearance } from "../lib/appearance";

const MODES = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "System", Icon: Monitor },
] as const;

export function AppearanceSettings({
  value,
  onChange,
}: {
  value: Appearance;
  onChange: (a: Appearance) => void;
}) {
  return (
    <>
      <h2 className="text-xl font-semibold mb-4">Appearance</h2>
      <p className="mb-3 text-sm text-[var(--neu-text-muted)]">Pick a look, then light, dark or follow the system.</p>
      <div className="space-y-4">
        <div className="space-y-2">
          <SectionTitle>Look</SectionTitle>
          <div role="radiogroup" aria-label="Look" className="grid gap-2 grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
            {STYLES.map(({ id, name, blurb }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={value.style === id}
                className={`neu-raised flex min-w-0 cursor-pointer flex-col gap-2 p-3 text-left${value.style === id ? " ring-2 ring-[var(--neu-accent-ink)]" : ""}`}
                onClick={() => onChange({ ...value, style: id })}
              >
                <span className="break-words font-semibold">{name}</span>
                <span className="text-sm text-[var(--neu-text-muted)]">{blurb}</span>
                <span aria-hidden className="mt-auto grid grid-cols-4 gap-1">
                  {[...SWATCHES[id].light, ...SWATCHES[id].dark].map((hex, i) => (
                    <span
                      key={i}
                      className="h-5 rounded border border-[var(--neu-text-muted)]/30 bg-[var(--sw)]"
                      style={{ ["--sw" as string]: hex }}
                    />
                  ))}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <SectionTitle>Mode</SectionTitle>
          <div role="group" aria-label="Mode" className="neu-pressed inline-flex max-w-full flex-wrap gap-1 rounded-full p-1.5">
            {MODES.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className="neu-btn rounded-full"
                aria-pressed={value.mode === id}
                onClick={() => onChange({ ...value, mode: id })}
              >
                <Icon size={16} aria-hidden />
                <span className="ml-1.5">{label}</span>
              </button>
            ))}
          </div>
        </div>
        {value.style === "tidemark" && (
          <div className="space-y-2">
            <SectionTitle>Accent</SectionTitle>
            <div role="radiogroup" aria-label="Accent" className="flex flex-wrap gap-3">
              {ACCENTS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={value.accent === id}
                  aria-label={label}
                  className={`size-7 cursor-pointer rounded-full border border-[var(--neu-text-muted)]/30 bg-[var(--sw)]${value.accent === id ? " ring-2 ring-[var(--neu-accent-ink)] ring-offset-2 ring-offset-[var(--neu-surface)]" : ""}`}
                  style={{ ["--sw" as string]: ACCENT_SWATCH[id] }}
                  onClick={() => onChange({ ...value, accent: id })}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
