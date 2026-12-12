import { describe, it, expect, vi } from "vitest";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buttonVariants } from "./button";
import { Card, CardTitle } from "./card";
import { Input } from "./input";
import { LevelBadge } from "./levelBadge";
import { Switch, type SwitchProps } from "./switch";

const OVERRIDES = /(^|\s)(border-transparent|border|rounded-(lg|xl|md)|font-medium|bg-card)(\s|$)/;

describe("Button variants", () => {
  it.each(["default", "outline", "secondary", "ghost", "destructive"] as const)(
    "%s keeps the neu look (no overriding base classes)",
    (variant) => {
      const cls = buttonVariants({ variant });
      expect(cls).toMatch(variant === "default" ? /\bneu-btn-primary\b/ : /\bneu-btn\b/);
      expect(cls).not.toMatch(OVERRIDES);
    },
  );

  it("destructive uses the bad colour, link the accent ink", () => {
    expect(buttonVariants({ variant: "destructive" })).toContain("text-[var(--neu-bad)]");
    expect(buttonVariants({ variant: "link" })).toContain("text-[var(--neu-accent-ink)]");
  });

  it("default size is 40px tall", () => {
    expect(buttonVariants()).toMatch(/\bh-10\b/);
  });
});

describe("Card and Input", () => {
  it("Card is neu-raised with no ring, border or fixed radius", () => {
    const html = renderToStaticMarkup(<Card>x</Card>);
    const cls = html.match(/class="([^"]*)"/)![1];
    expect(cls).toContain("neu-raised");
    expect(cls).not.toMatch(/\bring-1\b/);
    expect(cls).not.toMatch(OVERRIDES);
  });

  it("Card padding and title follow the style hooks", () => {
    const card = renderToStaticMarkup(<Card>x</Card>);
    expect(card).toContain("[--card-spacing:var(--neu-card-pad)]");
    expect(card).toContain("data-[size=sm]:[--card-spacing:--spacing(3)]");
    const title = renderToStaticMarkup(<CardTitle>x</CardTitle>);
    expect(title).toContain("neu-heading");
    expect(title).not.toContain("font-heading");
  });

  it("Input is neu-inset and still shows disabled / invalid states", () => {
    const html = renderToStaticMarkup(<Input />);
    expect(html).toContain("neu-inset");
    expect(html).toContain("disabled:opacity-50");
    expect(html).toContain("aria-invalid:border-destructive");
  });
});

describe("LevelBadge", () => {
  it.each([["safe", "ok"], ["caution", "warn"], ["danger", "bad"]] as const)(
    "%s uses the %s token and carries a dot hidden by default",
    (level, token) => {
      const html = renderToStaticMarkup(<LevelBadge level={level} />);
      expect(html).toContain(`text-[var(--neu-${token})]`);
      expect(html).not.toMatch(/(bg|text)-(green|amber|red)-\d/);
      expect(html).toContain('<span data-level-dot="true" aria-hidden="true" class="hidden"></span>');
    },
  );
});

describe("Switch", () => {
  const button = (props: SwitchProps) =>
    (Switch as unknown as { render: (p: SwitchProps, r: null) => ReactElement<Record<string, any>> }).render(props, null);

  it("reflects checked in aria-checked and the pressed + accent look", () => {
    const on = renderToStaticMarkup(<Switch checked aria-label="x" />);
    expect(on).toContain('aria-checked="true"');
    expect(on).toContain("after:bg-[var(--neu-accent)]");
    const off = renderToStaticMarkup(<Switch checked={false} />);
    expect(off).toContain('aria-checked="false"');
    expect(off).toContain("shadow-[var(--neu-raised-sm)]");
  });

  it("works the way EditTank and FiltrationSetup call it (aria-checked + onClick)", () => {
    expect(renderToStaticMarkup(<Switch aria-checked={true} />)).toContain("after:translate-x-[1.5rem]");
    const onClick = vi.fn();
    button({ "aria-checked": true, onClick }).props.onClick({});
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("onCheckedChange gets the next state, and className is merged", () => {
    const onCheckedChange = vi.fn();
    const el = button({ checked: false, onCheckedChange, className: "ml-2" });
    el.props.onClick({});
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(el.props.className).toContain("ml-2");
  });
});
