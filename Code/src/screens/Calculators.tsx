import { useState } from "react";
import {
  heaterWatts,
  flowSpeed,
  co2From,
  phFrom,
  khFrom,
  CONVERT,
  convert,
  convertTemp,
} from "../lib/calculators";
import {
  lengthFromDisplay,
  lengthToDisplay,
  hardnessLabel,
  PPM_PER_DH,
} from "../lib/units";
import { CO2_CAVEAT } from "../lib/co2";
import { useUnits } from "../hooks/useUnits";
import { useTanks } from "../hooks/useTanks";
import { FluidContainer, PageHeader } from "../components/ui/page";
import { parseStoredDims, boxCm } from "../lib/aquacalcTank";
import { Shape } from "../vendor/aquacalc-pro";

type Wall = "glass" | "acrylic";
type Stand = "wood" | "felt" | "rubber" | "open";

type ConvKind = "length" | "volume" | "mass" | "temp" | "hardness";

export type CalculatorSeed = Partial<{
  heaterWidth: string;
  heaterDepth: string;
  heaterWater: string;
  heaterWall: string;
  heaterDelta: string;
  heaterWallMat: Wall;
  heaterStand: Stand;
  pumpFlow: string;
  pumpSection: string;
  ph: string;
  kh: string;
  co2: string;
  convKind: ConvKind;
  convValue: string;
  convFrom: string;
  convTo: string;
}>;

const CONV_KINDS: { key: ConvKind; label: string; units: string[] }[] = [
  { key: "length", label: "Length", units: Object.keys(CONVERT.length) },
  { key: "volume", label: "Volume", units: Object.keys(CONVERT.volume) },
  { key: "mass", label: "Mass", units: Object.keys(CONVERT.mass) },
  { key: "temp", label: "Temperature", units: ["C", "F", "K"] },
  { key: "hardness", label: "Hardness", units: ["dH", "ppm"] },
];

const WALLS: { key: Wall; label: string }[] = [
  { key: "glass", label: "Glass" },
  { key: "acrylic", label: "Acrylic" },
];
const STANDS: { key: Stand; label: string }[] = [
  { key: "wood", label: "Wood" },
  { key: "felt", label: "Felt" },
  { key: "rubber", label: "Rubber" },
  { key: "open", label: "Open" },
];

const trim = (n: number, dp = 4): string =>
  Number.isFinite(n) ? Number(n.toFixed(dp)).toString() : "";

const round2 = (n: number): number => Math.round(n * 100) / 100;

const boxHasSize = (shape: string | null, json: string | null): boolean => {
  if (!json) return false;
  const box = boxCm((shape ?? "Rectangle") as Shape, parseStoredDims(json));
  return box.width_cm > 0 || box.depth_cm > 0 || box.height_cm > 0;
};

