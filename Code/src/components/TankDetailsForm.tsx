import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { SectionTitle } from "./ui/sectionTitle";
import { FormGrid } from "./ui/page";
import { useUnits } from "../hooks/useUnits";
import { formatVolume } from "../lib/units";
import { dimsFromCm, parseStoredDims, tankFields } from "../lib/aquacalcTank";
import {
  AquaCalcProDialog,
  type AquaCalcApplyPayload,
  type LenUnit,
  type Shape,
} from "../vendor/aquacalc-pro";
import { suppliersRepo } from "../lib/repos/suppliers";
import { Tank, type Supplier } from "../lib/types";

export type TankDetails = Pick<
  Tank,
  | "tank_type"
  | "shape"
  | "status"
  | "setup_date"
  | "supplier_id"
  | "price"
  | "floor_type"
  | "substrate_height_cm"
  | "dims_json"
  | "vol_total_litres"
  | "vol_real_litres"
  | "vol_useful_litres"
  | "target_ph"
  | "target_gh"
  | "target_kh"
  | "target_temp"
  | "description"
  | "notes"
>;

export const TANK_TYPES = ["Freshwater", "Brackish", "Planted", "Saltwater"] as const;
export const TANK_STATUSES = ["Active", "Cycling", "Maintenance", "Inactive"] as const;
export const SUBSTRATES = ["Gravel", "Sand", "Aquasoil", "Bare bottom", "Other"] as const;

const LABEL = "text-sm text-[var(--neu-text-muted)]";
const FIELD = "min-w-0 space-y-1";

