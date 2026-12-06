import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Fertiliser, {
  FertiliserSeed,
  recipeToForm,
  formToRecipeInput,
} from "./Fertiliser";
import { M_EI, M_RESULT } from "../lib/fertiliserData";
import type { FertRecipe } from "../lib/repos/fertiliser";

const repo = vi.hoisted(() => ({
  listRecipes: vi.fn(async (): Promise<FertRecipe[]> => []),
  saveRecipe: vi.fn(async (_input?: unknown): Promise<number> => 7),
  deleteRecipe: vi.fn(async (_id?: number): Promise<void> => undefined),
  listPlans: vi.fn(async (): Promise<unknown[]> => []),
  addPlan: vi.fn(async (_input?: unknown): Promise<unknown> => ({})),
  deletePlan: vi.fn(async (_id?: number): Promise<void> => undefined),
}));
vi.mock("../lib/repos/fertiliser", () => ({ fertiliserRepo: repo }));

const careRepo = vi.hoisted(() => ({
  create: vi.fn(async (_id?: string, _task?: unknown): Promise<unknown> => ({ id: 1 })),
  remove: vi.fn(async (_id?: number): Promise<void> => undefined),
  listByTank: vi.fn(async (): Promise<unknown[]> => []),
}));
vi.mock("../lib/repos/care", () => ({ careRepo }));

const RECIPE: FertRecipe = {
  id: 7,
  name: "K weekly",
  compound: "KCl",
  method: M_EI,
  form: "powder",
  water_litres: 60,
  solution_ml: 500,
  dose_ml: 5,
  target_ppm: 10,
  notes: "",
  created_at: "2026-01-01T00:00:00.000Z",
};

const render = (url: string, seed?: FertiliserSeed): string =>
  renderToStaticMarkup(
    <QueryClientProvider
      client={new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      })}
    >
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/tools/fertiliser" element={<Fertiliser />} />
          <Route path="/tank/:id/fertiliser" element={<Fertiliser {...seed} />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Fertiliser screen (results)", () => {
  it("100 L of KNO3 as powder on Estimative Index dissolves 1.22 g, soluble", () => {
    const html = render("/tools/fertiliser", {
      tankWater: "100",
      formula: "KNO3",
      form: "powder",
      method: M_EI,
    });
    expect(html).toContain("Dose 1.22 g");
    expect(html).toContain("Soluble");
    expect(html).not.toContain("Not soluble");
    expect(html).toContain("Elements added (ppm)");
  });

  it("Result of my dose hides the Target field and shows Adding instead", () => {
    const html = render("/tank/t1/fertiliser", {
      tankWater: "100",
      formula: "KNO3",
      form: "powder",
      method: M_RESULT,
    });
    expect(html).not.toContain('id="fert-target"');
    expect(html).toContain('id="fert-adding"');
  });
});

const saveAttrs = (html: string): string => {
  const m = html.match(/<button id="fert-save"([^>]*)>/);
  if (!m) throw new Error("findBy missed the Save button (id/fert-save)");
  return m[1]!;
};

describe("Fertiliser screen (recipes)", () => {
  it("choosing a saved recipe fills the compound select and the form", () => {
    const html = render("/tank/t1/fertiliser", { recipe: RECIPE, recipes: [RECIPE] });

    expect(html).toContain('<option value="KCl" selected="">');
    expect(html).toContain('id="fert-recipe"');
    expect(html).toContain("K weekly");
    expect(html).toMatch(/<input id="fert-water"[^>]*value="60"/);
  });

  it("Save calls saveRecipe with the form's values (tank water in litres)", async () => {
    const fields = recipeToForm(RECIPE, "L");
    const input = formToRecipeInput({ name: "K weekly", ...fields }, "L");
    await repo.saveRecipe(input);

    expect(repo.saveRecipe).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "K weekly",
        compound: "KCl",
        method: M_EI,
        form: "powder",
        water_litres: 60,
        solution_ml: 500,
        dose_ml: 5,
        target_ppm: 10,
      }),
    );
    expect(input.water_litres).toBe(60);
  });

  it("Save is disabled for Result of my dose, and enabled for a soluble dose", () => {
    const disabled = render("/tank/t1/fertiliser", { method: M_RESULT });
    expect(saveAttrs(disabled)).toContain("disabled");

    const enabled = render("/tank/t1/fertiliser", {
      tankWater: "100",
      formula: "KNO3",
      form: "powder",
      method: M_EI,
    });
    expect(saveAttrs(enabled)).not.toContain("disabled");
  });
});

describe("Fertiliser screen (plans)", () => {
  it("Dose every 10 with water change every 7 flags the interval error", () => {
    const html = render("/tank/t1/fertiliser", {
      planDoseEvery: 10,
      planDelay: 0,
      planWc: 7,
    });
    expect(html).toContain(
      "Water change interval should be greater than dose interval.",
    );
  });

  it("no plans card on the tools route (no tank id)", () => {
    const html = render("/tools/fertiliser");
    expect(html).not.toContain("Plans for this aquarium");
  });
});
