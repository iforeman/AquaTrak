import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useUnits } from "../hooks/useUnits";
import { formatLength, type LengthUnit } from "../lib/units";
import {
  CM_PER_IN,
  CARD_H_MM,
  CARD_W_MM,
  MM_PER_CM,
  PX_PER_MM_MAX,
  PX_PER_MM_MIN,
  clampPxPerMm as clampMmPerPx,
  fitMmScale,
  mmToPx,
} from "../lib/screenCal";

export type SizeEntry = { name: string; maxSizeCm: number; body?: string };

type SizeCompareProps = {
  a: SizeEntry;
  b: SizeEntry;
  pxPerMm: number;
  onCalibrate?: (pxPerMm: number) => void;
};

const BODY: Record<string, { d: number; p: string }> = {
  tetra: { d: 34, p: "M2,17 C4,11 10,7 19,5 C27,3 33,3 38,4 C41,1 47,0 51,4 C59,7 68,10 75,14 L93,4 L89,17 L93,30 L75,20 C68,24 59,27 51,30 C47,34 41,33 38,30 C33,31 27,31 19,29 C10,27 4,23 2,17 Z" },
  livebearer: { d: 38, p: "M2,19 C4,13 10,9 18,7 C26,5 33,5 39,7 C42,3 48,3 52,7 C58,10 64,13 68,16 L90,4 L86,19 L90,34 L68,22 C64,25 58,28 52,31 C48,35 42,35 39,31 C33,33 26,33 18,31 C10,29 4,25 2,19 Z" },
  betta: { d: 62, p: "M3,31 C5,25 10,21 17,19 C25,17 33,17 40,20 C42,13 47,6 53,4 C56,3 58,6 57,11 C56,17 55,22 55,26 L97,2 C92,14 90,23 90,31 C90,39 92,48 97,60 L55,36 C55,41 56,47 57,53 C58,58 56,61 53,59 C47,56 42,50 40,43 C33,45 25,45 17,43 C10,41 5,37 3,31 Z" },
  gourami: { d: 50, p: "M3,25 C5,17 12,11 23,8 C34,5 46,5 56,9 C59,3 67,2 71,7 C77,12 83,18 87,24 L98,12 L94,25 L98,38 L87,26 C83,33 77,39 71,44 C67,49 59,48 56,42 C46,46 34,46 23,43 C12,40 5,33 3,25 Z M9,29 C13,37 16,45 15,50 L12,49 C12,44 9,37 6,31 Z" },
  cichlid: { d: 44, p: "M3,22 C5,16 11,11 20,9 C25,6 32,4 40,4 C50,4 58,6 64,9 C70,12 75,15 78,18 L96,5 L92,22 L96,39 L78,26 C75,29 70,32 64,35 C58,38 50,40 40,40 C32,40 25,38 20,35 C11,33 5,28 3,22 Z" },
  angelfish: { d: 94, p: "M10,46 C12,38 16,31 24,26 L30,22 L72,2 L60,34 L68,40 L96,30 L86,47 L96,64 L68,54 L60,60 L70,92 L38,70 L32,90 L26,66 C20,62 14,55 10,48 Z" },
  discus: { d: 88, p: "M8,44 C8,24 24,8 46,6 C60,5 73,11 81,22 L97,14 L92,44 L97,74 L81,66 C73,77 60,83 46,82 C24,80 8,64 8,44 Z" },
  catfish: { d: 30, p: "M2,15 C4,10 9,7 17,5 C27,3 38,3 48,5 C52,2 58,2 61,6 C68,8 74,10 78,13 L94,3 L90,15 L94,28 L78,18 C74,20 68,22 61,24 C58,27 52,27 48,25 C38,27 27,27 17,25 C9,23 4,20 2,15 Z" },
  cory: { d: 40, p: "M3,22 C5,16 10,12 18,10 C26,8 34,8 41,10 C44,5 51,4 55,9 C62,12 68,15 73,18 L91,8 L87,22 L91,37 L73,27 C68,30 62,32 55,34 C51,38 44,37 41,33 C34,35 26,35 18,33 C10,31 5,27 3,22 Z" },
  pleco: { d: 30, p: "M3,17 C3,12 8,8 16,6 C24,3 34,2 43,3 C47,0 55,0 58,4 C66,6 73,9 78,12 L95,3 L91,17 L95,29 L78,20 C74,23 68,25 61,26 C57,30 50,30 46,26 C34,27 24,26 16,24 C8,22 3,21 3,17 Z" },
  loach: { d: 20, p: "M2,10 C4,7 9,5 18,4 C30,2 44,2 56,3 C60,1 66,1 69,4 C76,5 82,6 86,8 L97,2 L94,10 L97,18 L86,12 C82,14 76,15 69,16 C66,19 60,19 56,17 C44,18 30,18 18,16 C9,15 4,13 2,10 Z" },
  eel: { d: 13, p: "M2,6 C4,3 10,2 20,1 C36,0 56,1 72,3 C80,4 86,5 90,6 L98,3 L96,6 L98,10 L90,7 C86,8 80,9 72,10 C56,12 36,13 20,12 C10,11 4,9 2,6 Z" },
  goldfish: { d: 56, p: "M3,28 C5,19 12,12 23,9 C33,6 43,7 51,11 C54,5 61,3 65,8 C70,12 74,18 76,24 L95,4 L89,28 L95,52 L76,32 C74,38 70,44 65,48 C61,53 54,51 51,45 C43,49 33,50 23,47 C12,44 5,37 3,28 Z" },
  rainbowfish: { d: 40, p: "M3,20 C5,14 11,10 19,8 C26,6 33,6 39,7 C42,3 48,2 52,6 C55,4 61,4 64,8 C70,11 76,14 80,17 L96,6 L92,20 L96,34 L80,23 C76,26 70,29 64,32 C61,36 55,36 52,34 C48,38 42,37 39,33 C33,34 26,34 19,32 C11,30 5,26 3,20 Z" },
  puffer: { d: 64, p: "M7,32 C7,17 18,6 33,3 C41,1 50,1 57,4 C67,8 75,17 79,27 L95,15 L90,32 L95,49 L79,37 C75,47 67,56 57,60 C50,63 41,63 33,61 C18,58 7,47 7,32 Z" },
  arowana: { d: 20, p: "M2,9 C4,5 9,3 18,2 C34,1 54,2 70,4 C76,5 81,6 85,8 L97,1 L94,10 L97,19 L85,12 C81,14 76,15 70,16 C54,18 34,18 18,17 C9,16 4,13 2,9 Z" },
  shrimp: { d: 48, p: "M14,34 C14,20 26,10 44,9 C62,8 78,14 88,24 L99,15 L96,30 L99,45 L88,36 C84,40 76,43 66,44 C48,46 30,44 20,40 C16,38 14,36 14,34 Z M15,28 L2,16 L3,20 L16,31 Z M16,37 L4,47 L5,43 L17,35 Z" },
  snail: { d: 72, p: "M27,34 a25,23 0 1,1 50,0 a25,23 0 1,1 -50,0 Z M4,60 C8,54 16,51 28,50 C48,47 72,50 88,56 C92,58 92,65 88,67 C64,72 20,72 8,67 C3,65 2,62 4,60 Z" },
  crab: { d: 66, p: "M50,20 C64,20 76,28 76,38 C76,48 64,56 50,56 C36,56 24,48 24,38 C24,28 36,20 50,20 Z M26,30 L8,16 L2,20 L20,36 Z M74,30 L92,16 L98,20 L80,36 Z M28,48 L10,58 L14,63 L32,54 Z M72,48 L90,58 L86,63 L68,54 Z M40,22 L36,10 L40,9 L45,21 Z M60,22 L64,10 L60,9 L55,21 Z" },
  crayfish: { d: 44, p: "M22,22 C22,15 32,11 48,11 C64,11 78,15 84,20 L96,13 L99,22 L96,31 L84,24 C78,29 64,33 48,33 C32,33 22,29 22,22 Z M22,18 L8,8 L2,13 L14,21 Z M22,26 L8,36 L2,31 L14,23 Z M36,33 L33,42 L37,43 L41,34 Z M62,33 L66,42 L70,41 L66,32 Z" },
  ray: { d: 68, p: "M50,16 C68,16 86,22 96,30 C99,32 99,36 96,38 C86,46 68,52 50,52 C32,52 14,46 4,38 C1,36 1,32 4,30 C14,22 32,16 50,16 Z M50,16 C52,10 53,5 52,1 L56,2 C57,7 55,12 53,17 Z" },
  axolotl: { d: 36, p: "M4,18 C4,11 12,6 24,5 C42,3 62,5 78,9 C84,10 89,12 92,14 L99,9 L96,18 L99,27 L92,22 C89,24 84,26 78,27 C62,31 42,33 24,31 C12,30 4,25 4,18 Z M22,6 L12,1 L11,4 L20,9 Z M22,30 L12,35 L11,32 L20,27 Z M30,4 L28,0 L31,0 L33,4 Z M30,32 L28,36 L31,36 L33,32 Z" },
  frog: { d: 56, p: "M50,12 C64,12 76,22 76,34 C76,44 64,52 50,52 C36,52 24,44 24,34 C24,22 36,12 50,12 Z M30,20 C33,20 35,17 35,14 C35,11 33,9 30,9 C27,9 25,11 25,14 C25,17 27,20 30,20 Z M70,20 C73,20 75,17 75,14 C75,11 73,9 70,9 C67,9 65,11 65,14 C65,17 67,20 70,20 Z M28,44 C20,50 14,55 16,56 C22,55 30,50 34,46 Z M72,44 C80,50 86,55 84,56 C78,55 70,50 66,46 Z" },
  fish: { d: 36, p: "M2,18 C4,12 10,8 19,6 C27,4 34,4 40,5 C43,2 49,1 53,5 C61,8 69,11 76,15 L93,4 L89,18 L93,32 L76,21 C69,25 61,28 53,31 C49,35 43,34 40,31 C34,32 27,32 19,30 C10,28 4,24 2,18 Z" },
};

