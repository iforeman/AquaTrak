// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const m = vi.hoisted(() => ({
  details: vi.fn(), sexGet: vi.fn(), sexSave: vi.fn(), photos: vi.fn(), addPhoto: vi.fn(), removePhoto: vi.fn(), confirm: vi.fn(), message: vi.fn(),
}));
vi.mock("../../lib/repos/breeding", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/breeding")>();
  return { ...o, breedingRepo: { ...o.breedingRepo, updateDetails: m.details } };
});
vi.mock("../../lib/repos/sexing", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/sexing")>();
  return { ...o, sexingRepo: { ...o.sexingRepo, get: m.sexGet, save: m.sexSave, photos: m.photos } };
});
vi.mock("../../lib/repos/specimenExtras", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/specimenExtras")>();
  return { ...o, specimenExtrasRepo: { ...o.specimenExtrasRepo, addPhoto: m.addPhoto, removePhoto: m.removePhoto } };
});
vi.mock("../../lib/confirm", async (orig) => ({ ...(await orig<typeof import("../../lib/confirm")>()), askConfirm: m.confirm, showMessage: m.message }));
vi.mock("../../lib/documents", async (orig) => ({ ...(await orig<typeof import("../../lib/documents")>()), documentUrl: async (p: string) => `asset://${p}` }));

import ProjectDetailsEditor from "./ProjectDetailsEditor";
import { breedingRepo } from "../../lib/repos/breeding";
import type { BreedingProject } from "../../lib/breeding";
import { makeTestDb } from "../../lib/testdb";
import { setDbForTests, __resetDb, getDb } from "../../lib/db";

