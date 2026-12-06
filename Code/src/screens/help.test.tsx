import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Routes, Route } from "react-router-dom";

vi.mock("../lib/repos/settings", () => ({ settingsRepo: { get: vi.fn(async (_k: string, f: string) => f), set: vi.fn(async () => {}) } }));
vi.mock("../lib/repos/tanks", () => ({ tanksRepo: { list: vi.fn(async () => []) } }));

import Tutorial from "./Tutorial";
import HelpMap, { AREAS, JOURNEY } from "./HelpMap";
import { CHAPTERS, resolveLink, neighbours, parseDone, videoSrc } from "../lib/tutorial";
import { MODULES, activeModule } from "../components/ModuleBar";
import app from "../App.tsx?raw";

const clips = import.meta.glob("../../public/tutorial/*.mp4", { eager: true, query: "?raw", import: "default" }) as Record<string, string>;
const routes = [...app.matchAll(/path="(\/[^"]*)"/g)].map((m) => m[1]!);
const known = (to: string) => routes.some((r) => new RegExp("^" + r.replace(/:\w+/g, "[^/]+") + "$").test(to.replace("{tank}", "t1")));
const render = (path: string) => renderToStaticMarkup(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/help" element={<Tutorial />} />
      <Route path="/help/map" element={<HelpMap />} />
      <Route path="/help/:chapter" element={<Tutorial />} />
    </Routes>
  </MemoryRouter>,
);

describe("the tutorial", () => {
  it("has a chapter for every part of the app, each with steps, a real screen to open and its clip", () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual(["start", "aquariums", "stock", "breeding", "plants", "water", "care", "logbook", "equipment", "aquadex", "planning", "tools", "fertiliser", "problems", "money", "finances", "settings"]);
    for (const c of CHAPTERS) {
      expect(c.steps.length, c.id).toBeGreaterThanOrEqual(2);
      expect(c.links.length, c.id).toBeGreaterThanOrEqual(1);
      for (const l of c.links) expect(known(l.to), `${c.id} ${l.to}`).toBe(true);
      expect(c.record.length, c.id).toBeGreaterThan(0);
      const clip = clips[`../../public${videoSrc(c.id)}`]!;
      expect(clip, `clip for ${c.id}`).toBeTruthy();
      expect(clip.length, c.id).toBeGreaterThan(20_000);
      expect(clip.length, c.id).toBeLessThan(2_000_000);
    }
  });

  it("shows the chapter list, the clip, the steps and Previous / Next", () => {
    const h = render("/help/aquadex");
    expect(h).toContain('aria-label="Chapters"');
    expect(h).toContain('src="/tutorial/aquadex.mp4"');
    expect(h).toContain(">The Aquadex</h2>");
    expect(h).toContain("Chapter 10 of 17");
    expect(h).toContain("‹ Equipment, Storeroom and Pantry");
    expect(h).toContain("Planning tools ›");
    expect(h).toContain("Mark as done");
  });

  it("/help opens the first chapter; links that need an aquarium wait for one", () => {
    expect(render("/help")).toContain(">Getting started</h2>");
    expect(resolveLink("/tank/{tank}/test", "seed-x")).toBe("/tank/seed-x/test");
    expect(resolveLink("/tank/{tank}/test", null)).toBeNull();
    expect(resolveLink("/aquadex", null)).toBe("/aquadex");
    expect(neighbours("start").prev).toBeNull();
    expect(neighbours("settings").next).toBeNull();
    expect(parseDone('["a",1,"b"]')).toEqual(["a", "b"]);
    expect(parseDone("nope")).toEqual([]);
  });
});

describe("the app map", () => {
  it("draws the journey and eight areas around Your aquarium, in plain words", () => {
    const h = render("/help/map");
    expect(JOURNEY.map((j) => j.label)).toEqual(["Plan", "Set up", "Stock", "Look after", "Fix", "Learn & share"]);
    expect(AREAS).toHaveLength(8);
    expect(h).toContain("Your aquarium");
    for (const a of AREAS) expect(h).toContain(a.title.replace("'", "&#x27;"));
    expect(h).not.toMatch(/database|SQL|API|component|module|route|schema/i);
  });

  it("every item opens a real screen", () => {
    for (const a of AREAS) for (const it of a.items) expect(known(it.to), it.to).toBe(true);
  });

  it("Help & tutorial sits in the sidebar before Settings", () => {
    const i = MODULES.findIndex((m) => m.to === "/help");
    expect(MODULES[i + 1]!.to).toBe("/settings");
    expect(activeModule("/help/map")).toBe("/help");
    expect(activeModule("/help/stock")).toBe("/help");
  });
});
