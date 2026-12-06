import { useId, useMemo, useState } from "react";
import { AlertCircle, AlertTriangle, BookOpen, Calculator, Info, Layers, Settings, StickyNote, Waves, X } from "lucide-react";
import {
  Button, Dialog, DialogContent, DialogDescription, DialogTitle, Input, Popover, PopoverContent, PopoverTrigger,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Tooltip, TooltipContent, TooltipProvider,
  TooltipTrigger, cn,
} from "./ui";
import { INPUT_FIELDS, ShapeDiagram, TANK_SHAPE_OPTIONS } from "./shapes";
import {
  CONVERSIONS, buildSpecNotes, calculateAll, parseDims,
  type CalcResults, type DimKey, type Dimensions, type LenUnit, type Shape, type VolUnit,
} from "./engine";

type WaterType = "freshwater" | "saltwater";
type StockingLevel = "low" | "medium" | "high";
type RoomTemp = "normal" | "cold";

const DEFAULT_DIMS: Partial<Record<DimKey, string>> = {
  length: "100",
  width: "50",
  height: "50",
  side: "40",
  radius: "30",
  straight_depth: "0",
  f_pane: "40",
  s_side: "30",
  l_side: "50",
  length2: "60",
  width2: "100",
  e_width: "40",
  c_width: "55",
  substrate_depth: "5",
  hardware_displacement: "0",
  decor_displacement: "0",
  livestock_displacement: "0",
};

export interface AquaCalcInitialData {
  shape?: Shape;
  dims?: Partial<Record<DimKey, string>>;
  waterType?: WaterType;
  stockingLevel?: StockingLevel;
  roomTemp?: RoomTemp;
  notes?: string;
}

export interface AquaCalcApplyPayload {
  shape: Shape;
  dims: Dimensions;
  waterType: WaterType;
  stockingLevel: StockingLevel;
  roomTemp: RoomTemp;
  results: CalcResults;
  notes: string;
}

export interface AquaCalcProProps {
  lenUnit?: LenUnit;
  volUnit?: VolUnit;
  initialData?: AquaCalcInitialData;
  onApply?: (payload: AquaCalcApplyPayload) => void;
  onClose?: () => void;
  className?: string;
}

const HEADING = "text-sm font-extrabold text-[var(--neu-accent-ink)]";
const FIELD_LABEL = "text-sm font-semibold text-[var(--neu-text-muted)]";

const InfoTip = ({ label, children }: { label: string; children: string }) => (
  <Tooltip>
    <TooltipTrigger
      type="button"
      aria-label={`About ${label}`}
      className="rounded-full text-[var(--neu-text-muted)]"
    >
      <Info className="h-3.5 w-3.5" />
    </TooltipTrigger>
    <TooltipContent>{children}</TooltipContent>
  </Tooltip>
);

function NumberField({ id, label, letter, value, onChange, placeholder }: {
  id: string;
  label: string;
  letter?: string;
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={cn(FIELD_LABEL, "flex justify-between")}>
        <span>{label}</span>
        {letter && <span className="text-[var(--neu-accent-ink)] font-extrabold">{letter}</span>}
      </label>
      <Input id={id} type="number" min="0" value={value ?? ""} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
    </div>
  );
}

