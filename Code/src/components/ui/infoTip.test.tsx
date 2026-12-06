// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { InfoTip } from "./infoTip";

describe("InfoTip (20-issues-01)", () => {
  afterEach(cleanup);

  it("is a focusable button named by its text, with no title tooltip and no help cursor", () => {
    const html = renderToStaticMarkup(<InfoTip text="Hello there" />);
    expect(html).toMatch(/^<button/);
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="What is this? Hello there"');
    expect(html).not.toContain("title=");
    expect(html).not.toContain("cursor-help");
    expect(html).toContain("<svg");
  });

  it("opens a popup with the text on focus and on hover", async () => {
    render(<InfoTip text="Hello there" />);
    const btn = screen.getByRole("button");
    expect(screen.queryByText("Hello there")).toBeNull();
    fireEvent.focus(btn);
    expect(await screen.findByText("Hello there")).toBeTruthy();
    fireEvent.blur(btn);
    fireEvent.mouseEnter(btn);
    expect(await screen.findByText("Hello there")).toBeTruthy();
  });
});
