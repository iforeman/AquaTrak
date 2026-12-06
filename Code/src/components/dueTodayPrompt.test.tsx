import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const { settingsRepoMock, careRepoMock, tanksRepoMock } = vi.hoisted(() => {
  const settingsRepoMock = {
    get: vi.fn(async (_k: string, d: string): Promise<string> => d),
    set: vi.fn(async (_k: string, _v: string): Promise<void> => undefined),
  };
  const careRepoMock = { listDue: vi.fn(async (): Promise<unknown[]> => []) };
  const tanksRepoMock = { list: vi.fn(async (): Promise<unknown[]> => []) };
  return { settingsRepoMock, careRepoMock, tanksRepoMock };
});
vi.mock("../lib/repos/settings", () => ({ settingsRepo: settingsRepoMock }));
vi.mock("../lib/repos/care", () => ({ careRepo: careRepoMock }));
vi.mock("../lib/repos/tanks", () => ({ tanksRepo: tanksRepoMock }));

import { DUE_PROMPT_KEY, DueTodayPromptView, dontAskAgain, promptGate } from "./DueTodayPrompt";
import type { CareTask } from "../lib/types";

function task(o: Partial<CareTask> = {}): CareTask {
  return {
    id: 1,
    tank_id: "1",
    task: "Water change",
    frequency: "weekly",
    interval_days: 7,
    priority: "high",
    notes: "",
    size_band: "",
    created_at: "2026-01-01T00:00:00.000Z",
    next_due: "2026-01-01",
    notification_base_id: 0,
    notification_count: 0,
    repeat_kind: null,
    weekdays: null,
    month_day: null,
    year_date: null,
    end_date: null,
    log_kind: null,
    ...o,
  };
}

describe("DueTodayPrompt (mod-13)", () => {
  it("lists the due tasks, each with its aquarium", () => {
    const html = renderToStaticMarkup(
      <DueTodayPromptView
        tasks={[task(), task({ id: 2, tank_id: "2", task: "Filter clean" })]}
        nameFor={(id) => (id === "1" ? "Nano 10" : id === "2" ? "River" : id)}
        onOpenCare={() => {}}
        onClose={() => {}}
        onDontAskAgain={() => {}}
      />,
    );
    expect(html).toContain("There are tasks due today");
    expect(html).toContain("Water change");
    expect(html).toContain("Filter clean");
    expect(html).toContain("Nano 10");
    expect(html).toContain("River");
    expect(html).toContain("Open Care");
    expect(html).toContain('id="due-dont-ask"'); // the "Don't ask again" checkbox
    expect(html).toContain("ask again");
  });

  it("shows nothing when the setting is off (0) and something is due", () => {
    expect(promptGate("0", null, true)).toBe(false);
    expect(promptGate("1", null, true)).toBe(true);
    expect(promptGate("1", true, true)).toBe(false); // already shown this session
    expect(promptGate("1", null, false)).toBe(false); // nothing due
  });

  it("'Don't ask again' saves the setting as 0", async () => {
    await dontAskAgain();
    expect(settingsRepoMock.set).toHaveBeenCalledWith(DUE_PROMPT_KEY, "0");
    expect(settingsRepoMock.set).toHaveBeenCalledWith("startup_due_prompt", "0");
  });
});
