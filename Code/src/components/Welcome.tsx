import { useEffect, useState } from "react";
import { settingsRepo } from "../lib/repos/settings";
import { tanksRepo } from "../lib/repos/tanks";
import { useUnits } from "../hooks/useUnits";
import {
  useMoney,
  DATE_FORMATS,
  DATE_FORMAT_EXAMPLES,
  type Currency,
  loadDateFormat,
  saveDateFormat,
  type DateFormat,
} from "../lib/money";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Dialog, DialogContent } from "./ui/dialog";

export const WELCOME_KEY = "welcome_done";

const selectClass = "neu-inset";

export function welcomeGate(welcomeDone: string, tankCount: number): boolean {
  return welcomeDone !== "1" && tankCount === 0;
}

export async function markWelcomeDone(): Promise<void> {
  await settingsRepo.set(WELCOME_KEY, "1");
}

export async function openWelcomeOnce(): Promise<boolean> {
  const [done, list] = await Promise.all([settingsRepo.get(WELCOME_KEY, ""), tanksRepo.list()]);
  const show = welcomeGate(done, list.length);
  if (show) await markWelcomeDone();
  return show;
}

export function WelcomeView({ onDone }: { onDone: () => void }) {
  const {
    volume, setVolume, volumeOptions,
    length, setLength, lengthOptions,
    temp, setTemp, tempOptions,
    hardness, setHardness, hardnessOptions,
  } = useUnits();
  const { currency, currencies, setCurrency } = useMoney();

  const [dateFormat, setDateFormatState] = useState<DateFormat>("dmy-short");
  useEffect(() => {
    void loadDateFormat().then(setDateFormatState);
  }, []);
  const changeDateFormat = (value: DateFormat) => {
    setDateFormatState(value);
    void saveDateFormat(value);
  };

  return (
    <div>
      <h2 className="text-lg font-semibold text-[var(--neu-text)]">Welcome to AquaTrak</h2>
      <p className="text-sm text-[var(--neu-text-muted)]">
        Set your units first. You can change them later in Settings.
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <UnitSelect label="Volume" value={volume} options={volumeOptions} onChange={setVolume} />
        <UnitSelect label="Length" value={length} options={lengthOptions} onChange={setLength} />
        <UnitSelect label="Temperature" value={temp} options={tempOptions} onChange={setTemp} />
        <UnitSelect
          label="Hardness"
          value={hardness}
          options={hardnessOptions}
          onChange={setHardness}
          displayFor={(u) => (u === "dH" ? "°dH / °KH" : "mg/L (ppm)")}
        />
        <UnitSelect label="Currency" value={currency} options={currencies} onChange={(c) => void setCurrency(c as Currency)} />
        <UnitSelect
          label="Date format"
          value={dateFormat}
          options={DATE_FORMATS}
          onChange={(d) => changeDateFormat(d as DateFormat)}
          displayFor={(d) => DATE_FORMAT_EXAMPLES[d as DateFormat]}
        />
      </div>

      <div className="mt-4 flex justify-end">
        <Button onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}

function UnitSelect<T extends string>({
  label, value, options, onChange, displayFor,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  displayFor?: (value: T) => string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`welcome-${label}`}>{label}</Label>
      <select id={`welcome-${label}`} value={value} onChange={(e) => onChange(e.target.value as T)} className={selectClass}>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {displayFor ? displayFor(opt) : opt}
          </option>
        ))}
      </select>
    </div>
  );
}

export function WelcomeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-lg">
        {open ? <WelcomeView onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

export function Welcome() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void openWelcomeOnce()
      .then((show) => {
        if (!cancelled && show) setOpen(true);
      })
      .catch((error) => console.error("Error opening the welcome:", error));
    return () => {
      cancelled = true;
    };
  }, []);
  return <WelcomeDialog open={open} onOpenChange={setOpen} />;
}

export default Welcome;
