import type { ReactNode } from "react";
import { LevelBadge } from "./ui/levelBadge";
import { useUnits } from "../hooks/useUnits";
import { formatLength } from "../lib/units";
import { layout, type LayoutFishInput, type Zone } from "../lib/tankLayout";
import { dueStatus } from "../lib/equipmentDue";
import { EQUIPMENT_TYPES } from "../lib/equipmentTypes";

interface CutawayEquipment {
  id: string;
  category: string;
  name: string;
  last_serviced_iso: string | null;
  purchase_date_iso: string | null;
  created_at: string;
}

interface TankCutawayProps {
  tank: { width_cm: number; height_cm: number };
  stock: LayoutFishInput[];
  equipment: CutawayEquipment[];
  now?: Date;
}

const INK = "var(--neu-text)";
const CARD = "var(--neu-raised-bg, var(--neu-surface))";
const WATER_X = 390;
const WATER_W = 720;
const WATER_TOP = 164;
const WATER_H = 408;

const ZONE_FILL: Record<Zone, string> = {
  top: "var(--param-temperature)",
  mid: "var(--neu-accent)",
  bottom: "var(--neu-text-muted)",
};

interface Badge {
  n: number;
  x: number;
  y: number;
}

interface Drawn {
  tank?: ReactNode;
  cabinet?: ReactNode;
  hood?: ReactNode;
  badge: { x: number; y: number };
}

function firstWord(name: string): string {
  const w = name.trim().split(/\s+/)[0] ?? "";
  return w.length > 9 ? w.slice(0, 8) + "." : w;
}

function isCo2(item: CutawayEquipment): boolean {
  return /co2/i.test(item.name) || /co2/i.test(item.category);
}

function categoryLabel(key: string): string {
  return EQUIPMENT_TYPES.find((t) => t.key === key)?.label ?? key;
}

function fishPath(): string {
  return "M-22 0 q16 -8 32 0 q-16 8 -32 0 Z M10 0 l11 -6 v12 Z";
}

