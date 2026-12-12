import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { applyCorrections } from "./vendor-corrections.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AQ_SRC =
  process.env.AQ_SRC ||
  "/Volumes/Ians_Data-Fast_Disk/Users/Ian_Ext/Local-Project/superceeded/appaquatic-aquatrak/source/app-aquatic.com";
const OUT = path.resolve(HERE, "../src/data/vendor");

const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const slugify = (s) =>
  String(s || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function resolveFile(dir, prefix, opt = {}) {
  const entries = fs
    .readdirSync(path.join(AQ_SRC, dir))
    .filter((f) => f.startsWith(prefix));
  if (!entries.length) throw new Error(`no file starting '${prefix}' in ${dir}`);
  let pick;
  if (opt.exact) {
    pick = entries.find((f) => f === opt.exact);
    if (!pick)
      throw new Error(
        `exact '${opt.exact}' not found in ${dir} (have: ${entries.join(", ")})`
      );
  } else if (opt.prefer) {
    pick = entries.find((f) => f.includes(opt.prefer)) || entries[0];
  } else {
    pick = entries[0];
  }
  return path.join(AQ_SRC, dir, pick);
}

function loadGlobal(file, name) {
  const win = {};
  const w = { window: win, console };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), w, { filename: file });
  for (const cand of [win[name], w[name], w.window && w.window[name]]) {
    if (cand !== undefined) return cand;
  }
  throw new Error(`global ${name} not found in ${path.basename(file)}`);
}

const stocking = loadGlobal(
  resolveFile("assets/data", "stocking-data", { exact: "stocking-data.js" }),
  "STOCKING_DATA"
);
const COMPAT = loadGlobal(
  resolveFile("assets/data", "compat-species"),
  "COMPAT_SPECIES"
);
const FISH_DB = loadGlobal(resolveFile("data", "fish_database"), "FISH_DATABASE");
const SLUGMAP = loadGlobal(
  resolveFile("data", "species_slug_map", { prefer: "links" }),
  "SPECIES_SLUG_MAP"
);
const META = loadGlobal(
  resolveFile("assets/data", "species-metadata", {
    exact: "species-metadata.js",
  }),
  "SPECIES_METADATA"
);
const SETUPS = loadGlobal(
  resolveFile("assets/data", "tank-setups"),
  "TANK_SETUPS"
);

const compatByNorm = Object.fromEntries(
  COMPAT.map((c) => [norm(c.species), c])
);
const smByNorm = Object.fromEntries(
  Object.entries(SLUGMAP).map(([k, v]) => [norm(k), v])
);
const fdByName = Object.fromEntries(FISH_DB.map((f) => [norm(f.name), f]));
const fdBySci = Object.fromEntries(FISH_DB.map((f) => [norm(f.scientific_name), f]));

const JOKES = new Set([norm("Great White Shark")]);

function camelKey(key) {
  return key
    .replace(/^_/, "")
    .replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function snakeKey(key) {
  return key.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
}
function snakeObject(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[snakeKey(k)] =
      v && typeof v === "object" && !Array.isArray(v)
        ? snakeObject(v)
        : Array.isArray(v)
          ? v.map((x) => (x && typeof x === "object" && !Array.isArray(x) ? snakeObject(x) : x))
          : v;
  }
  return out;
}
function round1(n) {
  return Math.round(n * 10) / 10;
}

const ALLOW_FLAGS = [
  "allow_shrimp",
  "allow_small_schooling",
  "allow_dwarf_cichlids",
  "allow_large_cichlids",
  "allow_predators",
];
function normTank(raw) {
  const t = snakeObject(raw);
  t.imperial_gallons =
    typeof t.litres === "number" ? Math.round((t.litres / 4.54609) * 100) / 100 : 0;
  for (const flag of ALLOW_FLAGS) {
    t[flag] = Boolean(t[flag]) ? 1 : 0;
  }
  if (t.width_cm === undefined || Number.isNaN(t.width_cm)) {
    t.width_cm =
      typeof t.footprint_cm2 === "number" && typeof t.depth_cm === "number" && t.depth_cm
        ? round1(t.footprint_cm2 / t.depth_cm)
        : 0;
  }
  return { ...t, source: "app-aquatic.com scrape" };
}
const tanks = stocking.tanks.map(normTank);

