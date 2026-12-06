import { useEffect, useState } from "react";
import { useUIStore } from "../state/ui";
import { useTanks } from "../hooks/useTanks";
import { useTankSummary } from "../hooks/useTankSummary";

export function StatusBarView({
  tankName,
  dueCount,
  now,
}: {
  tankName: string | null;
  dueCount: number;
  now: Date;
}) {
  return (
    <footer
      role="status"
      className="neu-raised rounded-2xl mx-4 mb-3 px-4 py-1.5 flex items-center gap-4 text-xs text-[var(--neu-text-muted)]"
    >
      <span className="flex-1 truncate">{tankName ?? "No tank selected"}</span>
      <span
        className={`neu-chip ${dueCount > 0 ? "text-[var(--neu-warn)]" : "text-[var(--neu-text-muted)]"}`}
      >
        {dueCount} due
      </span>
      <span className="tabular-nums">{now.toLocaleDateString()}</span>
      <span aria-hidden className="tabular-nums">
        {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </span>
    </footer>
  );
}

export default function StatusBar() {
  const selectedTankId = useUIStore((s) => s.selectedTankId);
  const { data: tanks } = useTanks();
  const s = useTankSummary(selectedTankId);

  const tankName = tanks?.find((t) => t.id === selectedTankId)?.name ?? null;
  const dueCount = s?.dueCount ?? 0;

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  return <StatusBarView tankName={tankName} dueCount={dueCount} now={now} />;
}