export function TankCutaway({ tank, stock, equipment, now }: TankCutawayProps) {
  const { length } = useUnits();
  const clock = now ?? new Date();
  const { fish, more } = layout(tank, stock, (cm) => formatLength(cm, length));
  const widthCm = Math.max(1, Number(tank.width_cm) || 1);
  const heightCm = Math.max(1, Number(tank.height_cm) || 1);

  const lightCount = Math.min(3, equipment.filter((e) => e.category === "light").length);
  const counters: Record<string, number> = {};
  const drawn: (Drawn | null)[] = equipment.map((item) => {
    const kind = isCo2(item) ? "co2" : item.category;
    const k = counters[kind] ?? 0;
    counters[kind] = k + 1;

    if (kind === "light") {
      if (k >= 3) return null;
      const slot = WATER_W / lightCount;
      const x = WATER_X + slot * k + slot * 0.1;
      const w = slot * 0.8;
      return {
        hood: <rect x={x} y={110} width={w} height={12} rx={3} fill="var(--neu-warn)" />,
        badge: { x: x + w / 2, y: 116 },
      };
    }
    if (kind === "heater") {
      if (k >= 2) return null;
      const x = k === 0 ? 424 : 1082;
      const y = k === 0 ? 200 : 290;
      const h = k === 0 ? 166 : 150;
      return {
        tank: (
          <g>
            <rect x={x} y={y} width={22} height={h} rx={11} fill="var(--neu-bad)" fillOpacity={0.25} stroke={INK} strokeWidth={2.5} />
            <circle cx={x} cy={y + 88} r={6} fill={INK} />
          </g>
        ),
        badge: { x: x + 11, y: y + 30 },
      };
    }
    if (kind === "filter") {
      if (k >= 1) return null;
      return {
        tank: (
          <g fill="none" stroke="var(--neu-accent)" strokeWidth={2.5}>
            <path d="M1060 140 V250 Q1060 262 1072 262 H1090" />
            <path d="M862 177 V420 Q862 438 884 438 H895" />
            <circle cx={1090} cy={260} r={7} fill={INK} stroke="none" />
            <circle cx={904} cy={438} r={10} fill={CARD} stroke={INK} strokeWidth={2} />
          </g>
        ),
        cabinet: (
          <g>
            <path d="M862 552 V642 M1030 552 V600 H876 V642" fill="none" stroke="var(--neu-accent)" strokeWidth={2.5} />
            <rect x={782} y={642} width={115} height={166} rx={8} fill={CARD} stroke={INK} strokeWidth={2.5} />
            <rect x={782} y={642} width={115} height={32} rx={7} fill="var(--neu-accent)" fillOpacity={0.45} stroke={INK} strokeWidth={2.5} />
            <circle cx={897} cy={660} r={7} fill={INK} />
          </g>
        ),
        badge: { x: 839, y: 740 },
      };
    }
    if (kind === "pump") {
      if (k >= 1) return null;
      return {
        tank: (
          <rect x={1046} y={172} width={28} height={22} rx={5} fill={CARD} stroke={INK} strokeWidth={2} />
        ),
        badge: { x: 1060, y: 183 },
      };
    }
    if (kind === "uv") {
      if (k >= 1) return null;
      return {
        cabinet: (
          <g>
            <path d="M897 738 H945" stroke="var(--neu-accent)" strokeWidth={2.5} />
            <rect x={945} y={718} width={128} height={40} rx={20} fill={CARD} stroke={INK} strokeWidth={2.5} />
            <rect x={965} y={730} width={88} height={16} rx={8} fill="var(--neu-accent)" fillOpacity={0.45} />
            <circle cx={1073} cy={738} r={7} fill={INK} />
          </g>
        ),
        badge: { x: 1009, y: 738 },
      };
    }
    if (kind === "air") {
      if (k >= 1) return null;
      return {
        tank: (
          <g>
            <path d="M440 740 V598 H640 V556" fill="none" stroke={INK} strokeWidth={2} strokeOpacity={0.6} />
            <rect x={625} y={546} width={30} height={14} rx={5} fill={CARD} stroke={INK} strokeWidth={2} />
            <g fill="none" stroke={INK} strokeOpacity={0.6} strokeWidth={1.5}>
              <circle cx={638} cy={520} r={4} />
              <circle cx={644} cy={470} r={5} />
              <circle cx={636} cy={414} r={4} />
              <circle cx={643} cy={356} r={6} />
              <circle cx={638} cy={296} r={5} />
            </g>
          </g>
        ),
        cabinet: (
          <rect x={400} y={752} width={80} height={56} rx={8} fill={CARD} stroke={INK} strokeWidth={2.5} />
        ),
        badge: { x: 440, y: 780 },
      };
    }
    if (kind === "co2") {
      if (k >= 1) return null;
      return {
        tank: (
          <g>
            <path d="M1030 140 V470" fill="none" stroke="var(--neu-accent)" strokeWidth={2.5} />
            <rect x={1018} y={470} width={24} height={18} rx={4} fill="var(--neu-accent)" fillOpacity={0.45} stroke={INK} strokeWidth={2} />
          </g>
        ),
        cabinet: (
          <g>
            <path d="M1102 640 V609 H1030 V584" fill="none" stroke="var(--neu-accent)" strokeWidth={2.5} />
            <rect x={1086} y={640} width={32} height={168} rx={10} fill={CARD} stroke={INK} strokeWidth={2.5} />
          </g>
        ),
        badge: { x: 1102, y: 700 },
      };
    }
    if (k >= 9) return null;
    const x = 500 + (k % 3) * 88;
    const y = 650 + Math.floor(k / 3) * 46;
    return {
      cabinet: (
        <g>
          <rect x={x} y={y} width={72} height={34} rx={8} fill={CARD} stroke={INK} strokeWidth={2} />
          <text x={x + 36} y={y + 29} textAnchor="middle" fontSize={13} fill="var(--neu-text-muted)">
            {firstWord(item.name)}
          </text>
        </g>
      ),
      badge: { x: x + 12, y: y + 12 },
    };
  });

  const badges: Badge[] = [];
  drawn.forEach((d, i) => {
    if (d) badges.push({ n: i + 1, x: d.badge.x, y: d.badge.y });
  });

  return (
    <div className="flex flex-col gap-3">
      <svg
        role="img"
        aria-label="Tank cutaway"
        viewBox="0 0 780 840"
        className="w-full h-auto"
        fontFamily="inherit"
      >
        <g transform="translate(-360 0)">
          <path d="M390 70 H1110 M390 62 V78 M1110 62 V78" stroke={INK} strokeWidth={2} fill="none" />
          <text x={750} y={58} textAnchor="middle" fontSize={26} fontWeight={600} fill={INK}>
            {formatLength(tank.width_cm, length)}
          </text>
          <rect x={390} y={104} width={720} height={24} rx={4} fill={INK} fillOpacity={0.8} />
          {drawn.map((d, i) => (d?.hood ? <g key={`h${i}`}>{d.hood}</g> : null))}
          <rect x={382} y={128} width={736} height={452} rx={6} fill={CARD} stroke={INK} strokeWidth={2.5} />
          <rect x={390} y={164} width={720} height={108} fill="var(--param-temperature)" fillOpacity={0.15} />
          <rect x={390} y={272} width={720} height={108} fill="var(--neu-accent)" fillOpacity={0.18} />
          <rect x={390} y={380} width={720} height={192} fill="var(--neu-text-muted)" fillOpacity={0.2} />
          <g stroke="var(--neu-accent)" strokeOpacity={0.45} strokeWidth={2}>
            <line x1={390} y1={272} x2={1110} y2={272} />
            <line x1={390} y1={380} x2={1110} y2={380} />
          </g>
          <line x1={390} y1={164} x2={1110} y2={164} stroke="var(--neu-accent)" strokeWidth={2} strokeDasharray="12 8" />
          <g fontSize={30} fontWeight={600} textAnchor="end">
            <text x={1100} y={206} fill="var(--param-temperature)">Top</text>
            <text x={1100} y={314} fill="var(--neu-accent)">Middle</text>
            <text x={1100} y={420} fill="var(--neu-text-muted)">Bottom</text>
          </g>
          <text
            x={0}
            y={0}
            transform="translate(372 470) rotate(-90)"
            textAnchor="middle"
            fontSize={26}
            fontWeight={600}
            fill={INK}
          >
            {formatLength(tank.height_cm, length)}
          </text>
          <path
            d="M390 494 Q520 482 650 488 T900 478 T1110 472 V572 H390 Z"
            fill="var(--neu-warn)"
            fillOpacity={0.35}
            stroke={INK}
            strokeWidth={2}
          />
          <path
            d="M392 526 Q600 518 800 522 T1108 518"
            fill="none"
            stroke={INK}
            strokeOpacity={0.5}
            strokeWidth={2}
            strokeDasharray="6 6"
          />
          {drawn.map((d, i) => (d?.tank ? <g key={`t${i}`}>{d.tank}</g> : null))}
          <g fill="var(--neu-accent)" fillOpacity={0.45} stroke="var(--neu-accent)" strokeWidth={2}>
            <path d="M510 488 C505 418 525 358 515 308 C530 358 535 418 522 488 Z" />
            <path d="M570 488 C565 428 585 378 590 336 C600 388 590 438 580 488 Z" />
            <path d="M490 488 C480 438 470 398 488 368 C492 408 500 448 500 488 Z" />
            <path d="M930 482 C925 398 945 318 960 256 C965 338 950 418 942 482 Z" />
            <path d="M990 480 C985 418 1000 348 1015 316 C1018 378 1005 438 1000 480 Z" />
            <path d="M690 484 C700 458 730 446 760 452 C730 462 712 474 700 486 Z" />
          </g>
          <g stroke={INK} strokeWidth={2}>
            {fish.map((f, i) => {
              const px = f.len > 0 ? (f.len / widthCm) * WATER_W : 40;
              const s = Math.min(2, Math.max(0.4, px / 43));
              const x = WATER_X + (f.x / widthCm) * WATER_W;
              const y = WATER_TOP + (f.y / heightCm) * WATER_H;
              return (
                <path
                  key={i}
                  data-fish={f.zone}
                  d={fishPath()}
                  transform={`translate(${x} ${y}) scale(${s})`}
                  fill={ZONE_FILL[f.zone]}
                />
              );
            })}
          </g>
          {more > 0 ? (
            <text x={400} y={196} fontSize={24} fontWeight={600} fill={INK}>
              {`+${more} more`}
            </text>
          ) : null}
          <rect x={372} y={584} width={756} height={240} rx={6} fill={CARD} stroke={INK} strokeWidth={2.5} />
          <line x1={374} y1={609} x2={1126} y2={609} stroke={INK} strokeWidth={2} strokeDasharray="8 6" />
          {drawn.map((d, i) => (d?.cabinet ? <g key={`c${i}`}>{d.cabinet}</g> : null))}
          {badges.map((b) => (
            <g key={b.n}>
              <circle cx={b.x} cy={b.y} r={13} fill={CARD} stroke={INK} strokeWidth={2} />
              <text x={b.x} y={b.y + 6} textAnchor="middle" fontSize={17} fontWeight={700} fill={INK}>
                {b.n}
              </text>
            </g>
          ))}
        </g>
      </svg>
      {equipment.length === 0 ? (
        <p className="text-sm text-[var(--neu-text-muted)]">No equipment yet.</p>
      ) : (
        <ul
          aria-label="Equipment in this tank"
          className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(14rem,1fr))]"
        >
          {equipment.map((item, i) => {
            const due = dueStatus(item, clock);
            const overdue = due.daysToDue < 0;
            const level = overdue ? "danger" : due.daysToDue <= 14 ? "caution" : "safe";
            const text = overdue ? `Overdue ${-due.daysToDue}d` : `Due in ${due.daysToDue}d`;
            return (
              <li key={item.id} data-equipment-callout className="neu-raised neu-slab p-2 flex items-center gap-2">
                <span className="neu-data text-sm shrink-0">{i + 1}</span>
                <span className="flex flex-col min-w-0 grow">
                  <span className="neu-heading text-sm truncate">{item.name}</span>
                  <span className="text-xs text-[var(--neu-text-muted)]">{categoryLabel(item.category)}</span>
                </span>
                <LevelBadge level={level}>{text}</LevelBadge>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
