import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeTestDb } from "../testdb";
import { setDbForTests, __resetDb } from "../db";
import { speciesImagesRepo } from "./speciesImages";
import manifest from "../../data/vendor/speciesImages.json";

beforeEach(() => setDbForTests(makeTestDb()));
afterEach(() => __resetDb());

describe("speciesImages repo (integration)", () => {
  it("syncFromManifest stamps + upserts every entry; get returns the 5 stored fields", async () => {
    const n = await speciesImagesRepo.syncFromManifest(
      manifest.map((m) => ({ ...m })),
    );

    expect(n).toBe(manifest.length);
    expect(await speciesImagesRepo.count()).toBe(manifest.length);

    const first = manifest[0]!;
    const row = await speciesImagesRepo.get(first.slug);
    expect(row).not.toBeNull();
    expect(row!.slug).toBe(first.slug);
    expect(row!.file).toBe(first.file);
    expect(row!.thumb).toBe(first.thumb ?? null);
    expect(row!.alt).toBe(first.alt);
    expect(row!.source).toBe(first.source);
    expect(row!.installed_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it("get returns null for an unknown slug on a fresh DB", async () => {
    expect(await speciesImagesRepo.count()).toBe(0);
    expect(await speciesImagesRepo.get("does-not-exist")).toBeNull();
  });

  it("insertOrReplace upserts by slug: same key updates, count stays 1", async () => {
    await speciesImagesRepo.insertOrReplace({
      slug: "neon-tetra",
      file: "neon-tetra.webp",
      thumb: "neon-tetra-480.webp",
      alt: "Neon Tetra",
      source: "app-aquatic.com scrape",
      installed_at: "2026-01-01T00:00:00.000Z",
    });
    await speciesImagesRepo.insertOrReplace({
      slug: "goldfish",
      file: "goldfish.webp",
      thumb: null,
      alt: "Goldfish",
      source: "app-aquatic.com scrape",
      installed_at: "2026-01-01T00:00:00.000Z",
    });
    expect(await speciesImagesRepo.count()).toBe(2);
    expect((await speciesImagesRepo.get("goldfish"))!.thumb).toBeNull();

    await speciesImagesRepo.insertOrReplace({
      slug: "neon-tetra",
      file: "neon-tetra.webp",
      thumb: null,
      alt: "Neon Tetra (Paracheirodon innesi)",
      source: "app-aquatic.com scrape",
      installed_at: "2026-02-02T00:00:00.000Z",
    });
    expect(await speciesImagesRepo.count()).toBe(2);
    const row = await speciesImagesRepo.get("neon-tetra");
    expect(row!.alt).toBe("Neon Tetra (Paracheirodon innesi)");
    expect(row!.thumb).toBeNull();
    expect(row!.installed_at).toBe("2026-02-02T00:00:00.000Z");
  });
});
