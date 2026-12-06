import { useId } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  Fish,
  Gauge,
  Leaf,
  Thermometer,
  FlaskConical,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { useTankSummary, type TankSummary } from "../hooks/useTankSummary";
import { useTanks } from "../hooks/useTanks";
import { useUnits } from "../hooks/useUnits";
import { useUIStore } from "../state/ui";
import { tankSizeLabel } from "../screens/MyTanks";
import { pathForTank } from "./TankTabs";
import { formatTemp, formatHardness, type HardnessUnit } from "../lib/units";

const DASH = "–";
const show = (v: string | number | null | undefined) =>
  v === null || v === undefined || v === "" ? DASH : String(v);

const Row = ({ Icon, label, value }: { Icon: LucideIcon; label: string; value: string }) => (
  <div className="flex items-center gap-3">
    <Icon size={18} aria-hidden className="text-[var(--neu-accent)]" />
    <dt className="text-xs text-[var(--neu-text-muted)] flex-1">{label}</dt>
    <dd className="neu-pressed rounded-xl px-3 py-1 text-sm tabular-nums text-right min-w-16 text-[var(--neu-text)]">
      {value}
    </dd>
  </div>
);

export function TankSummaryView({
  volume,
  temp,
  hardness = "dH",
  s,
}: {
  volume: string;
  temp: string | null;
  hardness?: HardnessUnit;
  s: TankSummary | null;
}) {
  const bioload = s && s.bioloadPct !== null ? `${s.bioloadPct}%` : DASH;
  const last = s?.last ?? null;
  const due = s?.dueCount ?? 0;
  const gh = last && last.gh != null ? formatHardness(last.gh, hardness, "gh") : null;
  const kh = last && last.kh != null ? formatHardness(last.kh, hardness, "kh") : null;

  return (
    <>
      <dl className="flex flex-col gap-2 p-3">
        <Row Icon={Box} label="Volume" value={show(volume)} />
        <Row Icon={Fish} label="Fish" value={show(s?.fishTotal)} />
        <Row Icon={Gauge} label="Bioload" value={bioload} />
        <Row Icon={Leaf} label="Plants" value={show(s?.plantTotal)} />
        <Row Icon={Thermometer} label="Temp" value={show(temp)} />
        <Row Icon={FlaskConical} label="pH" value={show(last?.ph)} />
        <Row Icon={FlaskConical} label="GH" value={show(gh)} />
        <Row Icon={FlaskConical} label="KH" value={show(kh)} />
      </dl>
      <div className="px-3 pb-3">
        <span
          className={`neu-chip ${due > 0 ? "text-[var(--neu-warn)]" : "text-[var(--neu-text-muted)]"}`}
        >
          Tasks due {due}
        </span>
      </div>
    </>
  );
}

export function neighbourIndex(at: number, n: 1 | -1, length: number): number {
  return ((at < 0 && n < 0 ? 0 : at) + n + length) % length;
}

export function TankPicker({ compact }: { compact?: boolean }) {
  const selectId = useId();
  const { data: tanks } = useTanks();
  const selectedTankId = useUIStore((s) => s.selectedTankId);
  const setSelectedTankId = useUIStore((s) => s.setSelectedTankId);

  const { pathname } = useLocation();
  const navigate = useNavigate();

  const list = tanks ?? [];
  const at = list.findIndex((t) => t.id === selectedTankId);
  const pick = (id: string | null) => {
    setSelectedTankId(id);
    const to = id && pathForTank(pathname, id);
    if (to) navigate(to);
  };
  const step = (n: 1 | -1) => {
    const next = list[neighbourIndex(at, n, list.length)];
    if (next) pick(next.id);
  };

  const select = (
    <select
      id={selectId}
      value={selectedTankId ?? ""}
      onChange={(e) => pick(e.target.value || null)}
      className={`neu-inset text-sm ${compact ? "min-w-0 flex-1" : "w-full"}`}
    >
      <option value="">Select a tank…</option>
      {list.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  );
  const stepButton = (n: 1 | -1, label: string, Icon: LucideIcon) => (
    <button
      type="button"
      onClick={() => step(n)}
      disabled={list.length === 0}
      aria-label={label}
      className={`neu-btn shrink-0 rounded-full p-0 ${compact ? "size-9" : "size-10"}`}
    >
      <Icon size={18} aria-hidden />
    </button>
  );
  const previous = stepButton(-1, "Previous tank", ChevronLeft);
  const next = stepButton(1, "Next tank", ChevronRight);

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <label htmlFor={selectId} className="sr-only">
          Tank
        </label>
        {previous}
        {select}
        {next}
      </div>
    );
  }

  return (
    <div>
      <label
        htmlFor={selectId}
        className="block text-xs uppercase tracking-wide text-[var(--neu-text-muted)] mb-1"
      >
        Tank
      </label>
      {select}
      <div className="mt-2 flex justify-between gap-2">
        {previous}
        {next}
      </div>
    </div>
  );
}

export const RAIL_ASIDE_CLASS = "neu-raised rounded-[28px] m-4 mr-0 max-h-[calc(100%-2rem)] overflow-y-auto";

export default function TankSummaryRail() {
  const selectedTankId = useUIStore((s) => s.selectedTankId);
  const { data: tanks } = useTanks();
  const { volume: volumeUnit, temp: tempUnit, hardness } = useUnits();
  const tank = tanks?.find((t) => t.id === selectedTankId) ?? null;
  const s = useTankSummary(selectedTankId);

  const volume = tank ? tankSizeLabel(tank, volumeUnit) : "";
  const last = s?.last ?? null;
  const temp = last && last.temperature !== null ? formatTemp(last.temperature, tempUnit) : null;

  return (
    <aside
      aria-label="Tank summary"
      className="neu-raised rounded-[28px] m-4 mr-0 max-h-[calc(100%-2rem)] overflow-y-auto"
    >
      <div className="p-3">
        <TankPicker />
      </div>
      <TankSummaryView volume={volume} temp={temp} hardness={hardness} s={s} />
    </aside>
  );
}
