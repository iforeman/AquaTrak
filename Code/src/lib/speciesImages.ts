import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { settingsRepo } from "./repos/settings";
import manifestJson from "../data/vendor/speciesImages.json";
import aquadexJson from "../data/aquadex/invertebrateImages.json";
import { speciesImagesRepo } from "./repos/speciesImages";

export type SpeciesImageEntry = {
  slug: string;
  file: string;
  thumb: string | null;
  alt: string;
  source: string;
};

export const imageManifest: SpeciesImageEntry[] = [
  ...(manifestJson as SpeciesImageEntry[]),
  ...(aquadexJson as SpeciesImageEntry[]),
];

export function imagePath(dir: string, file: string): string {
  return `${dir}/${file}`;
}

let manifestPromise: Promise<SpeciesImageEntry[]> | null = null;

async function loadManifest(): Promise<SpeciesImageEntry[]> {
  if (!manifestPromise) {
    manifestPromise = Promise.resolve(imageManifest);
  }
  return manifestPromise;
}

let installing: Promise<void> | null = null;

export function ensureSpeciesImages(): Promise<void> {
  return (installing ??= installSpeciesImages());
}

async function installSpeciesImages(): Promise<void> {
  const dir = await invoke<string>("install_species_images");
  await settingsRepo.set("images:dir", dir);

  const manifest = await loadManifest();
  if ((await settingsRepo.get("images:count", "0")) === String(manifest.length)) return;
  const count = await speciesImagesRepo.syncFromManifest(manifest);
  await settingsRepo.set("images:count", String(count));
}

export async function speciesImageSrc(slug: string, size: "full" | "thumb" = "full"): Promise<string | null> {
  await ensureSpeciesImages().catch(() => {}); // failure is logged by App.tsx; fall back to whatever is installed
  const row = await speciesImagesRepo.get(slug);
  if (!row) return null;

  const dirRaw = await settingsRepo.get("images:dir", "");
  if (!dirRaw) return null;

  const file = size === "thumb" ? (row.thumb ?? row.file) : row.file;
  if (!file) return null;

  return convertFileSrc(imagePath(dirRaw, file));
}