function overlayFd(base, fd) {
  if (!fd) return base;
  const out = { ...base };
  const conflicts = {};
  for (const k of Object.keys(fd)) {
    const ck = camelKey(k);
    if (!(ck in out)) out[ck] = fd[k];
    else if (JSON.stringify(out[ck]) !== JSON.stringify(fd[k])) conflicts[ck] = fd[k];
  }
  if (Object.keys(conflicts).length) out.conflicts = conflicts;
  return out;
}

const isJoke = (rec) =>
  JOKES.has(norm(rec.species)) || JOKES.has(norm(rec.name));

const fish = stocking.fish.map((f) => {
  const rec = overlayFd({ ...f }, fdByName[norm(f.species)] || fdBySci[norm(f.scientificName)]);
  const compat = compatByNorm[norm(f.species)];
  if (compat) {
    rec.slug = compat.slug;
    rec.body = compat.body;
    rec.warn = compat.warn;
  }
  if (!rec.slug) {
    rec.slug =
      smByNorm[norm(f.species)] ||
      smByNorm[norm(f.scientificName)] ||
      slugify(f.species);
  }
  rec.source = "app-aquatic.com scrape";
  rec.isJoke = isJoke(rec);
  return rec;
});

function cleanText(s) {
  return String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#0?39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/\s+/g, " ")
    .trim();
}

function parsePage(html) {
  const mainM = html.match(/<main[\s\S]*?<\/main>/i);
  if (!mainM) return { sections: [], faq: [] };
  let inner = mainM[0].replace(/^<main[^>]*>/i, "").replace(/<\/main>$/i, "");

  let faq = [];
  const faqSec = inner.match(
    /<section class="species-faq"[\s\S]*?<\/section>/i
  );
  if (faqSec) {
    faq = [...faqSec[0].matchAll(/<div class="species-faq-item"[\s\S]*?<\/div>/gi)]
      .map((d) => {
        const q = cleanText(
          d[0].match(/<h3 class="species-faq-q">[\s\S]*?<\/h3>/i)?.[0] || ""
        );
        const a = cleanText(
          d[0].match(/<p class="species-faq-a">[\s\S]*?<\/p>/i)?.[0] || ""
        );
        return { q, a };
      })
      .filter((f) => f.q || f.a);
    inner = inner.replace(faqSec[0], "");
  }

  const h2 = [...inner.matchAll(/<h2[^>]*>/gi)].map((m) => m.index);
  const sections = [];
  for (let i = 0; i < h2.length; i++) {
    const start = h2[i];
    const end = i + 1 < h2.length ? h2[i + 1] : inner.length;
    const seg = inner.slice(start, end);
    const heading = cleanText(
      seg.match(/<h2[^>]*>[\s\S]*?<\/h2>/i)?.[0] || ""
    );
    let body = seg.replace(/<h2[^>]*>[\s\S]*?<\/h2>/i, "");
    const paragraphs = [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => cleanText(m[1]))
      .filter(Boolean);
    const items = [];
    for (const lm of body.matchAll(/<(ul|ol)\b([^>]*?)([\s\S]*?)<\/\1>/gi)) {
      const cls = /class="([^"]*)"/.exec(lm[2])?.[1] || "";
      if (/breadcrumb-list|origin-legend/.test(cls)) continue;
      for (const li of lm[3].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
        const t = cleanText(li[1]);
        if (t) items.push(t);
      }
    }
    if (heading || paragraphs.length || items.length) {
      sections.push({ heading, paragraphs, items });
    }
  }
  return { sections, faq };
}

