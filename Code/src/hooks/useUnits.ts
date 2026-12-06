import { useEffect, useState } from "react";
import { settingsRepo } from "../lib/repos/settings";
import {
  VolumeUnit,
  LengthUnit,
  TempUnit,
  HardnessUnit,
} from "../lib/units";

export interface Units {
  volume: VolumeUnit;
  length: LengthUnit;
  temp: TempUnit;
  hardness: HardnessUnit;
}

const DEFAULT_UNITS: Units = { volume: "L", length: "cm", temp: "C", hardness: "dH" };

const VOLUME_KEY = "units.volume";
const LENGTH_KEY = "units.length";
const TEMP_KEY = "units.temp";
const HARDNESS_KEY = "units.hardness";

const VOLUME_UNITS: readonly VolumeUnit[] = ["L", "usgal", "ukgal"];
const LENGTH_UNITS: readonly LengthUnit[] = ["cm", "in"];
const TEMP_UNITS: readonly TempUnit[] = ["C", "F"];
const HARDNESS_UNITS: readonly HardnessUnit[] = ["dH", "ppm"];

const UNITS_CHANGED = "units-changed";
const saveUnit = async (key: string, unit: string) => {
  await settingsRepo.set(key, unit);
  window.dispatchEvent(new Event(UNITS_CHANGED));
};

function pick<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function useUnits() {
  const [units, setUnits] = useState<Units>(DEFAULT_UNITS);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [volume, length, temp, hardness] = await Promise.all([
        settingsRepo.get(VOLUME_KEY, DEFAULT_UNITS.volume),
        settingsRepo.get(LENGTH_KEY, DEFAULT_UNITS.length),
        settingsRepo.get(TEMP_KEY, DEFAULT_UNITS.temp),
        settingsRepo.get(HARDNESS_KEY, DEFAULT_UNITS.hardness),
      ]);
      if (cancelled) return;
      setUnits({
        volume: pick(volume, VOLUME_UNITS, DEFAULT_UNITS.volume),
        length: pick(length, LENGTH_UNITS, DEFAULT_UNITS.length),
        temp: pick(temp, TEMP_UNITS, DEFAULT_UNITS.temp),
        hardness: pick(hardness, HARDNESS_UNITS, DEFAULT_UNITS.hardness),
      });
    };
    const safeLoad = () => load().catch(() => {});
    safeLoad();
    window.addEventListener(UNITS_CHANGED, safeLoad);
    return () => {
      cancelled = true;
      window.removeEventListener(UNITS_CHANGED, safeLoad);
    };
  }, []);

  const setVolume = async (unit: VolumeUnit) => {
    setUnits((u) => ({ ...u, volume: unit }));
    await saveUnit(VOLUME_KEY, unit);
  };
  const setLength = async (unit: LengthUnit) => {
    setUnits((u) => ({ ...u, length: unit }));
    await saveUnit(LENGTH_KEY, unit);
  };
  const setTemp = async (unit: TempUnit) => {
    setUnits((u) => ({ ...u, temp: unit }));
    await saveUnit(TEMP_KEY, unit);
  };
  const setHardness = async (unit: HardnessUnit) => {
    setUnits((u) => ({ ...u, hardness: unit }));
    await saveUnit(HARDNESS_KEY, unit);
  };

  return {
    ...units,
    volumeOptions: VOLUME_UNITS,
    lengthOptions: LENGTH_UNITS,
    tempOptions: TEMP_UNITS,
    hardnessOptions: HARDNESS_UNITS,
    setVolume,
    setLength,
    setTemp,
    setHardness,
  };
}
