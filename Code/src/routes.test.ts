import { describe, it, expect } from "vitest";
import app from "./App.tsx?raw";

const sources = import.meta.glob(["./**/*.{ts,tsx}", "!./**/*.test.*"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const routes = [...app.matchAll(/path="([^"]+)"/g)].map((m) => m[1]!);
const matches = (link: string) => {
  const segs = link.split("?")[0]!.split("#")[0]!.split("/").filter(Boolean);
  return routes.some((r) => {
    const rs = r.split("/").filter(Boolean);
    return rs.length === segs.length && rs.every((s, i) => s.startsWith(":") || s === segs[i] || segs[i]!.includes("${"));
  });
};

describe("in-app links", () => {
  it("all point at a declared route", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    const bad: string[] = [];
    for (const [file, text] of Object.entries(sources)) {
      for (const m of text.matchAll(/(?:navigate|nav)\(\s*[`'"](\/[^`'"]*)[`'"]|(?:to|href)=\{?\s*[`'"](\/[^`'"]*)[`'"]/g)) {
        const link = (m[1] ?? m[2])!;
        if (!matches(link)) bad.push(`${file}: ${link}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
