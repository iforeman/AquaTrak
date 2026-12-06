import { useEffect, useMemo, useState } from "react";

import { useUnits } from "../hooks/useUnits";
import { planWaterChange } from "../lib/waterChange";
import { formatVolume } from "../lib/units";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

interface WaterChangeCalcProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  litres: number;
  currentNitrate?: number | null;
}

const DEFAULT_TARGET = "15";
const DEFAULT_TAP = "5";

export const WaterChangeCalc: React.FC<WaterChangeCalcProps> = ({
  open,
  onOpenChange,
  litres,
  currentNitrate,
}) => {
  const { volume } = useUnits();

  const [current, setCurrent] = useState("");
  const [target, setTarget] = useState(DEFAULT_TARGET);
  const [tap, setTap] = useState(DEFAULT_TAP);

  useEffect(() => {
    if (open) {
      setCurrent(currentNitrate != null ? String(currentNitrate) : "");
      setTarget(DEFAULT_TARGET);
      setTap(DEFAULT_TAP);
    }
  }, [open, currentNitrate]);

  const plan = useMemo(() => {
    const c = parseFloat(current);
    const t = parseFloat(target);
    const a = parseFloat(tap);
    if (![c, t, a].every(Number.isFinite)) return null;
    return planWaterChange({ current: c, tap: a, target: t, litres });
  }, [current, target, tap, litres]);

  const inputsReady = [current, target, tap].every((v) => v.trim() !== "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Water change calculator</DialogTitle>
          <DialogDescription>
            How much to change to bring the nitrate down. Tap water is usually
            lower in nitrate than the tank.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label htmlFor="wc-current">Now (ppm)</Label>
            <Input
              id="wc-current"
              type="number"
              min="0"
              inputMode="decimal"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wc-target">Target (ppm)</Label>
            <Input
              id="wc-target"
              type="number"
              min="0"
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wc-tap">Tap (ppm)</Label>
            <Input
              id="wc-tap"
              type="number"
              min="0"
              inputMode="decimal"
              value={tap}
              onChange={(e) => setTap(e.target.value)}
            />
          </div>
        </div>

        {plan && plan.fraction === 0 ? (
          <p className="neu-pressed p-3 text-sm" aria-live="polite">
            No water change needed — the tank is already at or below the target.
          </p>
        ) : plan ? (
          <div className="space-y-2" aria-live="polite">
            <div className="flex items-baseline gap-2 neu-pressed p-3">
              <span className="text-2xl font-semibold">
                {Math.round(plan.fraction * 100)}%
              </span>
              <span className="text-sm text-muted-foreground">
                of the tank
              </span>
            </div>

            {litres > 0 && (
              <p className="text-sm">
                That is about <strong>{formatVolume(plan.litres, volume)}</strong> of water.
              </p>
            )}

            <p className="text-sm">
              Nitrate after: <strong>≈ {plan.postNitrate.toFixed(1)} ppm</strong>.
            </p>

            {plan.split && plan.splitFraction != null && (
              <p className="neu-pressed p-3 text-sm text-[var(--neu-warn)]">
                A single change is over 50% — split it into two{" "}
                <strong>{Math.round(plan.splitFraction * 100)}%</strong> changes instead.
              </p>
            )}
          </div>
        ) : inputsReady ? (
          <p className="neu-pressed p-3 text-sm">
            Your tap water already has that much nitrate, so water changes can’t
            bring the tank down to this target. Aim a little higher, or use
            nitrate-free (RO) water.
          </p>
        ) : (
          <p className="px-1 text-sm text-muted-foreground">
            Enter the nitrate now, the target, and your tap water.
          </p>
        )}

        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      </DialogContent>
    </Dialog>
  );
};