const project = {
  id: "p1", title: "1st try", species_name: "Green Swordtail", scientific_name: null, species_slug: "green-swordtail",
} as unknown as BreedingProject;

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/breeding/p1"]}>
        <Routes>
          <Route path="/breeding/p1" element={<ProjectDetailsEditor project={project} />} />
          <Route path="/breeding" element={<p>Dashboard</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const value = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value;
const bar = () => screen.getByRole("toolbar", { name: "Project edits" });

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.sexGet.mockResolvedValue({ slug: "green-swordtail", male_traits: "Sword tail", female_traits: null, notes: null });
  m.photos.mockResolvedValue({ male: [], female: [] });
  m.details.mockResolvedValue(project);
  m.sexSave.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("project details editor", () => {
  it("sits above the sexing card with Back, Undo and Save", async () => {
    show();
    const card = await screen.findByRole("region", { name: "Sexing" });
    expect(bar().compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const b of ["Back", "Undo", "Save"]) within(bar()).getByRole("button", { name: b });
    expect(within(bar()).getByRole("button", { name: "Save" }).hasAttribute("disabled")).toBe(true);
    expect(within(bar()).getByRole("button", { name: "Undo" }).hasAttribute("disabled")).toBe(true);
  });

  it("edits the names and features as a draft, Undo steps back, Save stores them", async () => {
    show();
    await waitFor(() => expect(value(/^Male features/)).toBe("Sword tail"));
    fireEvent.change(screen.getByLabelText(/^Scientific name/), { target: { value: "Xiphophorus" } });
    fireEvent.change(screen.getByLabelText(/^Scientific name/), { target: { value: "Xiphophorus hellerii" } });
    fireEvent.change(screen.getByLabelText(/^Female features/), { target: { value: "Gravid spot" } });
    within(bar()).getByText("Unsaved changes");
    fireEvent.click(within(bar()).getByRole("button", { name: "Undo" }));
    expect(value(/^Female features/)).toBe("");
    expect(value(/^Scientific name/)).toBe("Xiphophorus hellerii");
    fireEvent.change(screen.getByLabelText(/^Common name/), { target: { value: "Swordtail" } });
    fireEvent.click(within(bar()).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(m.details).toHaveBeenCalledWith("p1", { title: "1st try", species_name: "Swordtail", scientific_name: "Xiphophorus hellerii" }));
    expect(m.sexSave).not.toHaveBeenCalled();
  });

  it("Undo removes a photo added since the last save", async () => {
    m.addPhoto.mockResolvedValue("images/new.webp");
    show();
    await screen.findByRole("group", { name: "Male photo drop zone" });
    fireEvent.drop(screen.getByRole("group", { name: "Male photo drop zone" }), { dataTransfer: { files: [new File([new Uint8Array([0xff, 0xd8, 0xff])], "m.jpg", { type: "image/jpeg" })] } });
    await waitFor(() => expect(m.addPhoto).toHaveBeenCalled());
    m.photos.mockResolvedValue({ male: [{ id: 42, slug: "green-swordtail", photo_path: "images/new.webp", caption: null, sex: "male" }], female: [] });
    await waitFor(() => expect(within(bar()).getByRole("button", { name: "Undo" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(within(bar()).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(m.removePhoto).toHaveBeenCalledWith(42));
  });

  it("Back asks before dropping unsaved changes", async () => {
    m.confirm.mockResolvedValue(false);
    show();
    fireEvent.change(await screen.findByLabelText(/^Title/), { target: { value: "2nd try" } });
    fireEvent.click(within(bar()).getByRole("button", { name: "Back" }));
    await waitFor(() => expect(m.confirm).toHaveBeenCalledWith(expect.stringMatching(/without saving/)));
    expect(screen.queryByText("Dashboard")).toBeNull();
    m.confirm.mockResolvedValue(true);
    fireEvent.click(within(bar()).getByRole("button", { name: "Back" }));
    await screen.findByText("Dashboard");
  });

  it("Paste photo reads a picture off the clipboard with the mouse", async () => {
    m.addPhoto.mockResolvedValue("images/p.webp");
    const blob = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { read: async () => [{ types: ["text/plain", "image/png"], getType: async () => blob }] },
    });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Paste female photo" }));
    await waitFor(() => expect(m.addPhoto).toHaveBeenCalledWith("green-swordtail", expect.any(File), null, "female"));
    expect((m.addPhoto.mock.calls[0]![1] as File).type).toBe("image/png");
  });

  it("an empty clipboard says what to do", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { read: async () => [{ types: ["text/plain"], getType: async () => new Blob() }] } });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Paste male photo" }));
    await waitFor(() => expect(m.message).toHaveBeenCalledWith(expect.stringMatching(/no picture/)));
    expect(m.addPhoto).not.toHaveBeenCalled();
  });
});

describe("scientific name is stored (migration 0031)", () => {
  beforeEach(() => setDbForTests(makeTestDb()));
  afterEach(() => __resetDb());

  it("a project keeps a common and a scientific name, both editable", async () => {
    const real = await vi.importActual<typeof import("../../lib/repos/breeding")>("../../lib/repos/breeding");
    await (await getDb()).execute(
      "INSERT INTO tanks (id, name, tank_kit_id, plants, is_quarantine, is_breeding, created_at, updated_at) VALUES ('t1','t1','kit','[]',0,0,'2026-01-01','2026-01-01')",
    );
    const p = await real.breedingRepo.createProject({
      title: "Swords", species_name: "Green Swordtail", scientific_name: " Xiphophorus hellerii ", breeding_type: "Livebearer",
      start_date: "2026-01-01", primary_tank_id: "t1", parents: [],
    });
    expect(p.scientific_name).toBe("Xiphophorus hellerii");
    const u = await real.breedingRepo.updateDetails(p.id, { title: "Swords 2", species_name: "Swordtail", scientific_name: "" });
    expect(u).toMatchObject({ title: "Swords 2", species_name: "Swordtail", scientific_name: null });
    await expect(real.breedingRepo.updateDetails(p.id, { title: "", species_name: "x", scientific_name: null })).rejects.toThrow(/title/);
    expect(breedingRepo.updateDetails).toBe(m.details);
  });
});
