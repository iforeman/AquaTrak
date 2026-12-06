import { afterEach, describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { settingsRepoMock } = vi.hoisted(() => ({
  settingsRepoMock: {
    get: vi.fn(async (_k: string, d: string): Promise<string> => d),
    set: vi.fn(async (_k: string, _v: string): Promise<void> => undefined),
  },
}));
vi.mock("../lib/repos/settings", () => ({ settingsRepo: settingsRepoMock }));
vi.mock("../lib/repos/tanks", () => ({ tanksRepo: { list: vi.fn(async (): Promise<unknown[]> => []) } }));

import { Welcome, WelcomeDialog, WelcomeView, welcomeGate, markWelcomeDone, WELCOME_KEY } from "./Welcome";

const render = (el: React.ReactElement) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToStaticMarkup(<QueryClientProvider client={client}>{el}</QueryClientProvider>);
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("units welcome (20-issues-01)", () => {
  it("the first-launch gate: not shown yet and no aquarium on file", () => {
    expect(welcomeGate("", 0)).toBe(true);
    expect(welcomeGate("1", 0)).toBe(false);
    expect(welcomeGate("", 1)).toBe(false);
  });

  it("greets with AquaTrak, the units line and a Done button, and no aquarium step", () => {
    const html = render(<WelcomeView onDone={() => {}} />);
    expect(html).toContain(">Welcome to AquaTrak<");
    expect(html).toContain("Set your units first. You can change them later in Settings.");
    for (const label of ["Volume", "Length", "Temperature", "Hardness", "Currency", "Date format"]) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).toContain(">Done<");
    expect(html).not.toMatch(/aquarium/i);
    expect(html).not.toContain(">Next<");
  });

  it("markWelcomeDone saves welcome_done as 1", async () => {
    await markWelcomeDone();
    expect(settingsRepoMock.set).toHaveBeenCalledWith(WELCOME_KEY, "1");
  });

  it("closed, the dialog and the first-launch host render nothing", () => {
    expect(render(<WelcomeDialog open={false} onOpenChange={() => {}} />)).toBe("");
    expect(render(<Welcome />)).toBe("");
  });
});