export default function TankDetailsForm({
  value,
  onChange,
  onMeasured,
  className,
}: {
  className?: string;
  value: TankDetails;
  onChange: (v: TankDetails) => void;
  onMeasured?: (p: AquaCalcApplyPayload, lenUnit: LenUnit) => void;
}) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  useEffect(() => {
    let active = true;
    suppliersRepo
      .list()
      .then((list) => {
        if (active) setSuppliers(list);
      })
      .catch(() => {
      });
    return () => {
      active = false;
    };
  }, []);

  const [aquaCalcOpen, setAquaCalcOpen] = useState(false);
  const close = () => setAquaCalcOpen(false);

  const { volume, length } = useUnits();
  const lenUnit = length === "in" ? "inch" : "cm";
  const volUnit = volume === "usgal" ? "US Gal" : "L";

  const setField = <K extends keyof TankDetails>(key: K, v: TankDetails[K]) =>
    onChange({ ...value, [key]: v });

  const toNum = (raw: string): number | null =>
    raw.trim() === "" ? null : Number(raw);

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Details</CardTitle>
        <CardDescription>
          Type, shape, substrate, target water and notes for this tank.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FormGrid className={className}>
          <SectionTitle>Basics</SectionTitle>
          <div className={FIELD}>
            <Label htmlFor="detail-type" className={LABEL}>
              Type
            </Label>
            <select
              id="detail-type"
              className="neu-inset w-full"
              value={value.tank_type ?? ""}
              onChange={(e) =>
                setField("tank_type", e.target.value === "" ? null : e.target.value)
              }
            >
              <option value="">— none —</option>
              {TANK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex flex-wrap items-center gap-3 self-end">
            <span className="text-[var(--neu-text)]">
              {value.shape ?? "Not measured"}
              {value.vol_total_litres != null && (
                <>
                  {" · "}
                  {formatVolume(value.vol_total_litres, volume)}
                </>
              )}
            </span>
            <button
              type="button"
              className="neu-btn text-sm"
              onClick={() => setAquaCalcOpen(true)}
            >
              Measure with AquaCalc Pro
            </button>
            <AquaCalcProDialog
              open={aquaCalcOpen}
              lenUnit={lenUnit}
              volUnit={volUnit}
              initialData={{
                shape: (value.shape ?? undefined) as Shape | undefined,
                dims: dimsFromCm(parseStoredDims(value.dims_json), lenUnit),
                notes: value.notes ?? "",
              }}
              onApply={(p) => {
                onChange({ ...value, ...tankFields(p, lenUnit) });
                onMeasured?.(p, lenUnit);
                close();
              }}
              onClose={close}
            />
          </div>

          <div className={FIELD}>
            <Label htmlFor="detail-status" className={LABEL}>
              Status
            </Label>
            <select
              id="detail-status"
              className="neu-inset w-full"
              value={value.status ?? ""}
              onChange={(e) =>
                setField("status", e.target.value === "" ? null : e.target.value)
              }
            >
              <option value="">— none —</option>
              {TANK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className={FIELD}>
            <Label htmlFor="detail-setup" className={LABEL}>
              Installation date
            </Label>
            <Input
              id="detail-setup"
              type="date"
              value={value.setup_date ?? ""}
              onChange={(e) => setField("setup_date", e.target.value || null)}
            />
          </div>

          <div className={FIELD}>
            <Label htmlFor="detail-price" className={LABEL}>
              Price
            </Label>
            <Input
              id="detail-price"
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              value={value.price == null ? "" : String(value.price)}
              onChange={(e) => setField("price", toNum(e.target.value))}
            />
          </div>

          <div className={FIELD}>
            <Label htmlFor="detail-store" className={LABEL}>
              Store
            </Label>
            <select
              id="detail-store"
              className="neu-inset w-full"
              value={value.supplier_id != null ? String(value.supplier_id) : ""}
              onChange={(e) =>
                setField(
                  "supplier_id",
                  e.target.value === "" ? null : Number(e.target.value),
                )
              }
            >
              <option value="">— none —</option>
              {suppliers.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <SectionTitle>Substrate</SectionTitle>
          <div className={FIELD}>
            <Label htmlFor="detail-substrate" className={LABEL}>
              Substrate
            </Label>
            <select
              id="detail-substrate"
              className="neu-inset w-full"
              value={value.floor_type ?? ""}
              onChange={(e) =>
                setField("floor_type", e.target.value === "" ? null : e.target.value)
              }
            >
              <option value="">— none —</option>
              {SUBSTRATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className={FIELD}>
            <Label htmlFor="detail-substrate-height" className={LABEL}>
              Substrate height (cm)
            </Label>
            <Input
              id="detail-substrate-height"
              type="number"
              min={0}
              inputMode="decimal"
              value={
                value.substrate_height_cm == null
                  ? ""
                  : String(value.substrate_height_cm)
              }
              onChange={(e) => setField("substrate_height_cm", toNum(e.target.value))}
            />
          </div>

          <SectionTitle>Target water</SectionTitle>
          <div className={FIELD}>
            <Label htmlFor="detail-ph" className={LABEL}>
              Target pH
            </Label>
            <Input
              id="detail-ph"
              type="number"
              step="0.1"
              inputMode="decimal"
              value={value.target_ph == null ? "" : String(value.target_ph)}
              onChange={(e) => setField("target_ph", toNum(e.target.value))}
            />
          </div>

          <div className={FIELD}>
            <Label htmlFor="detail-gh" className={LABEL}>
              GH
            </Label>
            <Input
              id="detail-gh"
              type="number"
              inputMode="decimal"
              value={value.target_gh == null ? "" : String(value.target_gh)}
              onChange={(e) => setField("target_gh", toNum(e.target.value))}
            />
          </div>

          <div className={FIELD}>
            <Label htmlFor="detail-kh" className={LABEL}>
              KH
            </Label>
            <Input
              id="detail-kh"
              type="number"
              inputMode="decimal"
              value={value.target_kh == null ? "" : String(value.target_kh)}
              onChange={(e) => setField("target_kh", toNum(e.target.value))}
            />
          </div>

          <div className={FIELD}>
            <Label htmlFor="detail-temp" className={LABEL}>
              Temperature
            </Label>
            <Input
              id="detail-temp"
              type="number"
              step="0.1"
              inputMode="decimal"
              value={value.target_temp == null ? "" : String(value.target_temp)}
              onChange={(e) => setField("target_temp", toNum(e.target.value))}
            />
          </div>

          <SectionTitle>Notes</SectionTitle>
          <div className={`${FIELD} md:col-span-2`}>
            <Label htmlFor="detail-description" className={LABEL}>
              Description
            </Label>
            <textarea
              id="detail-description"
              className="neu-inset w-full"
              rows={2}
              value={value.description ?? ""}
              onChange={(e) => setField("description", e.target.value)}
            />
          </div>

          <div className={`${FIELD} md:col-span-2`}>
            <Label htmlFor="detail-notes" className={LABEL}>
              Notes
            </Label>
            <textarea
              id="detail-notes"
              className="neu-inset w-full"
              rows={2}
              value={value.notes ?? ""}
              onChange={(e) => setField("notes", e.target.value)}
            />
          </div>
        </FormGrid>
      </CardContent>
    </Card>
  );
}
