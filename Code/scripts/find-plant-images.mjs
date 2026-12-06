import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { binomial, plantSlug } from "./fetch-plant-images.mjs";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://api.inaturalist.org/v1";
const UA = "AquaTrak/0.1 (personal desktop app)";
const LICENCES = "cc0,cc-by,cc-by-sa,cc-by-nc";
const PER_PLANT = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path) {
  for (let attempt = 0; attempt < 5; attempt++) {
    await sleep(1200); // iNaturalist asks for about one request a second
    const r = await fetch(`${API}${path}`, { headers: { "User-Agent": UA } });
    if (r.ok) return r.json();
    await sleep(5000 * 2 ** attempt);
  }
  throw new Error(`still failing: ${path}`);
}

function searchName(scientific) {
  const s = String(scientific || "");
  return binomial(s) ?? (/^\S+ sp\.$/.test(s) ? s.split(" ")[0] : null);
}

async function candidates(q) {
  const { results } = await api(`/taxa?q=${encodeURIComponent(q)}&per_page=10`);
  const lower = q.toLowerCase();
  const taxon = results.find((t) => [t.name, t.matched_term].some((n) => n?.toLowerCase() === lower));
  if (!taxon) return [];
  const obs = await api(`/observations?taxon_id=${taxon.id}&photo_license=${LICENCES}&photos=true&per_page=30&order_by=votes`);
  const allowed = LICENCES.split(",");
  return obs.results
    .flatMap((o) => o.photos.map((p) => ({ ...p, obs: o.id, quality: o.quality_grade })))
    .filter((p) => allowed.includes(p.license_code))
    .sort((a, b) => (b.quality === "research") - (a.quality === "research"))
    .slice(0, PER_PLANT)
    .map((p) => ({
      taxon: taxon.name,
      quality: p.quality,
      licence: p.license_code,
      attribution: p.attribution,
      page: `https://www.inaturalist.org/observations/${p.obs}`,
      large: p.url.replace("/square.", "/large."),
      original: p.url.replace("/square.", "/original."),
    }));
}

async function main() {
  const out = process.argv[2];
  if (!out) throw new Error("usage: find-plant-images.mjs <out-dir>");
  mkdirSync(out, { recursive: true });
  const plants = JSON.parse(readFileSync(join(APP, "src/data/vendor/plants.json"), "utf8"));
  const names = readFileSync(join(APP, "scripts/plant-images-missing.txt"), "utf8").trim().split("\n");

  const found = {};
  for (const name of names) {
    const { scientific } = plants.find((p) => p.name === name);
    const q = searchName(scientific);
    if (!q) {
      console.log(`  - ${name} [${scientific}]: variety, skipped`);
      continue;
    }
    const list = await candidates(q);
    console.log(`  ${list.length ? "v" : "-"} ${name} [${q}]: ${list.length} candidate(s)`);
    for (const [i, c] of list.entries()) {
      const r = await fetch(c.large, { headers: { "User-Agent": UA } });
      if (!r.ok) continue;
      c.file = `${plantSlug(name)}-${i}.jpg`;
      writeFileSync(join(out, c.file), Buffer.from(await r.arrayBuffer()));
      await sleep(300);
    }
    found[name] = list.filter((c) => c.file);
  }
  writeFileSync(join(out, "candidates.json"), JSON.stringify(found, null, 2) + "\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
