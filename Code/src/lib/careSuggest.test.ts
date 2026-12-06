import { describe, it, expect } from "vitest";
import { suggestTasks, newSuggestions } from "./careSuggest";

const base = { litres: 100, bioloadRatio: 0.5, hasPlants: false, cycled: true };
const byName = (tasks: ReturnType<typeof suggestTasks>, name: string) => tasks.find((t) => t.task === name);

describe("suggestTasks", () => {
  it("gives the weekly defaults for a cycled, normally stocked, unplanted tank", () => {
    const s = suggestTasks(base);
    expect(s.map((t) => [t.task, t.interval_days])).toEqual([
      ["Water change", 7], ["Test water", 7], ["Clean filter", 30], ["Clean glass", 7],
    ]);
    expect(byName(s, "Water change")?.frequency).toBe("weekly");
    expect(byName(s, "Clean filter")?.frequency).toBe("monthly");
    expect(byName(s, "Clean filter")?.notes).toContain("old tank water");
    expect(byName(s, "Water change")?.notes).toContain("20–30%");
    expect(byName(s, "Clean glass")?.notes).toBe("");
  });

  it("changes water every 5 days above a 0.85 bioload ratio, not at 0.85", () => {
    expect(byName(suggestTasks({ ...base, bioloadRatio: 0.9 }), "Water change")?.interval_days).toBe(5);
    expect(byName(suggestTasks({ ...base, bioloadRatio: 0.85 }), "Water change")?.interval_days).toBe(7);
  });

  it("tests water every 3 days while not cycled", () => {
    const t = byName(suggestTasks({ ...base, cycled: false }), "Test water");
    expect(t?.interval_days).toBe(3);
    expect(t?.frequency).toBe("every 3 days");
  });

  it("adds trim plants every 14 days only when planted", () => {
    expect(byName(suggestTasks(base), "Trim plants")).toBeUndefined();
    expect(byName(suggestTasks({ ...base, hasPlants: true }), "Trim plants")?.interval_days).toBe(14);
  });
});

describe("newSuggestions", () => {
  it("skips names the tank already has, case-insensitively and by prefix", () => {
    const left = newSuggestions(suggestTasks(base), ["Water change 25%", "clean glass"]);
    expect(left.map((t) => t.task)).toEqual(["Test water", "Clean filter"]);
  });
});
