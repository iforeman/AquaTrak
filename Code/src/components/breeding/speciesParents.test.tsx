// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const m = vi.hoisted(() => ({
  index: vi.fn(), saveMine: vi.fn(), stockList: vi.fn(), stockAdd: vi.fn(),
  sexGet: vi.fn(), sexSave: vi.fn(), sexPhotos: vi.fn(), addPhoto: vi.fn(),
}));
vi.mock("../../lib/aquadex/catalog", async (orig) => ({ ...(await orig<typeof import("../../lib/aquadex/catalog")>()), aquadexIndex: m.index }));
vi.mock("../../lib/repos/mySpecies", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/mySpecies")>();
  return { ...o, mySpeciesRepo: { ...o.mySpeciesRepo, save: m.saveMine } };
});
vi.mock("../../lib/repos/stock", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/stock")>();
  return { ...o, stockRepo: { ...o.stockRepo, listByTank: m.stockList, add: m.stockAdd } };
});
vi.mock("../../lib/repos/sexing", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/sexing")>();
  return { ...o, sexingRepo: { ...o.sexingRepo, get: m.sexGet, save: m.sexSave, photos: m.sexPhotos } };
});
vi.mock("../../lib/repos/specimenExtras", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/specimenExtras")>();
  return { ...o, specimenExtrasRepo: { ...o.specimenExtrasRepo, addPhoto: m.addPhoto } };
});
vi.mock("../../lib/documents", async (orig) => ({ ...(await orig<typeof import("../../lib/documents")>()), documentUrl: async (p: string) => `asset://${p}` }));

import SpeciesPicker from "./SpeciesPicker";
import ParentPicker from "./ParentPicker";
import SexingCard from "./SexingCard";
import newProjectSrc from "./NewProjectDialog.tsx?raw";
import detailSrc from "./ProjectDetailView.tsx?raw";
import editorSrc from "./ProjectDetailsEditor.tsx?raw";

const entry = (slug: string, commonName: string, scientificName: string, category = "fish") =>
  ({ slug, category, origin: "catalogue", commonName, scientificName, otherNames: [], family: null, waterTypes: ["freshwater"],
    ease: null, temperament: null, phMin: null, phMax: null, tempMinC: null, tempMaxC: null });

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (el: ReactNode) => render(<QueryClientProvider client={qc()}>{el}</QueryClientProvider>);

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.index.mockResolvedValue([
    entry("bronze-corydoras", "Bronze Corydoras", "Corydoras aeneus"),
    entry("panda-corydoras", "Panda Corydoras", "Corydoras panda"),
    entry("crystal-red-shrimp", "Crystal Red Shrimp", "Caridina cantonensis", "invertebrate"),
    entry("java-fern", "Java Fern", "Microsorum pteropus", "plant"),
  ]);
});
afterEach(cleanup);

describe("SpeciesPicker (36-breed-01 T243)", () => {
  it("finds animals by common or scientific name, never plants, and returns the pick", async () => {
    const onChange = vi.fn();
    wrap(<SpeciesPicker value={null} onChange={onChange} />);
    const box = screen.getByRole("combobox", { name: /Species/ });
    fireEvent.change(box, { target: { value: "corydoras" } });
    const list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("option").map((o) => o.textContent)).toEqual([
      expect.stringContaining("Bronze Corydoras"), expect.stringContaining("Panda Corydoras"),
    ]);
    fireEvent.change(box, { target: { value: "microsorum" } });
    await waitFor(() => expect(screen.queryByRole("option", { name: /Java Fern/ })).toBeNull());
    fireEvent.change(box, { target: { value: "caridina" } });
    fireEvent.click(await screen.findByRole("option", { name: /Crystal Red Shrimp/ }));
    expect(onChange).toHaveBeenCalledWith({ name: "Crystal Red Shrimp", slug: "crystal-red-shrimp", scientificName: "Caridina cantonensis", category: "invertebrate" });
  });

  it("offers to add a species the Aquadex doesn't have to My species", async () => {
    m.saveMine.mockResolvedValue(77);
    const onChange = vi.fn();
    wrap(<SpeciesPicker value={null} onChange={onChange} />);
    fireEvent.change(screen.getByRole("combobox", { name: /Species/ }), { target: { value: "L333 King Tiger Pleco" } });
    fireEvent.click(await screen.findByRole("button", { name: /Add .*L333 King Tiger Pleco.* to My species/ }));
    await waitFor(() => expect(m.saveMine).toHaveBeenCalledWith(expect.objectContaining({ kind: "fish", name: "L333 King Tiger Pleco" })));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ name: "L333 King Tiger Pleco" })));
  });

  it("is used by the new project wizard and on the project page", () => {
    expect(newProjectSrc).toMatch(/<SpeciesPicker\b/);
    expect(newProjectSrc).toMatch(/species_slug/);
    expect(detailSrc + editorSrc).toMatch(/<SexingCard\b/); // the page's edit block (ProjectDetailsEditor) holds the card
    expect(detailSrc).toMatch(/<ParentPicker\b/);
  });
});

