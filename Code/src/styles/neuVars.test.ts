import { describe, it, expect } from "vitest";

const files = import.meta.glob("/src/{screens,components}/**/*.tsx", {
  query: "?raw", import: "default", eager: true,
}) as Record<string, string>;

describe("neu custom-property overrides", () => {
  it("never use a single-dash [-neu-*] property", () => {
    const bad = Object.entries(files).flatMap(([path, src]) =>
      src.split("\n").flatMap((line, i) => (/\[-neu-/.test(line) ? [`${path}:${i + 1}`] : [])),
    );
    expect(bad).toEqual([]);
  });
});
