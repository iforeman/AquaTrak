import { describe, it, expect, vi, afterEach } from "vitest";
import { onDbChange, runTransaction, setDbForTests, __resetDb, withChangeNotify } from "./db";

const { mockGet, mockLoad } = vi.hoisted(() => ({
  mockGet: vi.fn(() => ({ execute: vi.fn() })),
  mockLoad: vi.fn(),
}));
vi.mock("@tauri-apps/plugin-sql", () => ({ default: { get: mockGet, load: mockLoad } }));

describe("onDbChange", () => {
  afterEach(() => __resetDb());

  it("fires after execute and runTransaction, and stops after unsubscribe", async () => {
    const execute = vi.fn().mockResolvedValue({ rowsAffected: 1 });
    const tx = vi.fn().mockResolvedValue(undefined);
    const fake = { execute, runTransaction: tx } as never;
    setDbForTests(fake);
    withChangeNotify(fake); // what getDb does to the real database
    const listener = vi.fn();
    const off = onDbChange(listener);

    await (fake as { execute: (s: string) => Promise<unknown> }).execute("UPDATE t SET a = 1");
    expect(listener).toHaveBeenCalledTimes(1);
    await runTransaction([{ sql: "DELETE FROM t" }]);
    expect(listener).toHaveBeenCalledTimes(2);

    off();
    await runTransaction([{ sql: "DELETE FROM t" }]);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("does not fire when the write fails", async () => {
    const tx = vi.fn().mockRejectedValue(new Error("boom"));
    setDbForTests({ execute: vi.fn(), runTransaction: tx } as never);
    const listener = vi.fn();
    const off = onDbChange(listener);
    await expect(runTransaction([{ sql: "x" }])).rejects.toThrow("boom");
    expect(listener).not.toHaveBeenCalled();
    off();
  });
});

describe("getDb boot", () => {
  it("uses Database.get, not Database.load", async () => {
    __resetDb();
    const getDbFn = await import("./db").then((m) => m.getDb);
    await getDbFn();
    expect(mockGet).toHaveBeenCalledWith("sqlite:app_aquatic.db");
    expect(mockLoad).not.toHaveBeenCalled();
    __resetDb();
  });
});
