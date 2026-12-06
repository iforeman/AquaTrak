#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { spawnSync } from "node:child_process";

export const CAPTION = "CU Aquatics photo (local copy)";

export function relPath(sha256hex) {
  return `images/${sha256hex.slice(0, 2)}/${sha256hex.slice(2, 4)}/${sha256hex}.webp`;
}

export function placeByVariety(images) {
  const flat = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return images.flatMap((image) => {
    const app = image.app ?? [];
    if (app.length <= 1) return app.length ? [image] : [];
    const variety = flat(image.file.split("/").pop().split("__")[1] ?? "");
    const exact = app.filter((a) => flat(a.slug) === variety);
    const inside = app.filter((a) => variety.includes(flat(a.slug)));
    const pick = exact.length ? exact : inside.length === 1 ? inside : [];
    return pick.length ? [{ ...image, app: pick }] : [];
  });
}

export function planImport(images, hashes, known, existing) {
  const seen = new Set(existing);
  const plan = [];
  for (const image of images) {
    const hash = hashes.get(image.file);
    if (!hash) continue;
    const photo_path = relPath(hash);
    for (const { slug } of image.app ?? []) {
      const key = `${slug}|${photo_path}`;
      if (!known.has(slug) || seen.has(key)) continue;
      seen.add(key);
      plan.push({ slug, file: image.file, photo_path });
    }
  }
  return plan;
}

function hashImages(srcImages, images, known) {
  const hashes = new Map();
  let missing = 0;
  for (const image of images) {
    if (!(image.app ?? []).some((a) => known.has(a.slug))) continue;
    const path = join(srcImages, image.file);
    if (!existsSync(path)) missing++;
    else hashes.set(image.file, createHash("sha256").update(readFileSync(path)).digest("hex"));
  }
  return { hashes, missing };
}

function existingPhotos(db) {
  return new Set(db.prepare("SELECT slug, photo_path FROM specimen_photos").all().map((r) => `${r.slug}|${r.photo_path}`));
}

export function importPhotos({ db, appData, srcImages, images, known, now }) {
  const { hashes } = hashImages(srcImages, images, known);
  const all = planImport(images, hashes, known, new Set());
  const plan = planImport(images, hashes, known, existingPhotos(db));
  const insert = db.prepare("INSERT INTO specimen_photos (slug, photo_path, caption, created_at, sex) VALUES (?, ?, ?, ?, NULL)");
  for (const p of plan) {
    const target = join(appData, p.photo_path);
    if (!existsSync(target)) {
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, readFileSync(join(srcImages, p.file)));
    }
    insert.run(p.slug, p.photo_path, CAPTION, now);
  }
  return { added: plan.length, skipped: all.length - plan.length };
}

function knownSlugs(data) {
  const read = (f) => JSON.parse(readFileSync(join(data, f), "utf8"));
  const slugify = (name) => String(name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const plantSlugs = new Map(read("vendor/plantImages.json").map((e) => [e.name, e.slug]));
  return new Set([
    ...read("vendor/fish.json").filter((f) => !f.isJoke).map((f) => f.slug || slugify(f.name)),
    ...read("vendor/plants.json").map((p) => plantSlugs.get(p.name) || slugify(p.name)),
    ...read("aquadex/invertebrates.json").map((r) => r.slug),
  ]);
}

function appRunning() {
  return ["app", "AquaTrak"].some((name) => {
    const { status } = spawnSync("pgrep", ["-x", name]);
    if (status !== 0 && status !== 1) throw new Error("Could not check whether AquaTrak is running (pgrep failed).");
    return status === 0;
  });
}

function main(args) {
  let write = false;
  let dryRun = false;
  let appData = join(homedir(), "Library/Application Support/com.ian.aquatrak");
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--yes") write = true;
    else if (args[i] === "--dry-run") dryRun = true;
    else if (args[i] === "--app-data" && args[i + 1]) appData = resolve(args[++i]);
    else throw new Error(`Unknown option: ${args[i]} (use --dry-run, --yes or --app-data DIR)`);
  }
  write &&= !dryRun;
  if (write && appRunning()) throw new Error("AquaTrak is running. Quit it, then run this again.");

  const root = join(import.meta.dirname, "../../Support");
  const images = placeByVariety(JSON.parse(readFileSync(join(root, "research/cu-aquatics/images.json"), "utf8")));
  const srcImages = join(root, "cu-aquatics.local/images");
  if (!existsSync(srcImages)) throw new Error(`No photos folder: ${srcImages}`);
  const known = knownSlugs(join(import.meta.dirname, "../src/data"));
  const dbPath = join(appData, "app_aquatic.db");
  const hasDb = existsSync(dbPath);
  if (write && !hasDb) throw new Error(`No database at ${dbPath}. Open AquaTrak once, then run this again.`);

  const { hashes, missing } = hashImages(srcImages, images, known);
  const db = hasDb ? new DatabaseSync(dbPath, { readOnly: !write }) : null;
  try {
    const plan = planImport(images, hashes, known, db ? existingPhotos(db) : new Set());
    const species = new Set(plan.map((p) => p.slug)).size;
    const already = planImport(images, hashes, known, new Set()).length - plan.length;
    if (write) importPhotos({ db, appData, srcImages, images, known, now: new Date().toISOString() });
    const files = new Set(plan.map((p) => p.photo_path)).size; // one picture can belong to several species
    console.log(`${write ? "Added" : "Dry run: would add"} ${plan.length} photos for ${species} species (${files} different pictures).`);
    console.log(`Already there: ${already}. Listed files not found: ${missing}.`);
    console.log(`App data: ${appData}${hasDb ? "" : " (no database yet)"}`);
  } finally {
    db?.close();
  }
}

if (process.argv[1] && import.meta.filename === realpathSync(process.argv[1])) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