function shape(body?: string) {
  return BODY[body ?? ""] ?? BODY.fish ?? { d: 50, p: "" };
}

function LifeFish({ e, pxPerMm, mmScale }: { e: SizeEntry; pxPerMm: number; mmScale: number }) {
  const b = shape(e.body);
  const lengthMm = Math.max(0, e.maxSizeCm || 0) * MM_PER_CM;
  const wPx = Math.max(0, lengthMm * pxPerMm * mmScale);
  const hPx = wPx * (b.d / 100);
  if (!(wPx > 0)) return null;
  return (
    <svg
      width={wPx}
      height={hPx}
      viewBox={`0 0 100 ${b.d}`}
      preserveAspectRatio="xMidYMid meet"
      className="drop-shadow-[var(--neu-raised-sm)] cc-fish-shape"
    >
      <g fill="currentColor" stroke="currentColor" strokeWidth={0.6} strokeLinecap="round" strokeLinejoin="round">
        <path d={b.p} />
      </g>
    </svg>
  );
}

function BankCard({ pxPerMm }: { pxPerMm: number }) {
  const w = mmToPx(CARD_W_MM, pxPerMm);
  const h = mmToPx(CARD_H_MM, pxPerMm);
  return (
    <div
      className="inline-flex items-center justify-center rounded-md border-2 border-dashed border-[var(--neu-shadow)] text-[10px] text-[var(--neu-text-muted)]"
      style={{ width: w, height: h }}
      title={`Bank card, ${CARD_W_MM} × ${CARD_H_MM} mm at true size`}
    >
      card
    </div>
  );
}

