import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AlertSummary } from "./AlertSummary";

const html = renderToStaticMarkup(
  <AlertSummary
    alerts={[
      { rag: "bad", text: "Ammonia high" },
      { rag: "bad", text: "Nitrite high" },
      { rag: "warn", text: "Filter due" },
    ]}
  />,
);
const buttons = html.match(/<button [^>]*>.*?<\/button>/g)!;

describe("AlertSummary", () => {
  it("renders a count per severity", () => {
    expect(buttons).toHaveLength(3);
    expect(buttons[0]).toContain("Act");
    expect(buttons[0]).toContain(">2<");
    expect(buttons[1]).toContain("Check");
    expect(buttons[1]).toContain(">1<");
    expect(buttons[2]).toContain("Info");
    expect(buttons[2]).toContain(">0<");
  });

  it("starts collapsed", () => {
    for (const b of buttons) expect(b).toContain('aria-expanded="false"');
    expect(html).not.toContain("Ammonia high");
  });

  it("disables a zero count", () => {
    expect(buttons[0]).not.toContain(" disabled=");
    expect(buttons[2]).toContain(" disabled=");
  });
});
