import { describe, it, expect } from "vitest";
import { weeklyStreak } from "./careStreak";

const NOW = new Date("2026-09-03T12:00:00Z");

describe("weeklyStreak", () => {
  it("is 0 with no events", () => {
    expect(weeklyStreak([], NOW)).toBe(0);
  });

  it("counts consecutive weeks ending this week", () => {
    expect(weeklyStreak(["2026-09-02", "2026-08-26", "2026-08-17"], NOW)).toBe(3);
  });

  it("counts from last week when this week has no event yet", () => {
    expect(weeklyStreak(["2026-08-26", "2026-08-17"], NOW)).toBe(2);
  });

  it("is 0 when neither this week nor last week has an event", () => {
    expect(weeklyStreak(["2026-08-17"], NOW)).toBe(0);
  });

  it("stops at a gap week", () => {
    expect(weeklyStreak(["2026-09-02", "2026-08-17"], NOW)).toBe(1);
  });

  it("treats Monday and Sunday as the same week and accepts timestamps", () => {
    expect(weeklyStreak(["2026-08-31T00:30:00.000Z", "2026-08-30T23:00:00.000Z"], NOW)).toBe(2);
  });

  it("counts several events in one week once and crosses the year boundary", () => {
    const now = new Date("2026-01-01T12:00:00Z"); // Thursday; week starts Mon 2025-12-29
    expect(weeklyStreak(["2025-12-29", "2025-12-30", "2025-12-24"], now)).toBe(2);
  });
});
