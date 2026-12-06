import { getDb } from "../db";

export type SpeciesImage = {
  slug: string;
  file: string;
  thumb: string | null;
  alt: string;
  source: string;
  installed_at: string;
};

export type SpeciesImageManifest = Omit<SpeciesImage, "installed_at">;

export const speciesImagesRepo = {
  async insertOrReplace(row: SpeciesImage): Promise<void> {
    const db = await getDb();
    await db.execute(
      `INSERT OR REPLACE INTO species_images
        (slug, file, thumb, alt, source, installed_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [row.slug, row.file, row.thumb, row.alt, row.source, row.installed_at],
    );
  },

  async syncFromManifest(
    rows: SpeciesImageManifest[],
  ): Promise<number> {
    const installed_at = new Date().toISOString();
    for (const r of rows) {
      await this.insertOrReplace({ ...r, installed_at });
    }
    return rows.length;
  },

  async get(slug: string): Promise<SpeciesImage | null> {
    const db = await getDb();
    const [row] = await db.select<SpeciesImage[]>(
      "SELECT slug, file, thumb, alt, source, installed_at FROM species_images WHERE slug = $1",
      [slug],
    );
    return row ?? null;
  },

  async count(): Promise<number> {
    const db = await getDb();
    const [row] = await db.select<{ n: number }[]>(
      "SELECT COUNT(*) AS n FROM species_images",
    );
    return row?.n ?? 0;
  },
};