function buildSpeciesPages() {
  const pages = {};
  const seen = new Set();
  for (const f of fish) {
    const slug = f.slug;
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const file = path.join(AQ_SRC, "species", slug, "index.html");
    if (!fs.existsSync(file)) continue; // slot-less slug (e.g. golden-topminnow): no entry
    pages[slug] = parsePage(fs.readFileSync(file, "utf8"));
  }
  return pages;
}

const speciesPages = buildSpeciesPages();

function parseGuide(html) {
  const main = html.match(/<main[\s\S]*?<\/main>/i);
  const body = main
    ? main[0].replace(/^<main[^>]*>/i, "").replace(/<\/main>$/i, "")
    : html;
  const heads = [...body.matchAll(/<h2 class="tank-sos-subhead"[^>]*>([\s\S]*?)<\/h2>/gi)].map(
    (m) => ({ start: m.index, end: m.index + m[0].length, heading: cleanText(m[1]) })
  );
  const sections = [];
  for (let i = 0; i < heads.length; i++) {
    const seg = body.slice(heads[i].end, i + 1 < heads.length ? heads[i + 1].start : body.length);
    const paragraphs = [...seg.matchAll(/<p class="tank-sos-p"[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => cleanText(m[1]))
      .filter(Boolean);
    const items = [];
    for (const lm of seg.matchAll(/<(?:ol|ul) class="tank-sos-steps"[^>]*>([\s\S]*?)<\/(?:ol|ul)>/gi)) {
      for (const li of lm[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
        const t = cleanText(li[1]);
        if (t) items.push(t);
      }
    }
    sections.push({ heading: heads[i].heading, paragraphs, items });
  }
  return sections;
}

const TREATMENT_RE = /(salt[-\s]?(?:bath|soak|dip)|aquarium[-\s]?salt|antibiotic|antibacterial|medicat)/i;
const AMOUNT_RE =
  /\d+(?:\.\d+)?\s*(?:g\b|grams?|mg|ml|tsp|teaspoons?|tbsp|tablespoons?|ppt|%|per\s+(?:litre|liter|gallon))/i;
const REVIEW_NOTE = "This treatment is given without an exact dose.";
const needsReview = (r) =>
  [...(r.steps || []), r.followup].some(
    (t) => t && TREATMENT_RE.test(t) && !/^(don.t|do not|never)\b/i.test(t) && !AMOUNT_RE.test(t)
  );

const decodeAll = (v) =>
  typeof v === "string"
    ? cleanText(v)
    : Array.isArray(v)
      ? v.map(decodeAll)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decodeAll(x)]))
        : v;

function buildSos(dir) {
  const html = fs.readFileSync(path.join(AQ_SRC, dir, "index.html"), "utf8");
  const m = html.match(/<script[^>]*id="tank-sos-bundle"[^>]*>([\s\S]*?)<\/script>/i);
  if (!m) throw new Error(`no tank-sos-bundle script in ${dir}/index.html`);
  const { flow, results } = decodeAll(JSON.parse(m[1]));
  const start = flow.start ? "start" : Object.keys(flow)[0];
  for (const [slug, r] of Object.entries(results)) {
    const page = path.join(AQ_SRC, dir, slug, "index.html");
    const guide = fs.existsSync(page) ? parseGuide(fs.readFileSync(page, "utf8")) : [];
    const reviewNote = needsReview(r) ? REVIEW_NOTE : undefined;
    results[slug] = { ...r, guide, ...(reviewNote ? { reviewNote } : {}) };
  }
  return { start, flow, results };
}

const sosTank = buildSos("tank-sos");
const sosAxolotl = buildSos("axolotl-sos");

