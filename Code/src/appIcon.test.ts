import { describe, it, expect } from "vitest";
// @ts-ignore - Node builtins; the app has no @types/node (as in testdb.ts)
import { readFileSync, existsSync } from "node:fs";
// @ts-ignore - as above
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const conf = JSON.parse(readFileSync(`${root}src-tauri/tauri.conf.json`, "utf8"));
const bytes = (p: string) => readFileSync(`${root}${p}`);
const pngSize = (p: string) => {
  const b = bytes(p);
  expect(b.subarray(1, 4).toString()).toBe("PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe("app icon", () => {
  it("the bundle lists the icns, ico and the Linux PNGs, and every listed file exists", () => {
    const icons: string[] = conf.bundle.icon;
    for (const f of ["icons/32x32.png", "icons/64x64.png", "icons/128x128.png", "icons/128x128@2x.png", "icons/icon.icns", "icons/icon.ico", "icons/icon.png"]) {
      expect(icons).toContain(f);
    }
    for (const f of icons) expect(existsSync(`${root}src-tauri/${f}`), f).toBe(true);
  });

  it("each file is the right format and size", () => {
    expect(bytes("src-tauri/icons/icon.icns").subarray(0, 4).toString()).toBe("icns");
    const ico = bytes("src-tauri/icons/icon.ico");
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1]);
    expect(ico.readUInt16LE(4)).toBeGreaterThanOrEqual(6); // 16, 24, 32, 48, 64, 256
    expect(pngSize("src-tauri/icons/32x32.png")).toEqual([32, 32]);
    expect(pngSize("src-tauri/icons/64x64.png")).toEqual([64, 64]);
    expect(pngSize("src-tauri/icons/128x128.png")).toEqual([128, 128]);
    expect(pngSize("src-tauri/icons/128x128@2x.png")).toEqual([256, 256]);
    expect(pngSize("src-tauri/icons/icon.png")).toEqual([512, 512]);
    expect(pngSize("src-tauri/icons/Square310x310Logo.png")).toEqual([310, 310]);
  });

  it("Linux gets every size from 16 to 1024 px", () => {
    for (const n of [16, 24, 48, 256, 512, 1024]) expect(pngSize(`src-tauri/icons/${n}x${n}.png`)).toEqual([n, n]);
  });

  it("Android has every density, with an adaptive icon on the tile colour", () => {
    const dens: [string, number, number][] = [["mdpi", 48, 108], ["hdpi", 72, 162], ["xhdpi", 96, 216], ["xxhdpi", 144, 324], ["xxxhdpi", 192, 432]];
    for (const [d, n, fg] of dens) {
      expect(pngSize(`src-tauri/icons/android/mipmap-${d}/ic_launcher.png`)).toEqual([n, n]);
      expect(pngSize(`src-tauri/icons/android/mipmap-${d}/ic_launcher_round.png`)).toEqual([n, n]);
      expect(pngSize(`src-tauri/icons/android/mipmap-${d}/ic_launcher_foreground.png`)).toEqual([fg, fg]);
    }
    expect(readFileSync(`${root}src-tauri/icons/android/mipmap-anydpi-v26/ic_launcher.xml`, "utf8")).toContain("ic_launcher_foreground");
    expect(readFileSync(`${root}src-tauri/icons/android/values/ic_launcher_background.xml`, "utf8")).toContain("#083A5C");
  });

  it("iOS has every iPhone and iPad size, opaque (the App Store rejects alpha)", () => {
    const ios: [string, number][] = [["20x20@1x", 20], ["20x20@2x", 40], ["20x20@3x", 60], ["29x29@1x", 29], ["29x29@2x", 58], ["29x29@3x", 87],
      ["40x40@1x", 40], ["40x40@2x", 80], ["40x40@3x", 120], ["60x60@2x", 120], ["60x60@3x", 180], ["76x76@1x", 76], ["76x76@2x", 152],
      ["83.5x83.5@2x", 167], ["512@2x", 1024]];
    for (const [name, n] of ios) {
      const p = `src-tauri/icons/ios/AppIcon-${name}.png`;
      expect(pngSize(p), p).toEqual([n, n]);
      expect(bytes(p)[25], `${p} colour type`).toBe(2); // RGB, no alpha
    }
  });

  it("the web view uses it as its favicon", () => {
    expect(readFileSync(`${root}index.html`, "utf8")).toContain('<link rel="icon" type="image/png" href="/favicon.png" />');
    expect(pngSize("public/favicon.png")).toEqual([64, 64]);
  });
});
