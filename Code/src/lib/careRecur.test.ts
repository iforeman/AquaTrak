import { describe, it, expect } from "vitest";
import { nextDue } from "./careRecur";
import type { CareTask } from "./types";

type Rule = Pick<CareTask, "interval_days" | "repeat_kind" | "weekdays" | "month_day" | "year_date" | "end_date">;

const days: Rule = {
  interval_days: 7,
  repeat_kind: "days",
  weekdays: null,
  month_day: null,
  year_date: null,
  end_date: null,
};

describe("careRecur.nextDue", () => {
  it("days 7 from 2026-11-02 → 2026-11-09", () => {
    expect(nextDue(days, "2026-11-02")).toBe("2026-11-09");
  });

  it("a NULL repeat_kind behaves like the old every-interval_days rule", () => {
    expect(nextDue({ ...days, repeat_kind: null }, "2026-11-02")).toBe("2026-11-09");
  });

  it("days 7 ending 2026-11-04 → null (the result is after end_date)", () => {
    expect(nextDue({ ...days, end_date: "2026-11-04" }, "2026-11-02")).toBeNull();
  });

  it("weekly on '14' (Mon/Thu) from 2026-11-03 → 2026-11-05", () => {
    expect(nextDue({ ...days, repeat_kind: "weekly", weekdays: "14" }, "2026-11-03")).toBe("2026-11-05");
  });

  it("weekly with an interval under 7 never lands before the first matching day", () => {
    expect(nextDue({ ...days, repeat_kind: "weekly", weekdays: "14", interval_days: 1 }, "2026-11-03")).toBe("2026-11-05");
  });

  it("weekly '14' every 2 weeks (interval 14) skips one whole week after the first match", () => {
    expect(nextDue({ ...days, repeat_kind: "weekly", weekdays: "14", interval_days: 14 }, "2026-11-03")).toBe("2026-11-12");
  });

  it("monthly day 31 from 2026-02-10 → 2026-02-28 (a short month uses its last day)", () => {
    expect(nextDue({ ...days, repeat_kind: "monthly", interval_days: 0, month_day: 31 }, "2026-02-10")).toBe("2026-02-28");
  });

  it("yearly '02-29' from 2026-03-01 → 2027-02-28 (02-29 becomes 02-28, 2026 is not a leap year)", () => {
    expect(nextDue({ ...days, repeat_kind: "yearly", interval_days: 0, year_date: "02-29" }, "2026-03-01")).toBe("2027-02-28");
  });
});
