import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  CURRENCIES,
  formatMoney,
  runningCost,
  pickCurrency,
  loadCurrency,
  saveCurrency,
  loadKwhPrice,
  saveKwhPrice,
  formatDate,
  setDateFormat,
  loadDateFormat,
  saveDateFormat,
  pickDateFormat,
} from "./money";
import { makeTestDb } from "./testdb";
import { setDbForTests, __resetDb } from "./db";

describe("runningCost", () => {
  it("computes monthly kWh and cost for 100W @ 24h, 0.30/kWh", () => {
    const r = runningCost(100, 24, 0.3);
    expect(r.kwhPerMonth).toBeCloseTo(73.056, 6);
    expect(r.costPerMonth).toBeCloseTo(21.9168, 6);
  });

  it("computes monthly kWh and cost for 50W @ 8h, 0.20/kWh", () => {
    const r = runningCost(50, 8, 0.2);
    expect(r.kwhPerMonth).toBeCloseTo(12.176, 6);
    expect(r.costPerMonth).toBeCloseTo(2.4352, 6);
  });

  it("zero electricity price yields zero cost but still reports kWh", () => {
    const r = runningCost(50, 8, 0);
    expect(r.costPerMonth).toBe(0);
    expect(r.kwhPerMonth).toBeCloseTo(12.176, 6);
  });

  it("zero watts yields zero kWh and cost", () => {
    const r = runningCost(0, 24, 0.3);
    expect(r.kwhPerMonth).toBe(0);
    expect(r.costPerMonth).toBe(0);
  });
});

describe("formatMoney", () => {
  it("formats a positive amount in GBP with a pound symbol", () => {
    const s = formatMoney(1234.56, "GBP");
    expect(s).toMatch(/£/);
    expect(s).toContain("1,234.56");
  });

  it("formats in EUR with an euro symbol", () => {
    expect(formatMoney(7.3, "EUR")).toMatch(/€/);
  });

  it("formats zero without throwing", () => {
    expect(() => formatMoney(0, "GBP")).not.toThrow();
    expect(formatMoney(0, "GBP")).toContain("0");
  });
});

describe("pickCurrency", () => {
  it("passes through a known code", () => {
    expect(pickCurrency("EUR")).toBe("EUR");
    expect(pickCurrency("USD")).toBe("USD");
  });

  it("falls back to GBP for an unknown code", () => {
    expect(pickCurrency("XYZ")).toBe("GBP");
    expect(pickCurrency("")).toBe("GBP");
  });
});

describe("money settings persistence", () => {
  beforeEach(() => setDbForTests(makeTestDb()));
  afterEach(() => __resetDb());

  it("defaults currency to GBP and price to 0 when unset", async () => {
    expect(await loadCurrency()).toBe("GBP");
    expect(await loadKwhPrice()).toBe(0);
  });

  it("round-trips a chosen currency", async () => {
    await saveCurrency("EUR");
    expect(await loadCurrency()).toBe("EUR");
    await saveCurrency("USD");
    expect(await loadCurrency()).toBe("USD");
  });

  it("round-trips a 4-dp electricity price", async () => {
    await saveKwhPrice(0.3013);
    expect(await loadKwhPrice()).toBeCloseTo(0.3013, 4);
  });

  it("coerces a non-numeric stored price back to 0", async () => {
    await saveKwhPrice(NaN);
    const n = await loadKwhPrice();
    expect(n).toBe(0);
  });
});

describe("CURRENCIES", () => {
  it("exposes GBP, EUR and USD", () => {
    expect(CURRENCIES).toContain("GBP");
    expect(CURRENCIES).toContain("EUR");
    expect(CURRENCIES).toContain("USD");
  });
});

describe("formatDate", () => {
  it("shows the calendar day with no time", () => {
    const out = formatDate("2026-05-01");
    expect(out).toContain("2026");
    expect(out).toMatch(/01/);
    expect(out).not.toContain(":");
  });
});

describe("formatDate by format", () => {
  afterEach(() => setDateFormat("dmy-short"));

  it("dmy-short keeps today's \"02 Nov 2026\" shape", () => {
    setDateFormat("dmy-short");
    const out = formatDate("2026-11-02");
    expect(out).toContain("2026");
    expect(out).toMatch(/^02/);
    expect(out).not.toContain("/");
  });

  it("dmy puts the day first: 02/11/2026", () => {
    setDateFormat("dmy");
    expect(formatDate("2026-11-02")).toBe("02/11/2026");
  });

  it("mdy puts the month first: 11/02/2026", () => {
    setDateFormat("mdy");
    expect(formatDate("2026-11-02")).toBe("11/02/2026");
  });

  it("iso renders 2026-11-02", () => {
    setDateFormat("iso");
    expect(formatDate("2026-11-02")).toBe("2026-11-02");
  });
});

describe("pickDateFormat", () => {
  it("passes through a known format", () => {
    expect(pickDateFormat("iso")).toBe("iso");
    expect(pickDateFormat("mdy")).toBe("mdy");
  });

  it("falls back to dmy-short for an unknown or blank value", () => {
    expect(pickDateFormat("xyz")).toBe("dmy-short");
    expect(pickDateFormat("")).toBe("dmy-short");
  });
});

describe("date-format persistence", () => {
  beforeEach(() => setDbForTests(makeTestDb()));
  afterEach(() => {
    __resetDb();
    setDateFormat("dmy-short");
  });

  it("defaults to dmy-short when nothing is stored", async () => {
    expect(await loadDateFormat()).toBe("dmy-short");
  });

  it("round-trips a chosen format and switches the module state", async () => {
    await saveDateFormat("mdy");
    expect(await loadDateFormat()).toBe("mdy");
    expect(formatDate("2026-11-02")).toBe("11/02/2026");
  });
});

describe("localIsoDate", () => {
  it("is the local calendar date, not the UTC one", async () => {
    const { localIsoDate } = await import("./money");
    expect(localIsoDate(new Date(2026, 6, 1, 0, 30))).toBe("2026-07-01");
    expect(localIsoDate(new Date(2026, 0, 9, 23, 59))).toBe("2026-01-09");
  });
});
