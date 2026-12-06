import { describe, it, expect } from "vitest";
import { APP_VERSION, APP_SEMVER } from "./version";
import { nextLabel, semverFor } from "../../scripts/bump-version.mjs";
import pkg from "../../package.json";
import tauriConf from "../../src-tauri/tauri.conf.json";
import cargo from "../../src-tauri/Cargo.toml?raw";
import shellSrc from "../components/Shell.tsx?raw";
import settingsSrc from "../screens/Settings.tsx?raw";

describe("app version", () => {
  it("is a v release label (the betas ended at Beta-0.03)", () => {
    expect(APP_VERSION).toMatch(/^v\d+\.\d{2}$/);
    expect(APP_SEMVER).toBe(semverFor(APP_VERSION));
  });

  it("package.json, tauri.conf.json and Cargo.toml carry the same semver", () => {
    expect(pkg.version).toBe(APP_SEMVER);
    expect(tauriConf.version).toBe(APP_SEMVER);
    expect(cargo).toMatch(new RegExp(`^version = "${APP_SEMVER.replace(/\./g, "\\.")}"`, "m"));
  });

  it("a bump counts up in hundredths and maps to a beta semver", () => {
    expect(nextLabel("Beta-0.01")).toBe("Beta-0.02");
    expect(nextLabel("Beta-0.09")).toBe("Beta-0.10");
    expect(nextLabel("Beta-0.99")).toBe("Beta-1.00");
    expect(semverFor("Beta-0.01")).toBe("0.0.1");
    expect(semverFor("Beta-0.10")).toBe("0.0.10");
    expect(semverFor("Beta-1.05")).toBe("0.0.105");
    expect(() => nextLabel("v1")).toThrow();
  });

  it("maps v labels above every beta", () => {
    expect(semverFor("v0.01")).toBe("0.1.0");
    expect(semverFor("v1.05")).toBe("1.5.0");
    expect(nextLabel("v0.01")).toBe("v0.02");
  });

  it("shows in the sidebar and in Settings", () => {
    expect(shellSrc).toContain("{APP_VERSION}");
    expect(settingsSrc).toContain("{APP_VERSION}");
  });
});
