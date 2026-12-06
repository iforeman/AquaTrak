import { describe, it, expect } from "vitest";
import src from "./Care.tsx?raw";

describe("dense Care (37-dense-01)", () => {
  it("the task list comes before the ledger, both as dense tables", () => {
    const tasks = src.search(/<DenseTable\s+label="Care tasks"/), ledger = src.search(/<DenseTable\s+label="Tank ledger"/);
    expect(tasks).toBeGreaterThan(-1);
    expect(ledger).toBeGreaterThan(tasks);
  });

  it("the add form is a multi-column grid behind an Add task button that says whether it is open", () => {
    expect(src).toMatch(/aria-expanded=\{[a-zA-Z]+\}/);
    expect(src).toContain("<FormGrid");
    expect(src).not.toContain("Add New Care Task</h2>");
  });

  it("keeps every task action", () => {
    for (const s of ["handleCompleteTask(task.id)", "doSkip(task.id", "doSnooze(task.id", "doCopyAll(task.id", "handleSuggest", "handleSubmit"]) {
      expect(src).toContain(s);
    }
  });
});
