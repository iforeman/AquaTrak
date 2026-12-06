import { describe, it, expect } from "vitest";

const files = import.meta.glob("/src/{screens,components}/**/*.tsx", {
  query: "?raw", import: "default", eager: true,
}) as Record<string, string>;

const isTest = (path: string) => /(^|\/).*\.test\.tsx$/.test(path);

const badFill = /fill="#0f172a"|fill="#334155"/;
const badStroke = /stroke="#0f172a"/;
const rawHighlight = /_#fff\]/;

describe("TankView + neu shadows use the --neu-* tokens", () => {
  it("no fixed-slate SVG text/outline and no raw #fff hover highlight", () => {
    expect(files["/src/components/TankView.tsx"], "glob must reach the screens and components").toBeTruthy();
    const offenders = Object.entries(files).flatMap(([path, src]) =>
      isTest(path)
        ? []
        : src.split("\n").flatMap((line, i) => {
            const why: string[] = [];
            if (badFill.test(line)) why.push('fill="#0f172a"/#334155');
            if (badStroke.test(line)) why.push('stroke="#0f172a"');
            if (rawHighlight.test(line)) why.push("raw #fff hover shadow");
            return why.length ? [`${path}:${i + 1} (${why.join("; ")})`] : [];
          }),
    );
    expect(offenders).toEqual([]);
  });
});
