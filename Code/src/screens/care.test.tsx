import { describe, it, expect, vi } from "vitest";
// @ts-ignore - node builtin; no node types in the DOM tsconfig (same as contrast.test.ts)
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import CareScreen, {
  SELECT_CLASS,
  emptyTaskForm,
  formToTaskInput,
  repeatLabel,
  dayColumns,
  doSkip,
  doSnooze,
  doCopyAll,
  copyMessage,
  CareSeed,
} from "./Care";
import { addDays, localIsoDate, parseIsoDate } from "../lib/money";
import type { CareTask } from "../lib/types";

const careRepo = vi.hoisted(() => ({
  create: vi.fn(async (_id?: string, _task?: unknown): Promise<unknown> => ({ id: 1 })),
  complete: vi.fn(async (_id?: number): Promise<void> => undefined),
  listByTank: vi.fn(async (): Promise<unknown[]> => []),
  skip: vi.fn(async (_id?: number): Promise<void> => undefined),
  snooze: vi.fn(async (_id?: number): Promise<void> => undefined),
  copyToAll: vi.fn(async (_id?: number): Promise<number> => 0),
}));
vi.mock("../lib/repos/care", () => ({ careRepo }));

function renderScreen(url: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/care/:id" element={<CareScreen />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function renderSeed(seed: CareSeed): string {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/tank/1"]}>
        <Routes>
          <Route path="/tank/:id" element={<CareScreen {...seed} />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function baseTask(o: Partial<CareTask> = {}): CareTask {
  return {
    id: 1,
    tank_id: "1",
    task: "Task",
    frequency: "weekly",
    interval_days: 7,
    priority: "medium",
    notes: "",
    size_band: "",
    created_at: "2026-01-01T00:00:00.000Z",
    next_due: "2026-01-08",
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

describe("Care screen (mount smoke)", () => {
  it("renders its loading screen without throwing", () => {
    const html = renderScreen("/care/1");
    expect(typeof html).toBe("string");
    expect(html.length).toBeGreaterThan(0);
  });
});

describe("Care selects (T61)", () => {
  it("paints the chevron in the current --neu-accent colour", () => {
    const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
    const accent = css.match(/--neu-accent:\s*#([0-9a-f]{6})/i)?.[1];
    expect(accent).toBeTruthy();
    expect(SELECT_CLASS).toContain(`stroke=%27%23${accent}%27`);
    expect(SELECT_CLASS).toContain("neu-inset");
  });

  it("shows the loading state in a pressed well", () => {
    expect(renderScreen("/care/1")).toContain('class="neu-pressed p-4"');
  });
});

describe("Care repeat (mod-13)", () => {
  it("a weekly task with the Mo and Th chips saves weekdays 14 (interval 7)", () => {
    const input = formToTaskInput({
      ...emptyTaskForm(),
      task: "Feed",
      repeat: "weekly",
      weekdays: ["1", "4"], // Mo, Th
      weeks: 1,
    });
    expect(input.weekdays).toBe("14");
    expect(input.repeat_kind).toBe("weekly");
    expect(input.interval_days).toBe(7);
  });

  it("a weekly row reads Mon, Thu", () => {
    const task = baseTask({ id: 1, repeat_kind: "weekly", weekdays: "14", interval_days: 7 });
    expect(repeatLabel(task)).toBe("Mon, Thu");
    expect(renderSeed({ tasks: [task] })).toContain("Mon, Thu");
  });

  it("the Today column lists only the task due today", () => {
    const today = localIsoDate();
    const todayTask = baseTask({ id: 2, task: "Water change", next_due: today });
    const tomorrowTask = baseTask({ id: 3, task: "Top up", next_due: addDays(parseIsoDate(today), 1) });
    const overdueTask = baseTask({ id: 4, task: "Filter clean", next_due: addDays(parseIsoDate(today), -3) });

    const cols = dayColumns([overdueTask, todayTask, tomorrowTask], today);
    const byTitle = (title: string) => cols.find((c) => c.title === title)!.items.map((t) => t.task);

    expect(byTitle("Today")).toContain("Water change");
    expect(byTitle("Today")).not.toContain("Top up"); // tomorrow, not today
    expect(byTitle("Tomorrow")).toContain("Top up");
    expect(byTitle("Yesterday")).toContain("Filter clean"); // overdue shows under yesterday

    const html = renderSeed({ tasks: [todayTask], today });
    expect(html).toContain("Today");
    expect(html).toContain("Water change");
  });
});

describe("Care row actions (mod-13)", () => {
  it("Skip calls careRepo.skip", async () => {
    const reload = vi.fn();
    await doSkip(9, reload);
    expect(careRepo.skip).toHaveBeenCalledWith(9);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("Snooze calls careRepo.snooze", async () => {
    const reload = vi.fn();
    await doSnooze(3, reload);
    expect(careRepo.snooze).toHaveBeenCalledWith(3);
  });

  it("Copy to all calls careRepo.copyToAll and reports the count", async () => {
    careRepo.copyToAll.mockResolvedValueOnce(2);
    let msg = "";
    await doCopyAll(5, vi.fn(), (message) => {
      msg = message;
    });
    expect(careRepo.copyToAll).toHaveBeenCalledWith(5);
    expect(msg).toBe("Copied to 2 aquariums");
  });

  it("copyMessage is singular for one aquarium", () => {
    expect(copyMessage(1)).toBe("Copied to 1 aquarium");
    expect(copyMessage(0)).toBe("Copied to 0 aquariums");
  });
});
