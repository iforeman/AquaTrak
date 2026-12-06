import { describe, it, expect } from "vitest";

const files = import.meta.glob("/src/{screens,components}/**/*.tsx", {
  query: "?raw", import: "default", eager: true,
}) as Record<string, string>;

const rawColour = /\b(bg|text|border)-(white|black|gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(-\d+)?\b|#3b82f6/;
const isExempt = (path: string) => path.includes("/components/ui/") || /\.test\.tsx$/.test(path);

describe("AquaTrak has no raw colour classes (look only)", () => {
  it("no raw Tailwind palette classes or #3b82f6 in screens/components", () => {
    const offenders = Object.entries(files).flatMap(([path, src]) =>
      isExempt(path)
        ? []
        : src.split("\n").flatMap((line, i) =>
            rawColour.test(line) ? [`${path}:${i + 1}`] : [],
          ),
    );
    expect(offenders).toEqual([]);
  });
});
