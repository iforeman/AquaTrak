import { describe, it, expect } from "vitest";
import editTank from "./EditTank.tsx?raw";

describe("EditTank layout restyle", () => {
  it("main form is the shared form grid", () => {
    expect(editTank).toContain("<FormGrid");
  });

  it("keeps the labels above the inputs", () => {
    expect(editTank).not.toContain("md:justify-end");
    expect(editTank).not.toContain("md:text-right");
  });

  it("ties each switch's label to it, so clicking the label toggles it", () => {
    expect(editTank).toContain('htmlFor="quarantine"');
    expect(editTank).toContain('id="quarantine"');
    expect(editTank).toContain('htmlFor="breeding"');
    expect(editTank).toContain('id="breeding"');
  });

  it("Save sits before Back and Delete, and Delete opens the shared dialog", () => {
    const save = editTank.indexOf("Save changes");
    const actions = editTank.indexOf("<FormActions");
    expect(save).toBeGreaterThanOrEqual(0);
    expect(save).toBeLessThan(actions);
    expect(editTank).toContain("onDelete={() => setDeleteOpen(true)}");
    expect(editTank).toContain("<DeleteTankDialog tank={tank}");
    expect(editTank).not.toContain("Type the tank name to confirm");
  });

  it("the old flex justify-between wrapper with a border-top is gone", () => {
    expect(editTank).not.toContain("justify-between gap-4 border-t");
  });
});
