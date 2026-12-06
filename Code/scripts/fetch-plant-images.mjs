import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PLANTS = join(APP, "src/data/vendor/plants.json");
const OUT_MANIFEST = join(APP, "src/data/vendor/plantImages.json");
const OUT_MISSING = join(APP, "scripts/plant-images-missing.txt");
const OVERRIDES = join(APP, "scripts/plant-images.overrides.json");
const LOCAL = join(APP, "scripts/plant-images.local.json");
const DEST = join(APP, "src-tauri/resources/plant-images");

const API = "https://commons.wikimedia.org/w/api.php";
const UA = "AquaTrak/0.1 (personal desktop app)";
const SLEEP_MS = 2000; // 1100 ms tripped Commons' rate limit on most plants
const API_TRIES = 6;
const WIDTH = "1600"; // Commons serves the original when it is narrower
const REFRESH = process.argv.includes("--refresh");

export function plantSlug(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const stripTags = (v) =>
  String(v == null ? "" : v)
    .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function binomial(scientific) {
  const [genus, species] = String(scientific || "").split(/\s+/);
  return species && /^[a-z-]+$/.test(species) ? `${genus} ${species}` : null;
}

export function pickImage(pages, genus = "") {
  if (!pages) return null;
  const list = Array.isArray(pages) ? pages : Object.values(pages);
  const badTitle = /herbarium|map|distribution|drawing|illustration|diagram/i;
  const okLicence = /^(cc0|cc[- ]by|public domain|pd)/i;
  for (const page of list) {
    if (!page) continue;
    if (badTitle.test(String(page.title ?? ""))) continue;
    if (!String(page.title ?? "").toLowerCase().includes(genus.toLowerCase())) continue;
    const info = page.imageinfo && page.imageinfo[0];
    if (!info) continue;
    if (info.mime !== "image/jpeg") continue;
    const ext = info.extmetadata || {};
    const rawLic = ext.LicenseShortName && ext.LicenseShortName.value;
    const licence = typeof rawLic === "string" ? rawLic : "";
    if (!okLicence.test(licence)) continue;
    const rawAuthor = ext.Artist && ext.Artist.value;
    const rawCredit = ext.Credit && ext.Credit.value;
    const author = stripTags(rawAuthor) || stripTags(rawCredit);
    return {
      title: page.title,
      url: info.thumburl,
      licence,
      author,
      page: info.descriptionurl,
    };
  }
  return null;
}

async function apiGet(url) {
  for (let attempt = 0; attempt < API_TRIES; attempt++) {
    const resp = await fetch(url, { headers: { "User-Agent": UA } });
    const data = resp.ok ? await resp.json().catch(() => null) : null;
    if (data && !data.error) return data;
    const retryAfter = Number(resp.headers.get("retry-after")) * 1000;
    await sleep(retryAfter || 5000 * 2 ** attempt);
  }
  throw new Error(`still failing after ${API_TRIES} tries`);
}

function searchUrl(gsrsearch, params) {
  const url = new URL(API);
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrlimit", "10");
  url.searchParams.set("gsrsearch", gsrsearch);
  return url;
}

async function main() {
  const plants = JSON.parse(readFileSync(PLANTS, "utf8"));
  const previous = existsSync(OUT_MANIFEST)
    ? new Map(JSON.parse(readFileSync(OUT_MANIFEST, "utf8")).map((e) => [e.name, e.title]))
    : new Map();
  const overrides = existsSync(OVERRIDES)
    ? JSON.parse(readFileSync(OVERRIDES, "utf8"))
    : {};
  const local = JSON.parse(readFileSync(LOCAL, "utf8"));
  mkdirSync(DEST, { recursive: true });

  const entries = [];
  const missing = [];
  let failed = 0;

  for (let i = 0; i < plants.length; i++) {
    const plant = plants[i];
    const name = plant.name;
    const slug = plantSlug(name);
    const title = overrides[name]; // a "File: ..." override, if any
    const alt = plant.scientific ? `${name} (${plant.scientific})` : name;
    const file = `${slug}.webp`;

    if (local[name]) {
      entries.push({ name, slug, file, alt, source: local[name], title: previous.get(name) });
      continue;
    }

    const params = {
      prop: "imageinfo",
      iiprop: "url|extmetadata|mime",
      iiurlwidth: WIDTH,
    };
    const genus = title ? "" : String(plant.scientific || "").split(/\s+/)[0];

    let pick = null;
    try {
      if (title) {
        const url = new URL(API);
        url.searchParams.set("action", "query");
        url.searchParams.set("format", "json");
        for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
        url.searchParams.set("titles", title);
        pick = pickImage((await apiGet(url)).query?.pages);
      } else {
        const exact = await apiGet(searchUrl(`"${plant.scientific}" filetype:bitmap`, params));
        pick = pickImage(exact.query?.pages, genus);
        const species = binomial(plant.scientific);
        if (!pick && species && species !== plant.scientific) {
          await sleep(SLEEP_MS);
          const wider = await apiGet(searchUrl(`"${species}" filetype:bitmap`, params));
          pick = pickImage(wider.query?.pages, genus);
        }
      }
    } catch (e) {
      console.error(`  ! ${name}: API failed (${e.message})`);
      failed++;
      missing.push(name);
      if (i < plants.length - 1) await sleep(SLEEP_MS);
      continue;
    }

    if (!pick) {
      console.log(`  - ${name}: no match`);
      missing.push(name);
      if (i < plants.length - 1) await sleep(SLEEP_MS);
      continue;
    }

    const dest = join(DEST, file);
    const kept = existsSync(dest) && previous.get(name) === pick.title;
    if (kept && !REFRESH) {
      console.log(`  = ${name}: keep ${file}`);
    } else {
      try {
        let r;
        for (let attempt = 0; attempt < API_TRIES; attempt++) {
          r = await fetch(pick.url, { headers: { "User-Agent": UA } });
          if (r.status !== 429) break; // the thumb server rate-limits bursts too
          await sleep(Number(r.headers.get("retry-after")) * 1000 || 5000 * 2 ** attempt);
        }
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const input = Buffer.from(await r.arrayBuffer());
        execFileSync("magick", ["-", "-auto-orient", "-strip", "-quality", "90", "-define", "webp:method=6", `webp:${dest}`], { input });
        console.log(`  v ${name}: saved ${file}`);
      } catch (e) {
        console.error(`  ! ${name}: download failed (${e.message})`);
        failed++;
        if (!kept) {
          missing.push(name);
          if (i < plants.length - 1) await sleep(SLEEP_MS);
          continue;
        }
      }
    }

    const source = ["Wikimedia Commons", pick.licence, pick.author]
      .filter(Boolean)
      .join(" · ");
    entries.push({ name, slug, file, alt, source, title: pick.title });
    if (i < plants.length - 1) await sleep(SLEEP_MS);
  }

  writeFileSync(OUT_MANIFEST, JSON.stringify(entries, null, 2) + "\n");
  writeFileSync(OUT_MISSING, missing.join("\n") + (missing.length ? "\n" : ""));
  console.log(`done: ${entries.length} matched, ${missing.length} missing, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
