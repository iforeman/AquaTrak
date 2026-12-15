// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const m = vi.hoisted(() => ({ addPhoto: vi.fn() }));
vi.mock("../../lib/repos/specimenExtras", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/specimenExtras")>();
  return { ...o, specimenExtrasRepo: { ...o.specimenExtrasRepo, listPhotos: vi.fn(async () => []), addPhoto: m.addPhoto } };
});
vi.mock("../../lib/repos/mySpecies", () => ({ mySpeciesRepo: { save: vi.fn(), list: vi.fn(), remove: vi.fn() } }));
vi.mock("../../lib/repos/settings", () => ({ settingsRepo: { get: vi.fn(async (_k: string, d: string) => d) } }));

import { SpecimenGallery } from "./SpecimenExtras";
import { MySpeciesForm } from "./MySpeciesForm";
import { NO_PICTURE, CANT_READ } from "../../lib/clipboardImage";
import type { Specimen } from "../../lib/aquadex/specimen";

const SPEC = { slug: "neon", name: "Neon", category: "fish", photo: null } as unknown as Specimen;
const png = () => new File([new Uint8Array([0x89, 0x50])], "shot.png", { type: "image/png" });
const clip = (read: () => Promise<unknown>) => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { read } });
const gallery = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SpecimenGallery specimen={SPEC} />
    </QueryClientProvider>,
  );

beforeEach(() => {
  m.addPhoto.mockReset();
  m.addPhoto.mockResolvedValue("images/x.webp");
});
afterEach(cleanup);

describe("Aquadex pictures from the clipboard", () => {
  it("⌘V on More pictures saves the pasted picture", async () => {
    gallery();
    const f = png();
    fireEvent.paste(screen.getByRole("region", { name: "More pictures of Neon" }), { clipboardData: { items: [{ kind: "file", getAsFile: () => f }], files: [] } });
    await waitFor(() => expect(m.addPhoto).toHaveBeenCalledWith("neon", f));
  });

  it("pasting text does nothing", () => {
    gallery();
    fireEvent.paste(screen.getByRole("region", { name: "More pictures of Neon" }), { clipboardData: { items: [{ kind: "string", getAsFile: () => null }], files: [] } });
    expect(m.addPhoto).not.toHaveBeenCalled();
  });

  it("Paste a picture reads an image off the clipboard", async () => {
    clip(async () => [{ types: ["text/plain", "image/png"], getType: async () => new Blob([new Uint8Array([1])], { type: "image/png" }) }]);
    gallery();
    fireEvent.click(screen.getByRole("button", { name: "Paste a picture" }));
    await waitFor(() => expect(m.addPhoto).toHaveBeenCalledTimes(1));
    const sent = m.addPhoto.mock.calls[0]![1] as File;
    expect(sent.type).toBe("image/png");
  });

  it("an empty or unreadable clipboard says what to do", async () => {
    clip(async () => [{ types: ["text/plain"], getType: async () => new Blob() }]);
    gallery();
    fireEvent.click(screen.getByRole("button", { name: "Paste a picture" }));
    expect(await screen.findByText(NO_PICTURE)).toBeTruthy();
    cleanup();
    clip(async () => { throw new Error("denied"); });
    gallery();
    fireEvent.click(screen.getByRole("button", { name: "Paste a picture" }));
    expect(await screen.findByText(CANT_READ)).toBeTruthy();
    expect(m.addPhoto).not.toHaveBeenCalled();
  });

  it("Add to Aquadex has Paste a photo too", async () => {
    clip(async () => []);
    render(<MySpeciesForm onSaved={() => {}} onCancel={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Paste a photo" }));
    expect(await screen.findByText(NO_PICTURE)).toBeTruthy();
  });
});
