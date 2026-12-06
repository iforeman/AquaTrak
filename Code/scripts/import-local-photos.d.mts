export interface PhotoDb {
  prepare(sql: string): { all(): unknown[]; run(...values: string[]): unknown };
}
export interface LocalImage {
  file: string;
  app: { slug: string }[];
}
export interface PlannedPhoto {
  slug: string;
  file: string;
  photo_path: string;
}

export const CAPTION: string;
export function relPath(sha256hex: string): string;
export function placeByVariety<T extends LocalImage>(images: T[]): T[];
export function planImport(images: LocalImage[], hashes: Map<string, string>, known: Set<string>, existing: Set<string>): PlannedPhoto[];
export function importPhotos(options: {
  db: PhotoDb;
  appData: string;
  srcImages: string;
  images: LocalImage[];
  known: Set<string>;
  now: string;
}): { added: number; skipped: number };
