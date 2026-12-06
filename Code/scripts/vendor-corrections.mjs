import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SHARKS = ["Rainbow Shark", "Red-tailed Black Shark"], SHARK_PAGES = ["rainbow-shark", "red-tailed-black-shark"];
const MOLLIES = ["Gold Molly", "Golden Molly", "White Molly"], MOLLY_PAGES = ["gold-molly", "golden-molly", "white-molly"];

export const CORRECTIONS = [
  { file: "fish.json", keys: SHARKS, set: { minGroupSize: 1, maxGroupSize: 1 } },
  ...["fish.json", "speciesPages.json"].map((file) => ({
    file, keys: file === "fish.json" ? SHARKS : SHARK_PAGES,
    from: "Keep in groups of at least 6. May nip fins; avoid with long-finned or slow tankmates.",
    to: "Keep one per tank: it is territorial towards its own kind and similar-looking fish. May nip fins; avoid long-finned or slow tankmates.",
  })),
  { file: "speciesPages.json", keys: SHARK_PAGES,
    from: "Always keep a group of at least 6 of their own kind - kept alone or in pairs they tend to turn shy, nippy, or wash out in colour.",
    to: "Keep just one: it defends its patch against its own kind and similar-looking fish, and two in one tank will fight." },
  { file: "speciesPages.json", keys: SHARK_PAGES,
    from: /Buying fewer than 6 - (.+?) need a proper school to feel secure; isolated individuals hide, fail to colour up, or become stressed\./,
    to: "Buying more than one - $1 are territorial and fight their own kind and similar-looking fish, so keep a single shark." },
  { file: "speciesPages.json", keys: SHARK_PAGES,
    from: /Keep a group of at least 6\. (.+?) are a shoaling species and become stressed, lose their colour, or hide when kept singly or in pairs\./,
    to: "Keep just one. $1 are territorial, solitary fish that chase and fight others of their own kind and similar-looking fish." },

  ...["fish.json", "speciesPages.json"].map((file) => ({
    file, keys: file === "fish.json" ? MOLLIES : MOLLY_PAGES,
    from: "Prefers hard alkaline water; add aquarium salt for best health",
    to: "Prefers stable, hard, alkaline water; aquarium salt isn't needed routinely",
  })),

  { file: "sos-tank.json", keys: ["results"],
    from: "Research species-sensitive antibiotics with a vet-minded guide - community meds vary by region availability.",
    to: "Contact an aquatic vet promptly - in the UK fish antibiotics are prescription-only, so don't dose them yourself, and don't add salt unless the vet advises it." },
  { file: "algae.json",
    from: "If the blackout fails and the outbreak returns within a week, erythromycin (sold under brand names like Maracyn in the US) will kill cyanobacteria reliably. It's a bactericide, and cyanobacteria is a bacterium - so it works where algaecides don't.",
    to: "If the blackout fails and the outbreak returns within a week, an antibiotic such as erythromycin will kill cyanobacteria, because it is a bacterium. In the UK, antibiotics for fish are prescription-only: ask an aquatic vet, and try manual removal, better flow and nutrient fixes first." },

  { file: "sos-tank.json", keys: ["results"],
    from: "Float sealed bags for temp only if shop water is extreme - otherwise drip-acclimate slowly in a bucket.",
    to: "Float the sealed bag 15-20 minutes to match temperature. After a short trip, add tank water slowly or drip in a bucket; after long transit (posted fish, about a day in the bag) net them across without a long drip, as ammonia builds once the bag is opened. Shrimp still need a slow drip." },
  { file: "sos-tank.json", keys: ["results"],
    from: "Quarantine every new fish for two to three weeks, drip-acclimate slowly, and never tip shop bag water into your tank.",
    to: "Quarantine every new fish for two to three weeks, acclimatise to suit the journey, and never tip shop bag water into your tank." },
];

export function applyCorrections(file, data) {
  for (const c of CORRECTIONS.filter((x) => x.file === file)) {
    const scopes = Array.isArray(data)
      ? data.filter((r) => !c.keys || c.keys.includes(r.species))
      : (c.keys ?? Object.keys(data)).filter((k) => k in data).map((k) => [data, k]);
    if (c.keys && scopes.length !== c.keys.length) throw new Error(`${file}: not every key of a correction was found (${c.keys.join(", ")})`);
    if (c.set) { scopes.forEach((r) => Object.assign(r, c.set)); continue; }
    let hits = 0, done = 0;
    const re = c.from instanceof RegExp ? new RegExp(c.from.source, "g") : null;
    const fix = (s) => {
      const t = re ? s.replace(re, c.to) : s.split(c.from).join(c.to);
      if (t !== s) hits++;
      else if (!re && s.includes(c.to)) done++;
      else if (re && c.to.split("$1").every((part) => s.includes(part))) done++;
      return t;
    };
    const walk = (v) => typeof v === "string" ? fix(v) : Array.isArray(v) ? v.map(walk)
      : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v;
    if (Array.isArray(data)) scopes.forEach((r) => Object.assign(r, walk(r)));
    else scopes.forEach(([o, k]) => { o[k] = walk(o[k]); });
    if (!hits && !done) throw new Error(`${file}: correction no longer matches, review it: ${String(c.from).slice(0, 80)}`);
  }
  return data;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/data/vendor");
  for (const file of [...new Set(CORRECTIONS.map((c) => c.file))]) {
    const f = path.join(dir, file);
    fs.writeFileSync(f, JSON.stringify(applyCorrections(file, JSON.parse(fs.readFileSync(f, "utf8"))), null, 2) + "\n");
    console.log(`corrected ${file}`);
  }
}
