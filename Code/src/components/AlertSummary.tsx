import { useId, useState } from "react";
import { LevelBadge } from "./ui/levelBadge";
import { Button } from "./ui/button";
import type { ReadingLevel } from "../lib/waterGuide";

type Rag = "info" | "warn" | "bad";

const SEVERITIES: { rag: Rag; label: string; level: ReadingLevel }[] = [
  { rag: "bad", label: "Act", level: "danger" },
  { rag: "warn", label: "Check", level: "caution" },
  { rag: "info", label: "Info", level: "safe" },
];

export function AlertSummary({ alerts }: { alerts: { rag: Rag; text: string }[] }) {
  const [open, setOpen] = useState<Rag | null>(null);
  const panelId = useId();
  const active = SEVERITIES.find((s) => s.rag === open);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-3">
        {SEVERITIES.map((s) => {
          const count = alerts.filter((a) => a.rag === s.rag).length;
          return (
            <button
              key={s.rag}
              type="button"
              disabled={count === 0}
              aria-expanded={open === s.rag}
              aria-controls={`${panelId}-${s.rag}`}
              onClick={() => setOpen(open === s.rag ? null : s.rag)}
              className="neu-raised neu-slab flex items-center gap-2 px-3 py-2 disabled:opacity-50"
            >
              <LevelBadge level={s.level}>{s.label}</LevelBadge>
              <span className="neu-data text-lg">{count}</span>
            </button>
          );
        })}
      </div>
      {active && (
        <div id={`${panelId}-${active.rag}`} className="neu-raised neu-slab grid gap-2 p-3">
          <ul className="grid gap-1.5 list-none">
            {alerts
              .filter((a) => a.rag === active.rag)
              .map((a, i) => (
                <li key={i}>{a.text}</li>
              ))}
          </ul>
          <div>
            <Button type="button" variant="outline" onClick={() => setOpen(null)}>
              Close
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
