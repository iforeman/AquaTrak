import { Sun, Moon, Monitor } from "lucide-react";
import type { Appearance } from "../lib/appearance";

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
      <p className="mb-3 text-sm text-[var(--neu-text-muted)]">AquaTrak look. Choose light, dark, or follow the system.</p>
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
    </>
  );
}
