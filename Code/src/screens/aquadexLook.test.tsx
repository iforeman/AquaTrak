import { describe, it, expect } from "vitest";

describe("compact buttons keep their text size (T66)", () => {
  const src = import.meta.glob(["../components/aquadex/TankPanel.tsx", "../components/SizeCompare.tsx"], {
    query: "?raw", import: "default", eager: true,
  }) as Record<string, string>;
  const classBefore = (file: string, label: string) => {
    const s = src[file]!;
    const at = s.indexOf(label);
    return [...s.slice(0, at).matchAll(/className="([^"]*)"/g)].pop()?.[1] ?? "";
  };

  it.each([
    ["../components/aquadex/TankPanel.tsx", "Confirm removal", "text-xs"],
    ["../components/aquadex/TankPanel.tsx", "Confirm add", "text-sm"],
    ["../components/SizeCompare.tsx", "Save & compare", "text-sm"],
  ])("%s %s is %s", (file, label, size) => {
    expect(classBefore(file, label)).toMatch(new RegExp(`neu-btn.*\\b${size}\\b`));
  });
});