const Calculators = (seed: CalculatorSeed = {}) => {
  const { length, temp, hardness } = useUnits();
  const { data: tanks } = useTanks();

  const [heaterWidth, setHeaterWidth] = useState<string>(seed.heaterWidth ?? "");
  const [heaterDepth, setHeaterDepth] = useState<string>(seed.heaterDepth ?? "");
  const [heaterWater, setHeaterWater] = useState<string>(seed.heaterWater ?? "");
  const [heaterWall, setHeaterWall] = useState<string>(seed.heaterWall ?? "");
  const [heaterDelta, setHeaterDelta] = useState<string>(seed.heaterDelta ?? "");
  const [heaterWallMat, setHeaterWallMat] = useState<Wall>(
    seed.heaterWallMat ?? "glass",
  );
  const [heaterStand, setHeaterStand] = useState<Stand>(
    seed.heaterStand ?? "wood",
  );

  const [pumpFlow, setPumpFlow] = useState<string>(seed.pumpFlow ?? "");
  const [pumpSection, setPumpSection] = useState<string>(seed.pumpSection ?? "");

  const [ph, setPh] = useState<string>(seed.ph ?? "");
  const [kh, setKh] = useState<string>(seed.kh ?? "");
  const [co2, setCo2] = useState<string>(seed.co2 ?? "");

  const [convKind, setConvKind] = useState<ConvKind>(seed.convKind ?? "length");
  const [convFrom, setConvFrom] = useState<string>(
    seed.convFrom ?? CONV_KINDS[0]?.units[0] ?? "",
  );
  const [convTo, setConvTo] = useState<string>(
    seed.convTo ?? CONV_KINDS[0]?.units[1] ?? CONV_KINDS[0]?.units[0] ?? "",
  );
  const [convValue, setConvValue] = useState<string>(seed.convValue ?? "");

  const tanksWithDims = (tanks ?? []).filter((t) =>
    boxHasSize(t.shape, t.dims_json),
  );

  const onUseTank = (id: string) => {
    if (!id) return;
    const t = (tanks ?? []).find((x) => String(x.id) === id);
    if (!t || !t.dims_json) return;
    const box = boxCm((t.shape ?? "Rectangle") as Shape, parseStoredDims(t.dims_json));
    setHeaterWidth(String(lengthToDisplay(box.width_cm, length)));
    setHeaterDepth(String(lengthToDisplay(box.depth_cm, length)));
    setHeaterWater(String(lengthToDisplay(box.height_cm, length)));
  };

  const onKindChange = (key: ConvKind) => {
    setConvKind(key);
    const units = CONV_KINDS.find((c) => c.key === key)?.units ?? [];
    setConvFrom(units[0] ?? "cm");
    setConvTo(units[1] ?? units[0] ?? "cm");
  };

  const heaterResult = heaterWatts({
    widthCm: lengthFromDisplay(Number(heaterWidth), length),
    depthCm: lengthFromDisplay(Number(heaterDepth), length),
    waterCm: lengthFromDisplay(Number(heaterWater), length),
    wallCm: lengthFromDisplay(Number(heaterWall), length),
    deltaC:
      temp === "F"
        ? Number(heaterDelta) * (5 / 9)
        : Number(heaterDelta),
    wall: heaterWallMat,
    stand: heaterStand,
  });

  const sectionCm2 =
    length === "in"
      ? Number(pumpSection) * 6.4516
      : Number(pumpSection);
  const speed = flowSpeed(Number(pumpFlow), sectionCm2);

  const phFilled = ph.trim() !== "" && !Number.isNaN(Number(ph));
  const khFilled = kh.trim() !== "" && !Number.isNaN(Number(kh));
  const co2Filled = co2.trim() !== "" && !Number.isNaN(Number(co2));
  const phN = Number(ph);
  const co2N = Number(co2);
  const khDh = hardness === "ppm" ? Number(kh) * 0.056 : Number(kh);
  const co2Shown =
    !co2Filled && phFilled && khFilled ? co2From(phN, khDh) : null;
  const khShown =
    !khFilled && co2Filled && phFilled ? khFrom(phN, co2N) : null;
  const phShown =
    !phFilled && co2Filled && khFilled ? phFrom(khDh, co2N) : null;
  const khShownDisplay =
    khShown != null
      ? hardness === "ppm"
        ? round2(khShown / 0.056)
        : khShown
      : null;

  const convResult = (): number | null => {
    const v = Number(convValue);
    if (convValue.trim() === "" || Number.isNaN(v)) return null;
    if (convKind === "temp") {
      return convertTemp(v, convFrom as "C" | "F" | "K", convTo as "C" | "F" | "K");
    }
    if (convKind === "hardness") {
      const factor: Record<string, number> = {
        dH: 1,
        ppm: 1 / PPM_PER_DH,
      };
      const f = factor[convFrom] ?? 1;
      const to = factor[convTo] ?? 1;
      return (v * f) / to;
    }
    return convert(
      convKind as "length" | "volume" | "mass",
      v,
      convFrom,
      convTo,
    );
  };

  const converted = convResult();

  const lengthUnitLabel = length === "in" ? "in" : "cm";
  const sectionUnitLabel = length === "in" ? "in²" : "cm²";
  const convUnits = CONV_KINDS.find((c) => c.key === convKind)?.units ?? [];

  return (
    <FluidContainer>
      <PageHeader title="Calculators" />

      <div className="gap-3 *:mb-3 *:break-inside-avoid md:columns-2 xl:columns-3 2xl:columns-4">
        <div className="neu-raised rounded-3xl p-3 space-y-2">
          <h2 className="text-lg font-semibold text-[var(--neu-text)]">Heater</h2>

          <div>
            <label
              htmlFor="calc-heater-tank"
              className="block text-sm font-medium mb-1"
            >
              Use aquarium
            </label>
            <select
              id="calc-heater-tank"
              value=""
              onChange={(e) => onUseTank(e.target.value)}
              className="neu-inset w-full"
            >
              <option value="">— Choose an aquarium —</option>
              {tanksWithDims.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 items-end gap-2">
            <div>
              <label
                htmlFor="calc-heater-width"
                className="block text-sm font-medium mb-1"
              >
                Width ({lengthUnitLabel})
              </label>
              <input
                id="calc-heater-width"
                type="number"
                value={heaterWidth}
                onChange={(e) => setHeaterWidth(e.target.value)}
                className="neu-inset w-full"
              />
            </div>
            <div>
              <label
                htmlFor="calc-heater-depth"
                className="block text-sm font-medium mb-1"
              >
                Depth ({lengthUnitLabel})
              </label>
              <input
                id="calc-heater-depth"
                type="number"
                value={heaterDepth}
                onChange={(e) => setHeaterDepth(e.target.value)}
                className="neu-inset w-full"
              />
            </div>
            <div>
              <label
                htmlFor="calc-heater-water"
                className="block text-sm font-medium mb-1"
              >
                Water height ({lengthUnitLabel})
              </label>
              <input
                id="calc-heater-water"
                type="number"
                value={heaterWater}
                onChange={(e) => setHeaterWater(e.target.value)}
                className="neu-inset w-full"
              />
            </div>
            <div>
              <label
                htmlFor="calc-heater-wall"
                className="block text-sm font-medium mb-1"
              >
                Wall thickness ({lengthUnitLabel})
              </label>
              <input
                id="calc-heater-wall"
                type="number"
                value={heaterWall}
                onChange={(e) => setHeaterWall(e.target.value)}
                className="neu-inset w-full"
              />
            </div>
            <div className="col-span-2">
              <label
                htmlFor="calc-heater-delta"
                className="block text-sm font-medium mb-1"
              >
                Room-to-tank difference ({temp === "F" ? "°F" : "°C"})
              </label>
              <input
                id="calc-heater-delta"
                type="number"
                value={heaterDelta}
                onChange={(e) => setHeaterDelta(e.target.value)}
                className="neu-inset w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-sm font-medium mb-1">Glass</label>
            <div className="flex flex-wrap gap-3">
              {WALLS.map((w) => (
                <label key={w.key} className="flex items-center gap-1 text-sm">
                  <input
                    type="radio"
                    name="calc-heater-wall"
                    checked={heaterWallMat === w.key}
                    onChange={() => setHeaterWallMat(w.key)}
                  />
                  {w.label}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Stand</label>
            <div className="flex flex-wrap gap-3">
              {STANDS.map((s) => (
                <label key={s.key} className="flex items-center gap-1 text-sm">
                  <input
                    type="radio"
                    name="calc-heater-stand"
                    checked={heaterStand === s.key}
                    onChange={() => setHeaterStand(s.key)}
                  />
                  {s.label}
                </label>
              ))}
            </div>
          </div>
          </div>

          <div className="neu-pressed rounded-2xl p-3 space-y-1">
            {heaterResult ? (
              <>
                <p className="text-sm">
                  To keep temperature: {heaterResult.maintain} W
                </p>
                <p className="text-sm">
                  To reach it: {heaterResult.reach} W
                </p>
              </>
            ) : (
              <p className="text-sm text-[var(--neu-text-muted)]">
                Enter the tank size and difference for a wattage.
              </p>
            )}
          </div>
        </div>

        <div className="neu-raised rounded-3xl p-3 space-y-2">
          <h2 className="text-lg font-semibold text-[var(--neu-text)]">
            Pump flow
          </h2>

          <div className="grid grid-cols-2 items-end gap-2">
          <div>
            <label
              htmlFor="calc-pump-flow"
              className="block text-sm font-medium mb-1"
            >
              Flow (l/h)
            </label>
            <input
              id="calc-pump-flow"
              type="number"
              value={pumpFlow}
              onChange={(e) => setPumpFlow(e.target.value)}
              className="neu-inset w-full"
            />
          </div>

          <div>
            <label
              htmlFor="calc-pump-section"
              className="block text-sm font-medium mb-1"
            >
              Narrowest section ({sectionUnitLabel})
            </label>
            <input
              id="calc-pump-section"
              type="number"
              value={pumpSection}
              onChange={(e) => setPumpSection(e.target.value)}
              className="neu-inset w-full"
            />
          </div>
          </div>

          <div className="neu-pressed rounded-2xl p-3">
            {speed != null ? (
              <p className="text-sm">Water speed {speed} cm/s</p>
            ) : (
              <p className="text-sm text-[var(--neu-text-muted)]">
                Enter a flow and section for a speed.
              </p>
            )}
          </div>
        </div>

        <div className="neu-raised rounded-3xl p-3 space-y-2">
          <h2 className="text-lg font-semibold text-[var(--neu-text)]">
            pH · KH · CO2
          </h2>
          <p className="text-xs text-[var(--neu-text-muted)]">
            Fill any two and the third shows.
          </p>

          <div className="grid grid-cols-2 items-end gap-2">
          <div>
            <label
              htmlFor="calc-ph"
              className="block text-sm font-medium mb-1"
            >
              pH
            </label>
            <input
              id="calc-ph"
              type="number"
              value={phShown != null ? String(phShown) : ph}
              onChange={(e) => setPh(e.target.value)}
              className="neu-inset w-full"
            />
          </div>

          <div>
            <label
              htmlFor="calc-kh"
              className="block text-sm font-medium mb-1"
            >
              KH ({hardnessLabel(hardness, "kh")})
            </label>
            <input
              id="calc-kh"
              type="number"
              value={
                khShownDisplay != null ? String(khShownDisplay) : kh
              }
              onChange={(e) => setKh(e.target.value)}
              className="neu-inset w-full"
            />
          </div>

          <div>
            <label
              htmlFor="calc-co2"
              className="block text-sm font-medium mb-1"
            >
              CO2 (ppm)
            </label>
            <input
              id="calc-co2"
              type="number"
              value={co2Shown != null ? String(co2Shown) : co2}
              onChange={(e) => setCo2(e.target.value)}
              className="neu-inset w-full"
            />
          </div>
          </div>
          <p className="text-sm text-[var(--neu-text-muted)]">{CO2_CAVEAT}</p>
        </div>

        <div className="neu-raised rounded-3xl p-3 space-y-2">
          <h2 className="text-lg font-semibold text-[var(--neu-text)]">
            Converters
          </h2>

          <div className="grid grid-cols-2 items-end gap-2">
          <div>
            <label
              htmlFor="calc-conv-kind"
              className="block text-sm font-medium mb-1"
            >
              Kind
            </label>
            <select
              id="calc-conv-kind"
              value={convKind}
              onChange={(e) => onKindChange(e.target.value as ConvKind)}
              className="neu-inset w-full"
            >
              {CONV_KINDS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="calc-conv-value"
              className="block text-sm font-medium mb-1"
            >
              Value
            </label>
            <input
              id="calc-conv-value"
              type="number"
              value={convValue}
              onChange={(e) => setConvValue(e.target.value)}
              className="neu-inset w-full"
            />
          </div>

            <div>
              <label
                htmlFor="calc-conv-from"
                className="block text-sm font-medium mb-1"
              >
                From
              </label>
              <select
                id="calc-conv-from"
                value={convFrom}
                onChange={(e) => setConvFrom(e.target.value)}
                className="neu-inset w-full"
              >
                {convUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="calc-conv-to"
                className="block text-sm font-medium mb-1"
              >
                To
              </label>
              <select
                id="calc-conv-to"
                value={convTo}
                onChange={(e) => setConvTo(e.target.value)}
                className="neu-inset w-full"
              >
                {convUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="neu-pressed rounded-2xl p-3">
            {converted != null ? (
              <p className="text-sm">
                {trim(converted)} {convTo}
              </p>
            ) : (
              <p className="text-sm text-[var(--neu-text-muted)]">
                Enter a value to convert.
              </p>
            )}
          </div>
        </div>
      </div>
    </FluidContainer>
  );
};

export default Calculators;
