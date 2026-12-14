import { describe, it, expect } from "vitest";
import tauriConf from "../src-tauri/tauri.conf.json?raw";
import indexHtml from "../index.html?raw";
import shell from "./components/Shell.tsx?raw";

const raw = (files: Record<string, unknown>) => files as Record<string, string>;
const FILES: Record<string, string> = {
  ...raw(import.meta.glob(["/src/**/*.{ts,tsx,css,md,json,html}", "!**/brand.test.ts", "!**/legacyExports.integration.test.ts"], { query: "?raw", import: "default", eager: true })),
  ...raw(import.meta.glob("/scripts/**/*.{mjs,js,ts,sh}", { query: "?raw", import: "default", eager: true })),
  ...raw(import.meta.glob(["/index.html", "/README.md", "/src-tauri/tauri.conf.json", "/src-tauri/Cargo.toml"], { query: "?raw", import: "default", eager: true })),
};
const KEEP = [/iforeman\/AquaTrakV2/g, /AquaTrakV2 GitHub Sync\.app/g, /LEGACY_APP = "AquaTrakV2"/g];
const OLD = /Aqua ?[Tt]rak ?V2/;

describe("brand is AquaTrak (20-issues-01)", () => {
  it("tauri.conf.json productName and main window title are AquaTrak", () => {
    expect(tauriConf).toContain('"productName": "AquaTrak"');
    expect(tauriConf).toContain('"title": "AquaTrak"');
  });

  it("tauri.conf.json identifier stays com.ian.aquatrak (the database folder)", () => {
    const { identifier } = JSON.parse(tauriConf) as { identifier: string };
    expect(identifier).toBe("com.ian.aquatrak");
  });

  it("index.html <title> is AquaTrak", () => {
    expect(indexHtml).toContain("<title>AquaTrak</title>");
  });

  it("the sidebar brand reads AquaTrak", () => {
    expect(shell).toMatch(/\n\s*AquaTrak\n\s*(<span[^\n]*\{APP_VERSION\}<\/span>\n\s*)?<\/(p|Link)>/); // the version chip may follow the name
    expect(shell).not.toContain("Aquatic App");
  });

  it("reads the app, the scripts and the README", () => {
    const names = Object.keys(FILES);
    for (const f of ["/src/App.tsx", "/index.html", "/README.md"]) {
      expect(names, f).toContain(f);
    }
    expect(names.some((n) => n.startsWith("/scripts/"))).toBe(true);
  });

  it("no AquaTrakV2 is left in any of them", () => {
    const offenders = Object.entries(FILES).flatMap(([name, src]) => {
      let text = src;
      for (const k of KEEP) text = text.replace(k, "");
      return text.split("\n").flatMap((line, i) => (OLD.test(line) ? [`${name}:${i + 1}: ${line.trim()}`] : []));
    });
    expect(offenders).toEqual([]);
  });
});
