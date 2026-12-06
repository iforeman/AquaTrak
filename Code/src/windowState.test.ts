import { describe, it, expect } from "vitest";
import lib from "../src-tauri/src/lib.rs?raw";
import capabilities from "../src-tauri/capabilities/default.json?raw";

describe("window-state plugin", () => {
  it("registers tauri_plugin_window_state in the Tauri builder", () => {
    expect(lib).toMatch(/^\s*\.plugin\(tauri_plugin_window_state::Builder/m);
  });

  it("grants the window-state:default capability to the main window", () => {
    const perms = (JSON.parse(capabilities) as { permissions: string[] }).permissions;
    expect(perms).toContain("window-state:default");
  });
});
