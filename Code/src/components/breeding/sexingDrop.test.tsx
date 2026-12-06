// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const m = vi.hoisted(() => ({ get: vi.fn(), photos: vi.fn(), addPhoto: vi.fn(), message: vi.fn() }));
vi.mock("../../lib/repos/sexing", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/sexing")>();
  return { ...o, sexingRepo: { ...o.sexingRepo, get: m.get, photos: m.photos } };
});
vi.mock("../../lib/repos/specimenExtras", async (orig) => {
  const o = await orig<typeof import("../../lib/repos/specimenExtras")>();
  return { ...o, specimenExtrasRepo: { ...o.specimenExtrasRepo, addPhoto: m.addPhoto } };
});
vi.mock("../../lib/confirm", async (orig) => ({ ...(await orig<typeof import("../../lib/confirm")>()), showMessage: m.message }));

import SexingCard from "./SexingCard";
import tauriConf from "../../../src-tauri/tauri.conf.json";

const jpg = (name = "male.jpg", type = "image/jpeg") => new File([new Uint8Array([0xff, 0xd8, 0xff])], name, { type });
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SexingCard slug="bronze-corydoras" speciesName="Bronze Corydoras" />
    </QueryClientProvider>,
  );

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
  m.get.mockResolvedValue(undefined);
  m.photos.mockResolvedValue({ male: [], female: [] });
  m.addPhoto.mockResolvedValue("images/x.webp");
});
afterEach(cleanup);

describe("sexing photos: drop, paste, pick", () => {
  it("lets file drops reach the page", () => {
    expect((tauriConf as { app: { windows: { dragDropEnabled?: boolean }[] } }).app.windows[0]!.dragDropEnabled).toBe(false);
  });

  it("a .jpg dropped on the male zone is saved as a male photo, even with no MIME type", async () => {
    show();
    const zone = await screen.findByRole("group", { name: "Male photo drop zone" });
    const f = jpg("from-finder.JPG", "");
    fireEvent.drop(zone, { dataTransfer: { files: [f] } });
    await waitFor(() => expect(m.addPhoto).toHaveBeenCalledWith("bronze-corydoras", f, null, "male"));
  });

  it("a pasted picture is saved on the zone it was pasted into", async () => {
    show();
    const zone = await screen.findByRole("group", { name: "Female photo drop zone" });
    const f = jpg("pasted.png", "image/png");
    fireEvent.paste(zone, { clipboardData: { items: [{ kind: "file", getAsFile: () => f }], files: [] } });
    await waitFor(() => expect(m.addPhoto).toHaveBeenCalledWith("bronze-corydoras", f, null, "female"));
  });

  it("the picker takes several pictures at once", async () => {
    show();
    const input = (await screen.findByLabelText("Add female photo")) as HTMLInputElement;
    expect(input.multiple).toBe(true);
    const a = jpg("a.jpg");
    const b = jpg("b.webp", "image/webp");
    fireEvent.change(input, { target: { files: [a, b] } });
    await waitFor(() => expect(m.addPhoto).toHaveBeenCalledTimes(2));
  });

  it("refuses something that is not a picture", async () => {
    show();
    const zone = await screen.findByRole("group", { name: "Male photo drop zone" });
    fireEvent.drop(zone, { dataTransfer: { files: [new File(["x"], "notes.txt", { type: "text/plain" })] } });
    await waitFor(() => expect(m.message).toHaveBeenCalledWith(expect.stringMatching(/JPEG, PNG or WebP/)));
    expect(m.addPhoto).not.toHaveBeenCalled();
  });
});
