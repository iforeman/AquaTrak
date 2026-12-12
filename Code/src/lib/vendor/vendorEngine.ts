// @ts-ignore - node builtin used by a test-only module
import vm from "node:vm";
// @ts-ignore - node builtin
import fs from "node:fs";
// @ts-ignore - node builtin
import path from "node:path";

export const AQ_SRC =
  // @ts-ignore - process is provided by node in the test runner
  process.env.AQ_SRC ||
  "/Volumes/Ians_Data-Fast_Disk/Users/Ian_Ext/Local-Project/superceeded/appaquatic-aquatrak/source/app-aquatic.com";

function rankNonAscii(name: string): number {
  return /[^\x00-\x7F]/.test(name) ? 1 : 0;
}

function resolveByPrefix(prefix: string): string {
  const dirs = [path.join(AQ_SRC, "assets", "js"), path.join(AQ_SRC, "assets", "data")];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    const matches = fs
      .readdirSync(dir)
      .filter((f: string) => f.startsWith(prefix) && f.endsWith(".js"))
      .sort((x: string, y: string) => {
        const rx = rankNonAscii(x);
        const ry = rankNonAscii(y);
        if (rx !== ry) return rx - ry;
        return x.localeCompare(y);
      });
    if (matches.length > 0) return path.join(dir, matches[0]);
  }
  throw new Error(`vendor: no "${prefix}" file found in ${AQ_SRC}/assets/js or assets/data`);
}

export interface VendorWindow {
  TankMateRules?: any;
  STOCKING_DATA?: any;
  [key: string]: any;
}

export function loadVendor(prefixes: string[]): VendorWindow {
  const window: VendorWindow = {};
  for (const prefix of prefixes) {
    const file = resolveByPrefix(prefix);
    const raw = fs.readFileSync(file, "utf8").replace(/;?\s*$/, "");
    vm.runInNewContext(raw, { window, console: console });
  }
  return window;
}
