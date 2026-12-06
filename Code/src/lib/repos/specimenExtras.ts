import { invoke } from "@tauri-apps/api/core";
import { getDb } from "../db";
import type { SpecimenEdits } from "../aquadex/specimenEdits";

export interface SpecimenPhoto {
  id: number;
  slug: string;
  photo_path: string;
  caption: string | null;
  created_at: string;
  sex: "male" | "female" | null; // 36-breed-01
}

export function specimenPhotoMeta(slug: string, caption: string | null, createdAt: string, sex: "male" | "female" | null = null): string {
  return encodeURIComponent(JSON.stringify({ slug, caption, created_at: createdAt, sex })); // 36-breed-01
}

export function parseEdits(json: string | null | undefined): SpecimenEdits {
  try {
    const v = JSON.parse(json ?? "");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as SpecimenEdits) : {};
  } catch {
    return {};
  }
}

export const specimenExtrasRepo = {
  async listPhotos(slug: string): Promise<SpecimenPhoto[]> {
    const db = await getDb();
    return db.select<SpecimenPhoto[]>("SELECT * FROM specimen_photos WHERE slug = $1 ORDER BY id", [slug]);
  },

  async addPhoto(slug: string, file: File, caption: string | null = null, sex: "male" | "female" | null = null): Promise<string> {
    const buf = await file.arrayBuffer();
    return invoke<string>("add_specimen_photo", new Uint8Array(buf), {
      headers: { "x-meta": specimenPhotoMeta(slug, caption, new Date().toISOString(), sex) },
    });
  },

  async removePhoto(id: number): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM specimen_photos WHERE id = $1", [id]);
  },

  async getEdits(slug: string): Promise<SpecimenEdits> {
    const db = await getDb();
    const rows = await db.select<{ fields_json: string }[]>("SELECT fields_json FROM specimen_edits WHERE slug = $1", [slug]);
    return parseEdits(rows[0]?.fields_json);
  },

  async saveEdits(slug: string, edits: SpecimenEdits): Promise<void> {
    const db = await getDb();
    if (!Object.keys(edits).length) {
      await db.execute("DELETE FROM specimen_edits WHERE slug = $1", [slug]);
      return;
    }
    await db.execute(
      "INSERT INTO specimen_edits (slug, fields_json, updated_at) VALUES ($1, $2, $3) " +
        "ON CONFLICT(slug) DO UPDATE SET fields_json = excluded.fields_json, updated_at = excluded.updated_at",
      [slug, JSON.stringify(edits), new Date().toISOString()],
    );
  },

  async clearEdits(slug: string): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM specimen_edits WHERE slug = $1", [slug]);
  },
};