function parseAlgaeSections(html) {
  const mainM = html.match(/<main[\s\S]*?<\/main>/i);
  const body = mainM
    ? mainM[0].replace(/^<main[^>]*>/i, "").replace(/<\/main>$/i, "")
    : html.match(/<article[\s\S]*?<\/article>/i)?.[0] || html;
  const h2 = [...body.matchAll(/<h2[^>]*>/gi)].map((m) => m.index);
  const sections = [];
  for (let i = 0; i < h2.length; i++) {
    const start = h2[i];
    const end = i + 1 < h2.length ? h2[i + 1] : body.length;
    const seg = body.slice(start, end);
    const heading = cleanText(seg.match(/<h2[^>]*>[\s\S]*?<\/h2>/i)?.[0] || "");
    const sub = seg.replace(/<h2[^>]*>[\s\S]*?<\/h2>/i, "");
    const paragraphs = [...sub.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => cleanText(m[1]))
      .filter((t) => t && !/^All guides\b/.test(t));
    const items = [];
    for (const lm of sub.matchAll(/<(ul|ol)\b([^>]*?)([\s\S]*?)<\/\1>/gi)) {
      const cls = /class="([^"]*)"/.exec(lm[2])?.[1] || "";
      if (/breadcrumb-list|origin-legend/.test(cls)) continue;
      for (const li of lm[3].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
        const t = cleanText(li[1]);
        if (t) items.push(t);
      }
    }
    const rows = [];
    for (const tm of sub.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
      for (const tr of tm[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const cells = [...tr[1].matchAll(/<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi)]
          .map((c) => cleanText(c[1]))
          .filter(Boolean);
        if (cells.length) rows.push(cells);
      }
    }
    if (heading || paragraphs.length || items.length || rows.length) {
      sections.push({ heading, paragraphs, items, rows });
    }
  }
  return sections;
}

const ALGAE_TYPE_STEMS = [
  "guide-black-beard-algae",
  "guide-blue-green-algae-fish-tank",
  "guide-brown-algae",
  "guide-diatoms-brown-algae-aquarium",
  "guide-cladophora-algae",
  "guide-fuzz-algae-aquarium",
  "guide-green-spot-algae",
  "guide-hair-algae-aquarium",
  "guide-staghorn-algae",
  ...fs
    .readdirSync(AQ_SRC)
    .filter((f) => /^guide-.*green-water.*\.html$/i.test(f))
    .map((f) => f.replace(/\.html$/i, ""))
    .sort(),
].filter((v, i, a) => a.indexOf(v) === i);

const slugFor = (stem) => stem.replace(/^guide-/, "");

const NOT_SURE = "not-sure";
function buildAlgaeTree(html, types, hubSections) {
  const typeBySlug = Object.fromEntries(types.map((t) => [t.slug, t]));
  const heads = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)];
  let seg = "";
  for (const h of heads) {
    if (!/decision tree/i.test(cleanText(h[1]))) continue;
    const after = h.index + h[0].length;
    const next = html.indexOf("<h2", after);
    seg = html.slice(after, next < 0 ? undefined : next);
    break;
  }
  const qs = [];
  for (const lm of [...seg.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]) {
    const link = lm[1].match(/href="(guide-[^"]+\.html)"/i);
    if (!link) continue;
    const slug = link[1].replace(/^guide-/, "").replace(/\.html$/i, "");
    if (!typeBySlug[slug]) continue;
    const text = cleanText(
      lm[1].match(/<strong[^>]*>([\s\S]*?)<\/strong>/i)?.[1] || lm[1]
    );
    qs.push({ text, slug });
  }
  const flow = {};
  const results = {};
  qs.forEach((q, i) => {
    const id = `q${i + 1}`;
    flow[id] = {
      type: "question",
      text: q.text,
      options: [
        { label: "Yes", result: q.slug },
        i + 1 < qs.length ? { label: "No", next: `q${i + 2}` } : { label: "No", result: NOT_SURE },
      ],
    };
    results[q.slug] = minimalResult(typeBySlug[q.slug]);
  });
  if (qs.length) {
    results[NOT_SURE] = minimalResult({
      title: "Not sure yet: run the field tests",
      sections: hubSections.filter((s) => /field tests|misidentification|look like algae/i.test(s.heading)),
    });
  }
  return { start: qs.length ? "q1" : "", flow, results };
}

