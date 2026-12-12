import { describe, it, expect } from "vitest";
// @ts-ignore - node builtins used by a test-only harness
import vm from "node:vm";
// @ts-ignore
import { readFileSync, readdirSync } from "node:fs";
import { evaluate } from "./compatibility";
import { checkerVerdict } from "./compatChecker";
import fishJson from "../data/vendor/fish.json";

const AQ_SRC =
  (globalThis as any).process?.env?.AQUATIC_SOURCE ??
  "/Volumes/Ians_Data-Fast_Disk/Users/Ian_Ext/Local-Project/superceeded/appaquatic-aquatrak/source/app-aquatic.com";
const DIR = `${AQ_SRC}/assets/js`;
let vendor: ((a: any, b: any) => any) | null = null;
try {
  const file = readdirSync(DIR).find((n: string) => n.startsWith("compat-checker"));
  const lines = readFileSync(`${DIR}/${file}`, "utf8").split("\n");
  const s = lines.findIndex((l: string) => /var LEVEL = \{ ok: 0/.test(l));
  let e = lines.findIndex((l: string, i: number) => i > s && /return \{ level: level, notes: notes/.test(l));
  const src = lines.slice(s, e + 2).join("\n"); // LEVEL map + evaluate() through its closing brace
  const ctx: any = {
    TM: { evaluate, isSolitary: (f: any) => f.minGroupSize === 1 && f.maxGroupSize === 1 },
  };
  vm.createContext(ctx);
  vm.runInContext(src + "\nthis.__eval = evaluate;", ctx);
  vendor = ctx.__eval;
} catch {
  vendor = null;
  console.warn(`compatChecker parity SKIPPED: vendor source not found at ${DIR} (set AQUATIC_SOURCE)`);
}

const FISH = fishJson as any[];

describe.skipIf(!vendor)("compat checker notes parity vs vendor compat-checker.js", () => {
  it("every fish with itself, and 150 fish x every fish: identical notes, litres, level", () => {
    const sample = FISH.filter((_, i) => i % 5 === 0); // ~163 fish, spread across the catalogue
    let solitary = 0, warn = 0, same = 0;
    for (const a of FISH) {
      expect(checkerVerdict(a, a), `${a.species} x itself`).toEqual(vendor!(a, a));
      same++;
    }
    for (const a of sample)
      for (const b of FISH) {
        const ours = checkerVerdict(a, b);
        expect(ours, `${a.species} x ${b.species}`).toEqual(vendor!(a, b));
        if (ours.notes.some((n) => n.title.endsWith("is a solitary fish"))) solitary++;
        if (ours.notes.some((n) => n.title.startsWith("Note on "))) warn++;
      }
    const partial = { ...FISH[0], species: "Unknown Tetra", tempMinC: null, tempMaxC: null, phMin: null, phMax: null };
    for (const b of FISH.slice(0, 50)) {
      const ours = checkerVerdict(partial, b);
      expect(ours, `partial x ${b.species}`).toEqual(vendor!(partial, b));
      expect(ours.unsure || ours.notes.some((n) => n.sev === 2)).toBe(true);
    }
    expect(same).toBe(FISH.length);
    expect(solitary).toBeGreaterThan(0);
    expect(warn).toBeGreaterThan(0);
  }, 60_000);
});
