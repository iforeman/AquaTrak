import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StatusBarView } from "./StatusBar";

const now = new Date(2026, 9, 30, 11, 57);

const chip = (html: string): string | undefined =>
  html.match(/<span class="neu-chip[^"]*">[\s\S]*?<\/span>/)?.[0];

describe("StatusBarView (look)", () => {
  it("shows the tank name, the warn-tinted '2 due' chip and the clock", () => {
    const html = renderToStaticMarkup(
      <StatusBarView tankName="Nano 10" dueCount={2} now={now} />,
    );

    expect(html).toContain('role="status"');
    expect(html).toContain("Nano 10");
    expect(chip(html)).toContain("2 due");
    expect(chip(html)).toContain("text-[var(--neu-warn)]");
    expect(html).toContain(now.toLocaleDateString());
    const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    expect(html).toContain(`<span aria-hidden="true" class="tabular-nums">${time}</span>`);
  });

  it("shows 'No tank selected' and a muted chip when nothing is due", () => {
    const html = renderToStaticMarkup(
      <StatusBarView tankName={null} dueCount={0} now={now} />,
    );

    expect(html).toContain("No tank selected");
    expect(chip(html)).toContain("0 due");
    expect(chip(html)).toContain("text-[var(--neu-text-muted)]");
    expect(html).not.toContain("text-[var(--neu-warn)]");
  });
});
