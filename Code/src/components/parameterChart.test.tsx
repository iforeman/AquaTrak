import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ParameterChart, { sortOldestFirst } from "./ParameterChart";

describe("sortOldestFirst", () => {
  it("reverses a newest-first series to oldest-first", () => {
    const rows = [
      { date_iso: "2026-03-01", ph: 7.4 },
      { date_iso: "2025-01-01", ph: 8.0 },
      { date_iso: "2026-01-01", ph: 6.8 },
    ];
    expect(sortOldestFirst(rows).map((r) => r.date_iso)).toEqual([
      "2025-01-01",
      "2026-01-01",
      "2026-03-01",
    ]);
  });

  it("does not mutate the input array", () => {
    const rows = [
      { date_iso: "2026-03-01", ph: 7.4 },
      { date_iso: "2025-01-01", ph: 8.0 },
    ];
    const copy = rows.slice();
    sortOldestFirst(rows);
    expect(rows).toEqual(copy);
  });
});

describe("ParameterChart (T59 look)", () => {
  const html = renderToStaticMarkup(<ParameterChart data={[]} parameter="ph" />);

  it("renders in a 28px pressed well", () => {
    expect(html).toContain("neu-pressed rounded-[28px]");
  });

  it("presses only the selected range segment", () => {
    const pressed = html.match(/aria-pressed="true"[^>]*>[^<]*/g) ?? [];
    expect(pressed).toHaveLength(1);
    expect(pressed[0]).toMatch(/>all$/);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
  });
});