const minimalResult = (type) => ({
  verdict: type.title,
  steps: [],
  not_do: [],
  confidence: "",
  why: "",
  followup: "",
  guide: type.sections,
});

function buildAlgae() {
  const hubHtml = fs.readFileSync(
    path.join(AQ_SRC, "guide-algae-identification.html"),
    "utf8"
  );
  const types = ALGAE_TYPE_STEMS.map((stem) => {
    const html = fs.readFileSync(path.join(AQ_SRC, `${stem}.html`), "utf8");
    const title = cleanText(
      html.match(/<h1 class="section-title"[\s\S]*?>([\s\S]*?)<\/h1>/i)?.[1] || stem
    );
    return {
      slug: slugFor(stem),
      title,
      sections: parseAlgaeSections(html),
    };
  });
  const hubSections = parseAlgaeSections(hubHtml);
  const tree = buildAlgaeTree(hubHtml, types, hubSections);
  return {
    source: "app-aquatic.com scrape",
    hub: { sections: hubSections },
    types,
    tree,
  };
}

const algae = buildAlgae();

const RES_DIR = path.resolve(HERE, "../src-tauri/resources/species-images");
const CARE_DIR = path.join(AQ_SRC, "assets/fish/care");

const fishBySlug = {};
for (const f of fish) if (f.slug && !fishBySlug[f.slug]) fishBySlug[f.slug] = f;

const careBySlug = {};
for (const f of fs.readdirSync(CARE_DIR)) {
  if (!f.endsWith(".webp")) continue;
  const m = f.match(/^([a-z0-9_-]+)-care-guide(-480)?(\﹖v=\d+-cutout)?\.webp$/);
  if (!m) continue;
  const slug = m[1];
  const slot = careBySlug[slug] ?? (careBySlug[slug] = { fullV: null, full: null, thumbV: null, thumb: null });
  slot[m[2] === "-480" ? (m[3] != null ? "thumbV" : "thumb") : m[3] != null ? "fullV" : "full"] = f;
}

const MISSING_SRC =
  process.env.MISSING_SRC ||
  "/Volumes/Ians_Data-Fast_Disk/Users/Ian_Ext/Local-Project/rework-Aquadex/source/App-Aquatic/missing-image";

fs.mkdirSync(RES_DIR, { recursive: true });
const speciesImages = [];
const withVendor = new Set();
for (const [name, slug] of Object.entries(SLUGMAP)) {
  const slot = careBySlug[slug];
  if (!slot) continue;
  const full = slot.fullV || slot.full;
  if (!full) continue; // skip slugs with no full image
  const thumb = slot.thumbV || slot.thumb; // may be null
  fs.copyFileSync(path.join(CARE_DIR, full), path.join(RES_DIR, `${slug}.webp`));
  let thumbF = null;
  if (thumb) {
    fs.copyFileSync(path.join(CARE_DIR, thumb), path.join(RES_DIR, `${slug}-480.webp`));
    thumbF = `${slug}-480.webp`;
  }
  const rec = fishBySlug[slug];
  const common = rec ? rec.species : name;
  const sci = rec?.scientificName ?? "";
  speciesImages.push({
    slug,
    file: `${slug}.webp`,
    thumb: thumbF,
    alt: sci ? `${common} (${sci})` : common,
    source: "app-aquatic.com scrape",
  });
  withVendor.add(slug);
}