function ScaleBar({ cm, pxPerMm, unit }: { cm: number; pxPerMm: number; unit: LengthUnit }) {
  const px = cm * MM_PER_CM * pxPerMm;
  if (px < 40) return null;
  return (
    <div className="flex items-end gap-1 text-[10px] text-[var(--neu-text-muted)]">
      <div className="border-l border-r border-b border-[var(--neu-shadow)]" style={{ width: px, height: 6 }} />
      <span>{formatLength(cm, unit)}</span>
    </div>
  );
}

function RatioReadout({ a, b }: { a: SizeEntry; b: SizeEntry }) {
  const ma = Math.max(0.001, a.maxSizeCm || 0);
  const mb = Math.max(0.001, b.maxSizeCm || 0);
  const ratio = ma / mb;
  if (ratio <= 1.05) return null;
  const r = Math.round(ratio * 10) / 10;
  return ma > mb ? (
    <span className="text-sm font-medium text-[var(--neu-warn)]">{a.name} is {r}× larger than {b.name}</span>
  ) : (
    <span className="text-sm font-medium text-[var(--neu-warn)]">{b.name} is {r}× larger than {a.name}</span>
  );
}

function scaleBarCm(longestCm: number): number {
  const mm = longestCm * MM_PER_CM;
  if (mm < 25) return 5;
  if (mm < 100) return 10;
  return 20;
}

