import { describe, it, expect, afterEach } from "vitest";
import { readNotifySetting } from "./Settings";

const g = globalThis as { localStorage?: unknown };
afterEach(() => delete g.localStorage);
const store = (v: string | null) => (g.localStorage = { getItem: () => v });

describe("readNotifySetting", () => {
  it("reads the saved switch", () => {
    store(JSON.stringify({ notifyOnDueTasks: true }));
    expect(readNotifySetting()).toBe(true);
    store(JSON.stringify({ notifyOnDueTasks: false }));
    expect(readNotifySetting()).toBe(false);
  });
  it("is off when nothing is saved, the JSON is broken, or storage is missing", () => {
    store(null);
    expect(readNotifySetting()).toBe(false);
    store("{not json");
    expect(readNotifySetting()).toBe(false);
    delete g.localStorage;
    expect(readNotifySetting()).toBe(false);
  });
});

describe("Settings look (T62)", () => {
  it("renders the notify switch as a neu-toggle and the cards raised", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { default: Settings } = await import("./Settings");
    const html = renderToStaticMarkup(<Settings />);
    expect(html).toMatch(/<input type="checkbox" id="notify-on-due-tasks"[^>]*class="neu-toggle"/);
    expect(html).not.toContain("bg-card");
    expect(html).toContain('<section aria-label="Notifications"><h2 class="text-lg font-semibold mb-3">Notifications');
    expect(html).toContain("neu-raised");
  });
});

describe("Settings look (mod-13)", () => {
  it("renders the Logbook presets and Report sections", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { default: Settings } = await import("./Settings");
    const html = renderToStaticMarkup(<Settings />);

    expect(html).toContain('<section aria-label="Logbook presets"><h3 class="text-lg font-semibold mb-3">Logbook presets');
    expect(html).toContain("New logbook preset");
    expect(html).toContain("Add preset");
    expect(html).toContain(">Reset<");

    expect(html).toContain('<section aria-label="Report"><h2 class="text-lg font-semibold mb-3">Report');
    expect(html).toContain('id="report-footer"');
    expect(html).toContain('type="file"');
    expect(html).toContain('id="report-include-costs"');
    expect(html).toContain('id="report-include-fert"');
    expect(html).toContain("Include costs");
    expect(html).toContain("Include fertiliser plans");

    expect(html).toContain('id="startup-due-prompt"');
    expect(html).toContain("Show tasks due today when the app opens");

    expect(html).not.toContain("bg-card");
  });
});