function SelectField<T extends string>({ id, label, tip, value, onChange, options }: {
  id: string;
  label: string;
  tip?: string;
  value: T;
  onChange: (value: T) => void;
  options: [T, string][];
}) {
  return (
    <div className="space-y-2">
      <div className="flex h-4 items-center gap-1.5">
        <label htmlFor={id} className={FIELD_LABEL}>{label}</label>
        {tip && <InfoTip label={label}>{tip}</InfoTip>}
      </div>
      <Select value={value} onValueChange={v => onChange(v as T)}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map(([v, text]) => <SelectItem key={v} value={v}>{text}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function VolumeStat({ label, tip, value, unit, large, muted }: {
  label: string;
  tip: string;
  value: string;
  unit: string;
  large?: boolean;
  muted?: boolean;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <p className="text-sm font-bold text-[var(--neu-accent-ink)]">{label}</p>
        <InfoTip label={label}>{tip}</InfoTip>
      </div>
      <p className={cn("font-extrabold tabular-nums leading-none", large ? "text-3xl" : "text-2xl", muted ? "text-[var(--neu-text-muted)]" : "text-[var(--neu-accent-ink)]")}>
        {value}
        <span className={cn("ml-1 font-semibold text-[var(--neu-text-muted)]", large ? "text-sm" : "text-xs")}>{unit}</span>
      </p>
    </div>
  );
}

function ResultItem({ label, value, subValue, tooltip }: { label: string; value: string; subValue?: string; tooltip?: string }) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1.5">
        <p className="text-sm font-semibold text-[var(--neu-text-muted)]">{label}</p>
        {tooltip && <InfoTip label={label}>{tooltip}</InfoTip>}
      </div>
      <p className="text-base font-extrabold tabular-nums text-[var(--neu-accent-ink)]">{value}</p>
      {subValue && <p className="text-sm font-semibold leading-tight text-[var(--neu-accent-ink)]">{subValue}</p>}
    </div>
  );
}

function ReferenceGuide() {
  return (
    <PopoverContent className="w-[350px] max-w-[calc(100vw-2rem)]" side="bottom" align="start">
      <div className="p-4">
        <h4 className={HEADING}>Engineering Reference Guide</h4>
      </div>
      <div className="h-[300px] overflow-y-auto px-4 pb-4">
        <div className="space-y-6 text-sm leading-relaxed text-[var(--neu-text)]">
          <section>
            <h5 className="text-sm font-bold text-[var(--neu-accent-ink)] mb-1.5 flex items-center gap-1.5">
              <Waves className="h-3 w-3" /> Flow Rate Notes
            </h5>
            <p>Recommended flow rate is derived from Turnover Multiplier × Tank Volume. We apply a 20% headroom factor (×1.20) to account for head height loss and typical manufacturer rating drops.</p>
            <p className="mt-1 text-[var(--neu-accent-ink)] font-bold">Example: 65L tank @ Medium (7x) = 65 × 7 × 1.20 = 546 LPH.</p>
          </section>

          <section>
            <h5 className="text-sm font-bold text-[var(--neu-accent-ink)] mb-1.5 flex items-center gap-1.5">
              <Layers className="h-3 w-3" /> Biological Media Notes
            </h5>
            <p>Required biological media is calculated via stocking ratios: Low 1:75, Med 1:50, High 1:25. The final weight estimation uses a 0.68 density factor for high-surface-area ceramic or glass media.</p>
          </section>

          <section>
            <h5 className="text-sm font-bold text-[var(--neu-accent-ink)] mb-1.5 flex items-center gap-1.5">
              <StickyNote className="h-3 w-3" /> Stocking Level Notes
            </h5>
            <ul className="space-y-1 list-disc list-inside">
              <li><span className="font-bold">Low:</span> 5x turnover (Lightly stocked with small fish).</li>
              <li><span className="font-bold">Medium:</span> 7x turnover (Average community tank).</li>
              <li><span className="font-bold">High:</span> 10x turnover (Heavy bioload, Cichlids, or Goldfish).</li>
            </ul>
          </section>

          <section>
            <h5 className="text-sm font-bold text-[var(--neu-accent-ink)] mb-1.5 flex items-center gap-1.5">
              <Settings className="h-3 w-3" /> Maintenance Notes
            </h5>
            <p>Stagger cleaning of pre-filters and biological media to preserve beneficial bacteria. Avoid washing media in untreated tap water. Weekly water changes of 20-30% recommended for optimal health.</p>
          </section>
        </div>
      </div>
    </PopoverContent>
  );
}

function Results({ results, volUnit }: { results: CalcResults; volUnit: VolUnit }) {
  const metric = volUnit === "L";
  const volume = (litres: number) => (metric ? litres : litres * CONVERSIONS.LITRE_TO_GALLON).toFixed(1);
  const weight = (kg: number, lbs: number, digits: number) => (metric ? `${kg.toFixed(digits)}kg` : `${lbs.toFixed(digits)}lbs`);

  return (
    <div className="space-y-6">
      <div className="ac-pressed space-y-4 p-4">
        <VolumeStat label="Gross Volume" unit={volUnit} muted value={volume(results.volumeL)}
          tip="Theoretical volume based on external dimensions." />
        <VolumeStat label="Useful Volume" unit={volUnit} value={volume(results.usefulL)}
          tip="Volume after 13% internal displacement (glass/seams) and substrate removal." />
        <VolumeStat label="Net Water Volume" unit={volUnit} large value={volume(results.netWaterL)}
          tip="Final water capacity after subtracting hardware, decor, and livestock." />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <ResultItem label="Empty Weight" value={weight(results.weightEmptyKg, results.weightEmptyLbs, 0)} />
        <ResultItem label="Full Weight" value={weight(results.weightFullKg, results.weightFullLbs, 0)} />
        <ResultItem label="Glass Thickness" value={`${results.glassThicknessMm}mm`} />
        <ResultItem label="Substrate" value={weight(results.substrateKg, results.substrateLbs, 1)} />
        <ResultItem
          label="Flow Rate"
          value={metric ? `${results.flowLph.toFixed(0)} LPH` : `${results.flowGph.toFixed(0)} GPH`}
          tooltip="Recommended flow rate calculated as (Volume × Turnover Multiplier) with a 20% headroom factor (×1.20) to account for head height loss and typical manufacturer rating drops."
        />
        <ResultItem
          label="Filter Media"
          value={weight(results.filterMediaKg, results.filterMediaLbs, 1)}
          tooltip="Estimated biological media weight based on water volume to stocking ratio (Low 1:75, Med 1:50, High 1:25) and a 0.68 density factor for high-surface-area ceramic or glass media."
        />
        <div className="col-span-2">
          <ResultItem label="Heater" value={`${results.heaterWatts}W`} subValue={results.heaterRecommendation} />
        </div>
      </div>

      {results.alerts.length > 0 && (
        <div className="space-y-3" role="status">
          {results.alerts.map(alert => (
            <div key={alert.message} className={cn("ac-alert", alert.type === "error" ? "ac-alert-error" : "ac-alert-warning")}>
              {alert.type === "error"
                ? <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
              <p>{metric ? alert.message : alert.messageImperial}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AquaCalcPro({ lenUnit = "cm", volUnit = "L", initialData, onApply, onClose, className }: AquaCalcProProps) {
  const uid = useId();
  const [shape, setShape] = useState<Shape>(initialData?.shape ?? "Rectangle");
  const [waterType, setWaterType] = useState<WaterType>(initialData?.waterType ?? "freshwater");
  const [stockingLevel, setStockingLevel] = useState<StockingLevel>(initialData?.stockingLevel ?? "medium");
  const [roomTemp, setRoomTemp] = useState<RoomTemp>(initialData?.roomTemp ?? "normal");
  const [dims, setDims] = useState({ ...DEFAULT_DIMS, ...initialData?.dims });

  const numericDims = useMemo(() => parseDims(dims, volUnit), [dims, volUnit]);
  const results = useMemo(
    () => calculateAll(shape, numericDims, lenUnit === "cm" ? "cm" : "in", waterType, stockingLevel, roomTemp),
    [shape, numericDims, lenUnit, waterType, stockingLevel, roomTemp],
  );

  const updateDim = (key: DimKey) => (value: string) => setDims(prev => ({ ...prev, [key]: value }));

  const apply = () => {
    if (results && onApply) {
      onApply({
        shape, dims: numericDims, waterType, stockingLevel, roomTemp, results,
        notes: buildSpecNotes(results, initialData?.notes),
      });
    }
    onClose?.();
  };

  return (
    <TooltipProvider delayDuration={100}>
      <section aria-label="AquaCalc Pro" className={cn("ac-root flex h-full min-h-0 flex-col", className)}>
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 px-6 pt-6">
          <div className="flex min-w-[15rem] flex-1 items-center gap-3">
            <div className="ac-raised-sm p-2.5 text-[var(--neu-accent-ink)]">
              <Calculator className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <Popover>
                <h2 className="leading-none">
                  <PopoverTrigger className="group flex items-center gap-2 whitespace-nowrap rounded-lg text-xl font-extrabold text-[var(--neu-accent-ink)]">
                    AquaCalc Pro
                    <BookOpen className="h-4 w-4 opacity-50 group-hover:opacity-100" aria-hidden />
                  </PopoverTrigger>
                </h2>
                <ReferenceGuide />
              </Popover>
              <p className="mt-1 truncate text-sm text-[var(--neu-text-muted)]">Tank dimensions, displacement and equipment estimates</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {onClose && (
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="ac-btn ac-icon-btn"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        <div className="grid min-h-0 flex-1 auto-rows-max gap-6 overflow-y-auto p-6 lg:auto-rows-[minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)_18rem] lg:overflow-hidden xl:grid-cols-[16rem_minmax(0,1fr)_20rem]">
          <nav aria-label="Tank shape" className="ac-raised flex flex-col lg:min-h-0 lg:overflow-hidden">
            <p className={cn(HEADING, "p-4 pb-2")}>Tank Shape</p>
            <div className="grid grid-cols-2 gap-2 p-4 pt-2 sm:grid-cols-3 lg:min-h-0 lg:grid-cols-1 lg:overflow-y-auto">
              {TANK_SHAPE_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={shape === opt.value}
                  onClick={() => setShape(opt.value)}
                  className="ac-btn ac-shape"
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </nav>

          <div className="min-w-0 space-y-6 p-1 lg:min-h-0 lg:overflow-y-auto">
            <div className="ac-pressed text-[var(--neu-text)]">
              <ShapeDiagram shape={shape} />
            </div>

            <div className="mx-auto max-w-2xl space-y-8 pb-1">
              <div className="space-y-4">
                <h3 className={HEADING}>Dimensions</h3>
                <div className="grid grid-cols-2 gap-4">
                  {INPUT_FIELDS[shape].map(field => (
                    <NumberField
                      key={field.id}
                      id={`${uid}-${field.id}`}
                      label={field.label}
                      letter={field.letter}
                      value={dims[field.id]}
                      onChange={updateDim(field.id)}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <h3 className={HEADING}>System Parameters</h3>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                  <SelectField id={`${uid}-water`} label="Water Type" value={waterType} onChange={setWaterType}
                    options={[["freshwater", "Freshwater (1.000)"], ["saltwater", "Saltwater (1.025)"]]} />
                  <SelectField id={`${uid}-stocking`} label="Stocking" value={stockingLevel} onChange={setStockingLevel}
                    tip="Low: 5x turnover (Lightly stocked with small fish). Medium: 7x turnover (Average community tank). High: 10x turnover (Heavy bioload, Cichlids, or Goldfish)."
                    options={[["low", "Low (5x Flow)"], ["medium", "Medium (7x Flow)"], ["high", "High (10x Flow)"]]} />
                  <SelectField id={`${uid}-room`} label="Room Temp" value={roomTemp} onChange={setRoomTemp}
                    options={[["normal", "Normal (20°C+)"], ["cold", "Cold (<20°C)"]]} />
                </div>
              </div>

              <div className="space-y-4">
                <h3 className={HEADING}>System Displacements ({volUnit})</h3>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                  {(["hardware", "decor", "livestock"] as const).map(kind => (
                    <NumberField
                      key={kind}
                      id={`${uid}-${kind}`}
                      label={kind.charAt(0).toUpperCase() + kind.slice(1)}
                      value={dims[`${kind}_displacement`]}
                      onChange={updateDim(`${kind}_displacement`)}
                      placeholder="0.0"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <aside aria-label="Results" className="ac-raised p-4 lg:min-h-0 lg:overflow-y-auto">
            {results ? <Results results={results} volUnit={volUnit} /> : (
              <div className="ac-pressed flex h-full flex-col items-center justify-center p-6 text-center">
                <Calculator className="mb-4 h-12 w-12 text-[var(--neu-accent-ink)] opacity-30" />
                <p className="text-sm font-semibold leading-relaxed text-[var(--neu-text-muted)]">
                  Enter valid dims<br />to calculate
                </p>
              </div>
            )}
          </aside>
        </div>

        {(onClose || onApply) && (
          <footer className="flex shrink-0 justify-end gap-4 px-6 pb-6">
            {onClose && <Button variant="neutral" onClick={onClose}>{onApply ? "Cancel" : "Close"}</Button>}
            <Button onClick={apply} disabled={!!onApply && !results}>{onApply ? "Apply Config" : "Done"}</Button>
          </footer>
        )}
      </section>
    </TooltipProvider>
  );
}

export function AquaCalcProDialog({ open, onClose, ...props }: AquaCalcProProps & { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={next => !next && onClose()}>
      <DialogContent className="h-[calc(100dvh-2rem)] max-h-[1000px] w-[calc(100vw-2rem)] max-w-[1600px]">
        <DialogTitle className="sr-only">AquaCalc Pro</DialogTitle>
        <DialogDescription className="sr-only">Tank dimensions, displacement and equipment estimates</DialogDescription>
        <AquaCalcPro {...props} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}
