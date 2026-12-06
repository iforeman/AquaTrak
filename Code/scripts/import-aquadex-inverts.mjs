export function sciKey(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/\b(?:var|cf|aff|colony)(?:\.|\b)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const NAME_NOISE = new Set(["shrimp", "snail", "crab", "crayfish", "prawn", "lobster"]);

export function nameKey(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((t) => t && !NAME_NOISE.has(t))
    .join(" ");
}

export function buildKeys(fish) {
  const sci = new Set();
  const names = new Set();
  for (const row of fish || []) {
    const sk = sciKey(row.scientificName);
    if (sk) sci.add(sk);
    const add = (v) => {
      if (v == null) return;
      const k = nameKey(v);
      if (k) names.add(k);
    };
    add(row.name);
    add(row.species);
    for (const v of Object.values(row.names || {})) add(v);
  }
  return { sci, names };
}

export function duplicateReason(row, keys) {
  const sk = sciKey(row.scientificName);
  if (sk && keys.sci.has(sk)) return "scientific name";
  for (const syn of row.synonyms || []) {
    const k = sciKey(syn);
    if (k && keys.sci.has(k)) return "synonym " + syn;
  }
  const ck = nameKey(row.commonName);
  if (ck && keys.names.has(ck)) return "common name";
  return null;
}

import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  copyFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const FISH = join(APP, "src/data/vendor/fish.json");
const OUT_DIR = join(APP, "src/data/aquadex");
const OUT_INVERTS = join(OUT_DIR, "invertebrates.json");
const OUT_IMAGES = join(OUT_DIR, "invertebrateImages.json");
const IMG_DEST = join(APP, "src-tauri/resources/species-images");
const REPORT = join(APP, "scripts/aquadex-inverts-report.md");
const DB =
  process.env.AQUADEX_DB ||
  join(homedir(), "Library/Application Support/com.ianforeman.aquadex/aquadex.db");
const REPO =
  process.env.AQUADEX_REPO ||
  "/Volumes/Ians_Data-Fast_Disk/Users/Ian_Ext/Local-Project/rework-Aquadex/Aquadex";
const DB_DIR = dirname(DB);

const uniq = (values) => {
  const seen = new Set();
  const out = [];
  for (const v of values || []) {
    const s = v == null ? "" : String(v).trim();
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out;
};

export function resolveMediaUri(uri, repo, dbDir) {
  if (!uri) return null;
  if (uri.startsWith("pack://")) return join(repo, "crates/aquadex-core/reference/media", uri.slice("pack://".length));
  if (uri.startsWith("user://")) return join(dbDir, "aquadex-media", uri.slice("user://".length));
  return null;
}

export function waterTypesOf(row) {
  const out = [];
  if (row.is_freshwater) out.push("Freshwater");
  if (row.is_brackish) out.push("Brackish");
  if (row.is_marine) out.push("Seawater");
  return out;
}

function readTexts(db, speciesId) {
  const texts = {};
  for (const t of db.prepare(`SELECT section, body_md FROM species_text WHERE species_id = ? AND lang = 'en' ORDER BY section`).all(speciesId)) {
    texts[t.section] = t.body_md;
  }
  return texts;
}

function readWaterProfile(db, speciesId) {
  return db
    .prepare(`SELECT * FROM species_water_profile WHERE species_id = ? AND is_primary = 1 LIMIT 1`)
    .get(speciesId) || null;
}

function readPrimaryMedia(db, speciesId) {
  return db
    .prepare(`SELECT * FROM species_media WHERE species_id = ? AND is_primary = 1 ORDER BY sort_order ASC, id ASC LIMIT 1`)
    .get(speciesId) || null;
}

function readNames(db, speciesId) {
  const rows = db.prepare(`SELECT name, name_type FROM species_name WHERE species_id = ? ORDER BY id ASC`).all(speciesId);
  const synonyms = uniq(rows.filter((r) => r.name_type === "synonym").map((r) => r.name));
  const otherNames = uniq(rows.filter((r) => r.name_type === "common" || r.name_type === "trade").map((r) => r.name));
  return { synonyms, otherNames };
}

function putImage(src, slug) {
  if (!src || !existsSync(src)) return { slug, file: slug + ".webp", ok: false, missing: true };
  const out = join(IMG_DEST, slug + ".webp");
  if (extname(src).toLowerCase() === ".webp") {
    copyFileSync(src, out);
    return { slug, file: slug + ".webp", ok: true, copied: true };
  }
  execFileSync("magick", [src, "-auto-orient", "-strip", "-quality", "90", "webp:" + out]);
  return { slug, file: slug + ".webp", ok: true, converted: true };
}

function main() {
  const db = new DatabaseSync(DB, { readOnly: true });

  const fish = JSON.parse(readFileSync(FISH, "utf8"));
  const keys = buildKeys(fish);
  const fishSlugs = new Set(fish.map((r) => r.slug).filter(Boolean));

  const rows = db
    .prepare(`SELECT * FROM v_invertebrate WHERE merged_into_id IS NULL ORDER BY common_name`)
    .all();

  const out = [];
  const images = [];
  const skips = [];
  let copied = 0,
    converted = 0,
    missing = 0;

  for (const r of rows) {
    const { synonyms, otherNames } = readNames(db, r.species_id);

    const reason = duplicateReason({ commonName: r.common_name, scientificName: r.scientific_name, synonyms }, keys);
    if (reason || fishSlugs.has(r.slug)) {
      skips.push({
        commonName: r.common_name,
        slug: r.slug,
        reason: reason || "slug already in fish.json",
      });
      continue;
    }

    const wp = readWaterProfile(db, r.species_id);
    const media = readPrimaryMedia(db, r.species_id);

    out.push({
      slug: r.slug,
      commonName: r.common_name,
      scientificName: r.scientific_name,
      family: r.family,
      order: r.order_name,
      className: r.class_name,
      waterTypes: waterTypesOf(r),
      phMin: wp ? wp.ph_min : null,
      phMax: wp ? wp.ph_max : null,
      tempMinC: wp ? wp.temp_min_c : null,
      tempMaxC: wp ? wp.temp_max_c : null,
      ghMin: wp ? wp.gh_min_dgh : null,
      ghMax: wp ? wp.gh_max_dgh : null,
      khMin: wp ? wp.kh_min_dkh : null,
      khMax: wp ? wp.kh_max_dkh : null,
      sgMin: wp ? wp.sg_min : null,
      sgMax: wp ? wp.sg_max : null,
      maxSizeCm: r.adult_size_max_cm,
      minTankL: r.min_tank_volume_l,
      difficulty: r.difficulty,
      temperament: r.temperament,
      diet: r.diet_type,
      groupMin: r.min_group_size,
      texts: readTexts(db, r.species_id),
      synonyms,
      otherNames,
    });

    if (media) {
      const res = putImage(resolveMediaUri(media.uri, REPO, DB_DIR), r.slug);
      if (res.copied) copied++;
      if (res.converted) converted++;
      if (res.missing) missing++;
      if (res.ok) {
        const source = ["AquaDex", media.licence, media.credit].filter(Boolean).join(" \u00b7 ");
        images.push({
          slug: r.slug,
          file: r.slug + ".webp",
          thumb: null,
          alt: `${r.common_name} (${r.scientific_name})`,
          source,
        });
      }
    }
  }

  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(IMG_DEST, { recursive: true });
  writeFileSync(OUT_INVERTS, JSON.stringify(out, null, 2) + "\n");
  writeFileSync(OUT_IMAGES, JSON.stringify(images, null, 2) + "\n");

  const byReason = {};
  for (const s of skips) {
    const key = s.reason.startsWith("synonym") ? "synonym match" : s.reason;
    byReason[key] = (byReason[key] || 0) + 1;
  }
  const report = [
    "# Aquadex invertebrate import",
    "",
    "## Counts",
    `- Unmerged invertebrate rows: ${rows.length}`,
    `- Imported: ${out.length}`,
    `- Skipped: ${skips.length}`,
    ...Object.entries(byReason).map(([k, n]) => `  - ${k}: ${n}`),
    `- Images copied: ${copied}`,
    `- Images converted: ${converted}`,
    `- Images missing: ${missing}`,
    "",
    "## Skipped",
    ...skips.map((s) => `- ${s.commonName} (\`${s.slug}\`) \u2014 ${s.reason}`),
    "",
  ].join("\n");
  writeFileSync(REPORT, report);

  console.log(
    `${rows.length} rows, ${out.length} imported, ${skips.length} skipped ` +
      `(dup ${skips.filter((s) => s.reason !== "slug already in fish.json").length}, ` +
      `slug ${skips.filter((s) => s.reason === "slug already in fish.json").length}); ` +
      `images: ${copied} copied, ${converted} converted, ${missing} missing`,
  );
  db.close();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