describe("ParentPicker (36-breed-01 T243)", () => {
  const tanks = [{ id: "t1", name: "Breeder 60" }, { id: "t2", name: "Fry 40" }];

  it("lists that species in the project's tanks and adds a parent with its role", async () => {
    m.stockList.mockImplementation(async (tankId: string) =>
      tankId === "t1"
        ? [{ tank_id: "t1", fish_id: "Bronze Corydoras", qty: 6 }, { tank_id: "t1", fish_id: "Neon Tetra", qty: 10 }]
        : [],
    );
    const onChange = vi.fn();
    wrap(<ParentPicker species="Bronze Corydoras" tanks={tanks} value={[]} onChange={onChange} />);
    const opt = await screen.findByRole("option", { name: /Bronze Corydoras.*Breeder 60/ });
    expect(screen.queryByRole("option", { name: /Neon Tetra/ })).toBeNull();
    fireEvent.change(screen.getByLabelText(/^Fish/), { target: { value: (opt as HTMLOptionElement).value } });
    fireEvent.change(screen.getByLabelText(/^Role/), { target: { value: "Female" } });
    fireEvent.click(screen.getByRole("button", { name: /^Add parent/ }));
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ tank_id: "t1", fish_id: "Bronze Corydoras", role: "Female" })]);
  });

  it("when no tank holds the species, offers to add it to the breeding tank's stock", async () => {
    m.stockList.mockResolvedValue([]);
    m.stockAdd.mockResolvedValue(undefined);
    wrap(<ParentPicker species="Bronze Corydoras" tanks={tanks} value={[]} onChange={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: /Add Bronze Corydoras to Breeder 60/ }));
    await waitFor(() => expect(m.stockAdd).toHaveBeenCalledWith("t1", "Bronze Corydoras", expect.any(Number)));
  });
});

describe("SexingCard (36-breed-01 T243)", () => {
  it("shows male and female photos and features, adds a photo by sex and saves the features", async () => {
    m.sexGet.mockResolvedValue({ slug: "bronze-corydoras", male_traits: "Slimmer", female_traits: "Rounder", notes: null });
    m.sexPhotos.mockResolvedValue({
      male: [{ id: 1, slug: "bronze-corydoras", photo_path: "images/m.webp", caption: "Adult male", sex: "male" }],
      female: [],
    });
    m.addPhoto.mockResolvedValue("images/f.webp");
    m.sexSave.mockResolvedValue(undefined);
    wrap(<SexingCard slug="bronze-corydoras" speciesName="Bronze Corydoras" />);
    const male = await screen.findByRole("region", { name: /Male/ });
    const female = screen.getByRole("region", { name: /Female/ });
    await waitFor(() => expect(within(male).getByRole("img").getAttribute("src")).toBe("asset://images/m.webp"));
    expect((within(male).getByLabelText(/features/i) as HTMLTextAreaElement).value).toBe("Slimmer");
    expect((within(female).getByLabelText(/features/i) as HTMLTextAreaElement).value).toBe("Rounder");

    const photo = new File([new Uint8Array([0xff, 0xd8, 0xff])], "female.jpg", { type: "image/jpeg" });
    fireEvent.change(within(female).getByLabelText(/Add female photo/i), { target: { files: [photo] } });
    await waitFor(() => expect(m.addPhoto).toHaveBeenCalledWith("bronze-corydoras", photo, null, "female"));

    fireEvent.change(within(female).getByLabelText(/features/i), { target: { value: "Rounder, wider ventral fins" } });
    fireEvent.click(screen.getByRole("button", { name: /Save features/ }));
    await waitFor(() => expect(m.sexSave).toHaveBeenCalledWith("bronze-corydoras", expect.objectContaining({ male_traits: "Slimmer", female_traits: "Rounder, wider ventral fins" })));
  });

  it("asks for an Aquadex species when the project has none", () => {
    wrap(<SexingCard slug={null} speciesName="Mystery fish" />);
    expect(screen.getByText(/Aquadex/)).toBeTruthy();
    expect(screen.queryByLabelText(/Add male photo/i)).toBeNull();
  });
});
