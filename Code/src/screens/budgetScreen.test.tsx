import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import Budget from "./Budget";
import type { BudgetRow } from "../lib/budget";
import type { Tank, Supplier } from "../lib/types";

const rows: BudgetRow[] = [];
const tanks: Tank[] = [];
const suppliers: Supplier[] = [];

vi.mock("@tanstack/react-query", async (orig) => {
  const actual = await orig<any>();
  return {
    ...actual,
    useQuery: (opts: any) => {
      const key = opts?.queryKey;
      if (key?.[0] === "budget") return { data: rows, isLoading: false };
      if (key?.[0] === "tanks") return { data: tanks, isLoading: false };
      if (key?.[0] === "suppliers") return { data: suppliers, isLoading: false };
      return { data: undefined, isLoading: false };
    },
  };
});

const client = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

describe("Budget screen (mount smoke, 13-modifications-03)", () => {
  it("renders its four-view tab strip with the new Totals tab", () => {
    const html = renderToStaticMarkup(<QueryClientProvider client={client()}><MemoryRouter><Budget /></MemoryRouter></QueryClientProvider>);
    expect(typeof html).toBe("string");
    expect(html).not.toContain("Loading budget");
    expect(html).toContain("Expenses");
    expect(html).toContain("Incomes");
    expect(html).toContain("Distribution");
    expect(html).toContain("Totals");
  });
});
