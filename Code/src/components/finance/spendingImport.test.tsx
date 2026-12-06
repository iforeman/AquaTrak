// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, within, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import appSrc from "../../App.tsx?raw";
import hubSrc from "../../screens/FinancesHub.tsx?raw";
import { lineHash } from "../../lib/finance/statements";

const m = vi.hoisted(() => ({
  rules: vi.fn(), hashes: vi.fn(), commit: vi.fn(), imports: vi.fn(), cats: vi.fn(), addRule: vi.fn(),
}));
vi.mock("../../lib/repos/spending", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/spending")>();
  return {
    ...o,
    financeRulesRepo: { ...o.financeRulesRepo, list: m.rules, add: m.addRule },
    statementImportRepo: { ...o.statementImportRepo, existingHashes: m.hashes, commit: m.commit, list: m.imports },
  };
});
vi.mock("../../lib/repos/lookups", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/lookups")>();
  return { ...o, expenseCategoriesRepo: { ...o.expenseCategoriesRepo, list: m.cats } };
});

import SpendingImport from "../../screens/SpendingImport";
import FinanceRules from "../../screens/FinanceRules";
import { activeModule } from "../ModuleBar";

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactNode) => render(<QueryClientProvider client={qc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const rows = [
  ["Date", "Details", "Amount"],
  ["01/11/2026", "PETS AT HOME", "-12.50"],
  ["02/11/2026", "Sold fry", "20"],
  ["03/11/2026", "Old shop", "-5"],
];

describe("Import spending (39-help-01 T263.1)", () => {
  it("only offers CSV and Excel files", async () => {
    m.rules.mockResolvedValue([]); m.hashes.mockResolvedValue(new Set()); m.cats.mockResolvedValue([]); m.imports.mockResolvedValue([]);
    wrap(<SpendingImport />);
    const input = (await screen.findByLabelText(/Bank statement/)) as HTMLInputElement;
    expect(input.type).toBe("file");
    expect(input.accept).toMatch(/\.csv/);
    expect(input.accept).toMatch(/\.xlsx/);
    expect(input.accept).not.toMatch(/pdf/);
  });

  it("reviews each line with its rule category, skips lines already booked, and saves", async () => {
    m.rules.mockResolvedValue([{ id: 1, pattern: "pets", match: "contains", category_id: 7, kind: null, priority: 0 }]);
    m.hashes.mockResolvedValue(new Set([lineHash({ date_iso: "2026-11-03", description: "Old shop", amount: -5 })]));
    m.cats.mockResolvedValue([{ id: 7, name: "Fish food", sort: 0 }, { id: 8, name: "Electricity", sort: 1 }]);
    m.imports.mockResolvedValue([]);
    m.commit.mockResolvedValue({ import_id: 1, added: 2, skipped: 1 });
    wrap(<SpendingImport initialFile={{ name: "nov.csv", rows }} />);

    const table = await screen.findByRole("table");
    await within(table).findByText("PETS AT HOME");
    expect(((await screen.findByLabelText("Category for PETS AT HOME")) as HTMLSelectElement).value).toBe("7");
    expect(((screen.getByLabelText("Category for Sold fry")) as HTMLSelectElement).value).toBe("");
    within(table).getByText(/Already booked/);
    expect((screen.getByLabelText("Skip Old shop") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Skip PETS AT HOME") as HTMLInputElement).checked).toBe(false);

    fireEvent.change(screen.getByLabelText("Category for Sold fry"), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: /Save 2 entries/ }));
    await waitFor(() => expect(m.commit).toHaveBeenCalledTimes(1));
    const [name, lines] = m.commit.mock.calls[0]!;
    expect(name).toBe("nov.csv");
    expect(lines).toEqual([
      expect.objectContaining({ date_iso: "2026-11-01", description: "PETS AT HOME", amount: -12.5, category_id: 7, skip: false }),
      expect.objectContaining({ date_iso: "2026-11-02", description: "Sold fry", amount: 20, category_id: 8, skip: false }),
      expect.objectContaining({ date_iso: "2026-11-03", description: "Old shop", amount: -5, skip: true }),
    ]);
  });
});

describe("Category rules (39-help-01 T263.1)", () => {
  it("lists the rules and adds one", async () => {
    m.rules.mockResolvedValue([{ id: 1, pattern: "pets", match: "contains", category_id: 7, kind: null, priority: 0 }]);
    m.cats.mockResolvedValue([{ id: 7, name: "Fish food", sort: 0 }]);
    m.addRule.mockResolvedValue({ id: 2 });
    wrap(<FinanceRules />);
    await screen.findByText("pets");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/Category rules/);
    fireEvent.click(screen.getByRole("button", { name: /Add rule/ }));
    fireEvent.change(screen.getByLabelText(/Text to match/), { target: { value: "aquatic" } });
    const match = screen.getByLabelText(/^Match/) as HTMLSelectElement;
    expect([...match.options].map((o) => o.value)).toEqual(["contains", "starts", "regex"]);
    fireEvent.change(screen.getByLabelText(/^Category/), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save/ }));
    await waitFor(() => expect(m.addRule).toHaveBeenCalledWith(expect.objectContaining({ pattern: "aquatic", match: "contains", category_id: 7 })));
  });
});

describe("wiring", () => {
  it("has routes, hub cards and belongs to Finances", () => {
    expect(appSrc).toMatch(/path="\/finances\/import"/);
    expect(appSrc).toMatch(/path="\/finances\/rules"/);
    expect(hubSrc).toMatch(/'\/finances\/import'/);
    expect(hubSrc).toMatch(/'\/finances\/rules'/);
    expect(activeModule("/finances/import")).toBe("/finances");
  });
});
