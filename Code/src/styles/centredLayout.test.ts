import { describe, it, expect } from "vitest";
// @ts-ignore - Node builtins; the app has no @types/node (as in aquatrakPalette.test.ts)
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8") as string;

describe("fluid screens", () => {
  it("the shell's main area is marked for the rule", () => {
    expect(read("../components/Shell.tsx")).toMatch(/<main data-app-main /);
  });

  it("index.css gives every screen in it the full width", () => {
    expect(read("../index.css")).toContain("[data-app-main] > * { width: 100%; max-width: none; }");
  });
});
