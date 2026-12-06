import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { settingsRepo } from "./settings";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("settingsRepo (integration)", () => {
  it("returns the fallback when a key has not been set", async () => {
    expect(await settingsRepo.get("units.volume", "L")).toBe("L");
    expect(await settingsRepo.get("nope", "default")).toBe("default");
  });

  it("reads back a value that was written", async () => {
    await settingsRepo.set("units.volume", "usgal");
    expect(await settingsRepo.get("units.volume", "L")).toBe("usgal");
  });

  it("overwrites an existing key instead of duplicating it", async () => {
    await settingsRepo.set("units.volume", "usgal");
    await settingsRepo.set("units.volume", "ukgal");
    expect(await settingsRepo.get("units.volume", "L")).toBe("ukgal");
  });

  it("keeps independent keys separate", async () => {
    await settingsRepo.set("units.volume", "usgal");
    await settingsRepo.set("units.length", "in");
    await settingsRepo.set("units.temp", "F");
    expect(await settingsRepo.get("units.volume", "L")).toBe("usgal");
    expect(await settingsRepo.get("units.length", "cm")).toBe("in");
    expect(await settingsRepo.get("units.temp", "C")).toBe("F");
  });
});