let backfilled = 0;
const CREDITS_FILE = path.join(MISSING_SRC, "credits.json");
if (fs.existsSync(CREDITS_FILE)) {
  const credits = JSON.parse(fs.readFileSync(CREDITS_FILE, "utf8"));
  const credBySlug = Object.fromEntries(credits.map((c) => [c.slug, c]));
  for (const [name, slug] of Object.entries(SLUGMAP)) {
    if (withVendor.has(slug)) continue; // a vendor image already won
    const c = credBySlug[slug];
    if (!c) continue; // no credit record -> stays imageless
    const fullSrc = path.join(MISSING_SRC, `${slug}.webp`);
    if (!fs.existsSync(fullSrc)) continue;
    fs.copyFileSync(fullSrc, path.join(RES_DIR, `${slug}.webp`));
    let thumbF = null;
    const thumbSrc = path.join(MISSING_SRC, `${slug}-480.webp`);
    if (fs.existsSync(thumbSrc)) {
      fs.copyFileSync(thumbSrc, path.join(RES_DIR, `${slug}-480.webp`));
      thumbF = `${slug}-480.webp`; // copy (not move): MISSING_SRC is preserved
    }
    const rec = fishBySlug[slug];
    const common = rec ? rec.species : name;
    const sci = rec?.scientificName ?? "";
    const author = c.author || "unknown";
    speciesImages.push({
      slug,
      file: `${slug}.webp`,
      thumb: thumbF,
      alt: sci ? `${common} (${sci})` : common,
      source: `Wikimedia Commons · ${c.license} · ${author}`,
    });
    withVendor.add(slug);
    backfilled++;
  }
}
speciesImages.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));

fs.mkdirSync(OUT, { recursive: true });
const write = (name, obj) =>   // our corrections (vendor-corrections.mjs) survive every re-import
  fs.writeFileSync(path.join(OUT, name), JSON.stringify(applyCorrections(name, obj), null, 2) + "\n");

write("fish.json", fish);
write("plants.json", stocking.plants);
write("tanks.json", tanks);
write("setups.json", SETUPS);
write("slugMap.json", SLUGMAP);
write("speciesMeta.json", META);
write("speciesPages.json", speciesPages);
write("speciesImages.json", speciesImages);
write("sos-tank.json", sosTank);
write("sos-axolotl.json", sosAxolotl);
write("algae.json", algae);
write("manifest.json", {
  counts: {
    fish: fish.length,
    plants: stocking.plants.length,
    tanks: stocking.tanks.length,
    setups: SETUPS.length,
    slugMap: Object.keys(SLUGMAP).length,
    speciesPages: Object.keys(speciesPages).length,
    speciesImages: speciesImages.length,
    "sos-tank": {
      questions: Object.keys(sosTank.flow).length,
      results: Object.keys(sosTank.results).length,
    },
    "sos-axolotl": {
      questions: Object.keys(sosAxolotl.flow).length,
      results: Object.keys(sosAxolotl.results).length,
    },
    algae: {
      hubSections: algae.hub.sections.length,
      types: algae.types.length,
      treeResults: Object.keys(algae.tree.results).length,
    },
  },
  generatedAt: new Date().toISOString(),
  AQ_SRC,
});

console.log(
  JSON.stringify(
    {
      fish: fish.length,
      jokes: fish.filter((f) => f.isJoke).length,
      plants: stocking.plants.length,
      tanks: stocking.tanks.length,
      setups: SETUPS.length,
      slugMap: Object.keys(SLUGMAP).length,
      speciesPages: Object.keys(speciesPages).length,
      images: speciesImages.length,
      "sos-tank": { q: Object.keys(sosTank.flow).length, r: Object.keys(sosTank.results).length },
      "sos-axolotl": { q: Object.keys(sosAxolotl.flow).length, r: Object.keys(sosAxolotl.results).length },
      algae: {
        h: algae.hub.sections.length,
        t: algae.types.length,
        tree: Object.keys(algae.tree.results).length,
      },
      backfilled,
      outDir: OUT,
    },
    null,
    2
  )
);
