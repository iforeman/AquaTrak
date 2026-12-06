import { describe, it, expect, vi, afterEach } from "vitest";
import { askConfirm, showMessage, setConfirmAsker } from "./confirm";
import app from "../App.tsx?raw";
import host from "../components/ConfirmHost.tsx?raw";

const sources = import.meta.glob(["../**/*.{ts,tsx}", "!../**/*.test.*", "!./confirm.ts"], { eager: true, query: "?raw", import: "default" }) as Record<string, string>;

afterEach(() => setConfirmAsker(null));

describe("askConfirm", () => {
  it("asks the mounted dialog and returns its answer, with the options", async () => {
    const asker = vi.fn(async () => true);
    setConfirmAsker(asker);
    expect(await askConfirm("Clear?", { confirmLabel: "Clear sample data", danger: true })).toBe(true);
    expect(asker).toHaveBeenCalledWith({ message: "Clear?", confirmLabel: "Clear sample data", danger: true });
    asker.mockResolvedValueOnce(false);
    expect(await askConfirm("Again?")).toBe(false);
  });

  it("showMessage is the same dialog with OK only", async () => {
    const asker = vi.fn(async () => true);
    setConfirmAsker(asker);
    await showMessage("Data imported successfully");
    expect(asker).toHaveBeenCalledWith({ message: "Data imported successfully", messageOnly: true });
  });

  it("the dialog is mounted once in App", () => {
    expect(app).toContain("<ConfirmHost />");
    expect(host).toContain("setConfirmAsker(");
  });

  it("no app code calls the browser's confirm or alert", () => {
    const bad = Object.entries(sources).flatMap(([f, src]) =>
      src.split("\n").map((l, i) => [f, i + 1, l] as const).filter(([, , l]) => /(^|[^\w.])(window\.)?(confirm|alert)\(/.test(l) && !/askConfirm|role=/.test(l)),
    ).map(([f, n, l]) => `${f}:${n}: ${l.trim()}`);
    expect(bad).toEqual([]);
  });
});
