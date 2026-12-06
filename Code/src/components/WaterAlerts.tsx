import { TriangleAlert } from "lucide-react";
import { type WaterReading } from "../lib/types";
import { waterAlerts } from "../lib/waterAlerts";

const WaterAlerts = ({ reading }: { reading: WaterReading | null }) => {
  const alerts = reading ? waterAlerts(reading) : [];

  return alerts.length ? (
    <ul className="space-y-2 list-none" aria-label="Water warnings">
      {alerts.map((a) => (
        <li
          key={a.key}
          className={`flex items-center gap-2 text-sm ${
            a.level === "danger"
              ? "text-[var(--neu-bad)]"
              : "text-[var(--neu-warn)]"
          }`}
        >
          <TriangleAlert className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>{a.text}</span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-[var(--neu-text-muted)]">No water warnings.</p>
  );
};

export default WaterAlerts;
