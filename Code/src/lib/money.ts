import { useEffect, useState } from "react";
import { settingsRepo } from "./repos/settings";

export const CURRENCIES = [
  "GBP",
  "EUR",
  "USD",
  "CAD",
  "AUD",
  "NZD",
  "CHF",
  "SEK",
  "NOK",
  "DKK",
  "JPY",
] as const;

export type Currency = (typeof CURRENCIES)[number];

const CURRENCY_KEY = "money:currency";
const KWH_PRICE_KEY = "money:kwhPrice";
const DEFAULT_CURRENCY: Currency = "GBP";
const DEFAULT_KWH_PRICE = 0;

export function formatMoney(
  amount: number,
  currency: Currency = DEFAULT_CURRENCY,
): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(amount);
}

export function parseIsoDate(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) throw new Error(`parseIsoDate: cannot parse ${JSON.stringify(iso)}`);
  return new Date(Date.UTC(+(m[1] ?? 0), +(m[2] ?? 0) - 1, +(m[3] ?? 0)));
}

export function localIsoDate(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(date: Date, days: number): string {
  const d = new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export function diffDays(from: Date | string, to: Date | string): number {
  const f = typeof from === "string" ? parseIsoDate(from) : from;
  const t = typeof to === "string" ? parseIsoDate(to) : to;
  return Math.floor((t.getTime() - f.getTime()) / (24 * 60 * 60 * 1000));
}

export type DateFormat = "dmy-short" | "dmy" | "mdy" | "iso";

export const DATE_FORMATS: readonly DateFormat[] = ["dmy-short", "dmy", "mdy", "iso"];

export const DATE_FORMAT_EXAMPLES: Record<DateFormat, string> = {
  "dmy-short": "02 Nov 2026",
  dmy: "02/11/2026",
  mdy: "11/02/2026",
  iso: "2026-11-02",
};

const DATE_FORMAT_KEY = "date_format";
const DEFAULT_DATE_FORMAT: DateFormat = "dmy-short";

let dateFormat: DateFormat = DEFAULT_DATE_FORMAT;

export function pickDateFormat(value: string): DateFormat {
  return (DATE_FORMATS as readonly string[]).includes(value)
    ? (value as DateFormat)
    : DEFAULT_DATE_FORMAT;
}

export function setDateFormat(format: DateFormat): void {
  dateFormat = format;
}

export async function loadDateFormat(): Promise<DateFormat> {
  return pickDateFormat(await settingsRepo.get(DATE_FORMAT_KEY, DEFAULT_DATE_FORMAT));
}

export async function saveDateFormat(format: DateFormat): Promise<void> {
  await settingsRepo.set(DATE_FORMAT_KEY, format);
  setDateFormat(format);
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? parseIsoDate(date) : date;
  const p = (n: number) => String(n).padStart(2, "0");
  const y = d.getUTCFullYear();
  const m = p(d.getUTCMonth() + 1);
  const day = p(d.getUTCDate());
  switch (dateFormat) {
    case "dmy":
      return `${day}/${m}/${y}`;
    case "mdy":
      return `${m}/${day}/${y}`;
    case "iso":
      return `${y}-${m}-${day}`;
    case "dmy-short":
    default:
      return d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
  }
}

export const DAYS_PER_MONTH = 30.44;

export interface RunningCost {
  kwhPerMonth: number;
  costPerMonth: number;
}

export function runningCost(
  watts: number,
  hoursPerDay: number,
  kwhPrice: number,
): RunningCost {
  const kwhPerMonth = (watts * hoursPerDay * DAYS_PER_MONTH) / 1000;
  return { kwhPerMonth, costPerMonth: kwhPerMonth * kwhPrice };
}

export function pickCurrency(value: string): Currency {
  return (CURRENCIES as readonly string[]).includes(value)
    ? (value as Currency)
    : DEFAULT_CURRENCY;
}

export function loadCurrency(): Promise<Currency> {
  return settingsRepo.get(CURRENCY_KEY, DEFAULT_CURRENCY).then(pickCurrency);
}

export function loadKwhPrice(): Promise<number> {
  return settingsRepo
    .get(KWH_PRICE_KEY, String(DEFAULT_KWH_PRICE))
    .then((v) => Number(v) || 0);
}

export function saveCurrency(currency: Currency): Promise<void> {
  return settingsRepo.set(CURRENCY_KEY, currency);
}

export function saveKwhPrice(kwhPrice: number): Promise<void> {
  return settingsRepo.set(KWH_PRICE_KEY, String(kwhPrice));
}

export interface Money {
  currency: Currency;
  kwhPrice: number;
  currencies: readonly Currency[];
  setCurrency: (c: Currency) => Promise<void>;
  setKwhPrice: (p: number) => Promise<void>;
}

export function useMoney(): Money {
  const [currency, setCurrencyState] = useState<Currency>(DEFAULT_CURRENCY);
  const [kwhPrice, setKwhPriceState] = useState<number>(DEFAULT_KWH_PRICE);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [c, p] = await Promise.all([loadCurrency(), loadKwhPrice()]);
      if (cancelled) return;
      setCurrencyState(c);
      setKwhPriceState(p);
    })().catch(() => {
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setCurrency = async (c: Currency) => {
    setCurrencyState(c);
    await saveCurrency(c);
  };
  const setKwhPrice = async (p: number) => {
    setKwhPriceState(p);
    await saveKwhPrice(p);
  };

  return {
    currency,
    kwhPrice,
    currencies: CURRENCIES,
    setCurrency,
    setKwhPrice,
  };
}
