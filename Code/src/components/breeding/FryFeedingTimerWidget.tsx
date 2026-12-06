import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { Button } from "../ui/button";
import { formatCountdown } from "../../lib/breeding";
import { useBreedingStore } from "../../state/breeding";

export default function FryFeedingTimerWidget() {
  const timers = useBreedingStore((s) => s.timers);
  const markFed = useBreedingStore((s) => s.markFed);
  const [, setTick] = useState(0); // the interval only forces a re-render; time is read fresh below
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  const now = Date.now();
  const entries = Object.entries(timers).map(([id, t]) => ({ id, t, due: t.lastFedAt + t.intervalMin * 60_000 }));
  if (entries.length === 0) return null;
  const next = entries.reduce((a, b) => (b.due < a.due ? b : a));
  const water = next.t.stage.startsWith("Stage_2_") || next.t.stage.startsWith("Stage_3_");
  return (
    <div className="neu-chip flex flex-wrap items-center gap-2 px-3 py-1 text-sm text-[var(--neu-text)]">
      <Timer size={16} aria-hidden style={{ color: "var(--neu-accent-ink)" }} />
      <span>Next {next.t.label} feeding in {formatCountdown(next.due - now)}</span>
      <Button type="button" size="sm" onClick={() => markFed(next.id)}>Fed</Button>
      {water && <span role="status" className="text-[var(--neu-text-muted)]">Water change due: small daily change for fry</span>}
    </div>
  );
}
