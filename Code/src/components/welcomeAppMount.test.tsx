// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { Outlet } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("../lib/repos/settings", () => ({
  settingsRepo: { get: vi.fn(async (_k: string, d: string) => d), set: vi.fn(async () => undefined) },
}));
vi.mock("../lib/repos/tanks", () => ({ tanksRepo: { list: vi.fn(async () => []) } }));
vi.mock("./Shell", () => ({ default: () => <Outlet /> }));
vi.mock("../screens/MyTanks", () => ({ MyTanks: () => <p>MY TANKS</p> }));
vi.mock("../lib/notifications", () => ({ notifyDueTasks: vi.fn(async () => undefined) }));
vi.mock("../lib/speciesImages", async (orig) => ({
  ...(await orig<typeof import("../lib/speciesImages")>()),
  ensureSpeciesImages: vi.fn(async () => undefined),
}));
vi.mock("../lib/money", async (orig) => ({
  ...(await orig<typeof import("../lib/money")>()),
  loadDateFormat: vi.fn(async () => "iso"),
  setDateFormat: vi.fn(),
}));

import App from "../App";

describe("App mounts the welcome", () => {
  afterEach(cleanup);

  it("opens exactly one welcome dialog on the first launch", async () => {
    render(<QueryClientProvider client={new QueryClient()}><App /></QueryClientProvider>);
    expect(await screen.findByText("MY TANKS")).toBeTruthy();
    const dialogs = await screen.findAllByRole("dialog");
    expect(dialogs).toHaveLength(1);
  });
});
