#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

export function nextLabel(label) {
  const m = /^(.*?)(\d+)\.(\d{2})$/.exec(label);
  if (!m) throw new Error(`Not a version label like Beta-0.01: ${label}`);
  const n = Number(m[2]) * 100 + Number(m[3]) + 1;
  return `${m[1]}${Math.floor(n / 100)}.${String(n % 100).padStart(2, "0")}`;
}

export function semverFor(label) {
  const m = /(\d+)\.(\d{2})$/.exec(label);
  if (!m) throw new Error(`Not a version label like Beta-0.01: ${label}`);
  if (label.startsWith("v")) return `${Number(m[1])}.${Number(m[2])}.0`;
  return `0.0.${Number(m[1]) * 100 + Number(m[2])}`;
}

function main() {
  const app = join(dirname(fileURLToPath(import.meta.url)), "..");
  const versionPath = join(app, "src/version.json");
  const v = JSON.parse(readFileSync(versionPath, "utf8"));
  const arg = process.argv[2];
  if (arg !== "--sync") {
    v.label = arg ?? nextLabel(v.label);
    v.semver = semverFor(v.label);
    writeFileSync(versionPath, JSON.stringify(v, null, 2) + "\n");
  }
  for (const f of ["package.json", "src-tauri/tauri.conf.json"]) {
    const p = join(app, f);
    writeFileSync(p, readFileSync(p, "utf8").replace(/("version":\s*")[^"]*(")/, `$1${v.semver}$2`));
  }
  const cargo = join(app, "src-tauri/Cargo.toml");
  writeFileSync(cargo, readFileSync(cargo, "utf8").replace(/^version = "[^"]*"/m, `version = "${v.semver}"`));
  console.log(`AquaTrak ${v.label} (${v.semver})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
