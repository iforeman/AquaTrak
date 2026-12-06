// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { BudgetRow } from "../lib/budget";

const { confirmMock, removeMock } = vi.hoisted(() => ({ confirmMock: vi.fn(), removeMock: vi.fn() }));
vi.mock("../lib/confirm", async (orig) => ({ ...(await orig<typeof import("../lib/confirm")>()), askConfirm: confirmMock }));
vi.mock("../lib/repos/budget", async (orig) => {
  const m = await orig<typeof import("../lib/repos/budget")>();
  return { ...m, budgetRepo: { ...m.budgetRepo, removeEntry: removeMock } };
});

import Settings from "../screens/Settings";
import { showsTankRail } from "./Shell";
import shellSrc from "./Shell.tsx?raw";
import BudgetEntries from "./budget/BudgetEntries";

afterEach(cleanup);

describe("Settings row, no summary rail, Delete button (35-build-01 T235)", () => {
  it("Appearance, Backup & Restore, AI and Sample data sit in one row of four cards", () => {
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(<Settings />);
    const general = div.querySelector("#settings-panel-general");
    expect(general).not.toBeNull();
    const grids = [...general!.querySelectorAll<HTMLElement>("div")].filter((d) =>
      /(^|\s)(lg|xl):grid-cols-4(\s|$)/.test(d.className),
    );
    expect(grids).toHaveLength(1);
    const cells = [...grids[0]!.children];
    expect(cells).toHaveLength(4);
    const titles = cells.map((c) => (c.querySelector("h2")?.textContent ?? "").trim());
    expect(titles[0]).toMatch(/^Appearance/);
    expect(titles[1]).toMatch(/^Backup & Restore/);
    expect(titles[2]).toMatch(/^AI/);
    expect(titles[3]).toMatch(/^Sample data/);
    for (const c of cells) expect(c.classList.contains("neu-raised")).toBe(true);
    expect(general!.querySelector("#ai-model")).not.toBeNull();
  });

  it("the tank summary rail is gone from Settings, Help, Finances and Aquadex", () => {
    for (const p of [
      "/settings", "/help", "/help/map", "/help/water-testing", "/finances", "/finances/overview",
      "/finances/reports", "/budget", "/suppliers", "/customers", "/invoices", "/aquadex", "/aquadex/neon-tetra",
    ]) expect(showsTankRail(p), p).toBe(false);
    for (const p of ["/", "/tank/t1", "/tank/t1/equipment", "/tools/help-me-choose", "/water/tap", "/stock/x"]) {
      expect(showsTankRail(p), p).toBe(true);
    }
    expect(shellSrc).toMatch(/showsTankRail\(location\.pathname\)/);
  });

  it("an entry you added has a Delete button, not ×, and it asks before deleting", async () => {
    confirmMock.mockResolvedValue(true);
    removeMock.mockResolvedValue(undefined);
    const rows = [
      { kind: "expense", line: "other", id: 7, label: "Food", category: "Food", tankId: null, quantity: 1, dateIso: "2026-01-02", unitPrice: 3 },
    ] as unknown as BudgetRow[];
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <BudgetEntries kind="expense" rows={rows} />
      </QueryClientProvider>,
    );
    const table = screen.getByRole("grid");
    expect(table.textContent).not.toContain("×");
    const del = screen.getByRole("button", { name: /^Delete\b/ });
    expect(del.textContent).toMatch(/Delete/);
    fireEvent.click(del);
    await waitFor(() => expect(removeMock).toHaveBeenCalledWith(7));
    expect(confirmMock).toHaveBeenCalledWith(expect.stringMatching(/Delete .*Food.*cannot be undone/));
  });

  it("cancelling the question keeps the entry", async () => {
    confirmMock.mockResolvedValue(false);
    removeMock.mockClear();
    const rows = [
      { kind: "income", line: "other", id: 9, label: "Guppies", category: "Other", tankId: null, quantity: 1, dateIso: "2026-01-02", unitPrice: 3 },
    ] as unknown as BudgetRow[];
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <BudgetEntries kind="income" rows={rows} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /^Delete\b/ }));
    await waitFor(() => expect(confirmMock).toHaveBeenCalled());
    expect(removeMock).not.toHaveBeenCalled();
  });
});