const SizeCompare: React.FC<SizeCompareProps> = ({ a, b, pxPerMm, onCalibrate }) => {
  const { length } = useUnits();
  const [width, setWidth] = useState(360);
  const [calibrating, setCalibrating] = useState(false);
  const [draft, setDraft] = useState(pxPerMm);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setDraft(pxPerMm), [pxPerMm]);

  useLayoutEffect(() => {
    const measure = () => setWidth(stageRef.current?.clientWidth || 360);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const avail = Math.max(80, width);
  const entries: SizeEntry[] = [a, b];
  const longestCm = Math.max(a.maxSizeCm || 0, b.maxSizeCm || 0);
  const longestMm = longestCm * MM_PER_CM;
  const mmScale = fitMmScale(longestMm, pxPerMm, avail, 8);
  const barCm = scaleBarCm(longestCm);
  const draftInch = Math.round(draft * CM_PER_IN);

  return (
    <div className="neu-raised p-5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-[var(--neu-text)]">Life size</span>
        {onCalibrate && (calibrating ? "Calibrating" : "Use a card you hold up to the screen to calibrate, then compare")}
      </div>

      <div ref={stageRef} className="w-full">
        {calibrating ? (
          <CalibrationPanel
            draft={draft}
            setDraft={setDraft}
            draftInch={draftInch}
            onSave={() => {
              onCalibrate?.(clampMmPerPx(draft));
              setCalibrating(false);
            }}
            onCancel={() => setCalibrating(false)}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {entries.map((e, i) => (
              <div key={i} className="flex items-end gap-3">
                <div className="text-[var(--neu-accent-ink)]">
                  <LifeFish e={e} pxPerMm={pxPerMm} mmScale={mmScale} />
                </div>
                <div className="pb-1 text-xs text-[var(--neu-text-muted)]">
                  <div className="font-medium text-[var(--neu-text)]">{e.name}</div>
                  <div>~{formatLength(e.maxSizeCm || 0, length)}{e.body ? ` · ${e.body}` : ""}</div>
                </div>
              </div>
            ))}
            <div className="mt-2 border-t pt-2">
              <RatioReadout a={a} b={b} />
              <div className="mt-1">
                <BankCard pxPerMm={pxPerMm} />
              </div>
              <div className="mt-1">
                <ScaleBar cm={barCm} pxPerMm={pxPerMm} unit={length} />
              </div>
            </div>
          </div>
        )}
      </div>

      {onCalibrate && !calibrating && (
        <button
          type="button"
          onClick={() => setCalibrating(true)}
          className="mt-3 text-xs text-[var(--neu-accent-ink)] hover:underline"
        >
          Calibrate to my screen
        </button>
      )}
    </div>
  );
};

const CalibrationPanel: React.FC<{
  draft: number;
  setDraft: React.Dispatch<React.SetStateAction<number>>;
  draftInch: number;
  onSave: () => void;
  onCancel: () => void;
}> = ({ draft, setDraft, draftInch, onSave, onCancel }) => {
  return (
    <div>
      <p className="text-xs text-[var(--neu-text-muted)]">
        Hold a standard bank card up to the screen and drag the slider until the card outline matches it.
      </p>
      <div className="mt-3 flex items-start gap-4">
        <BankCard pxPerMm={draft} />
        <div className="flex-1">
          <input
            type="range"
            min={PX_PER_MM_MIN}
            max={PX_PER_MM_MAX}
            step={0.01}
            value={draft}
            onChange={(e) => setDraft(parseFloat(e.target.value))}
            className="neu-range w-full"
            aria-label="Screen scale"
          />
          <div className="mt-1 text-xs text-[var(--neu-text-muted)]">
            {draft.toFixed(3)} px/mm · {draftInch} pixels per inch
          </div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onSave}
          className="neu-btn-primary text-sm"
        >
          Save & compare
        </button>
        <button type="button" onClick={onCancel} className="neu-btn text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
};

export default SizeCompare;
