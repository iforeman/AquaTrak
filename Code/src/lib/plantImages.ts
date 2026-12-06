import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import manifest from "../data/vendor/plantImages.json";

export type PlantImageEntry = {
  name: string;
  slug: string;
  file: string;
  alt: string;
  source: string;
};

export function plantEntry(name: string): PlantImageEntry | undefined {
  return (manifest as PlantImageEntry[]).find((e) => e.name === name);
}

let installPromise: Promise<string> | null = null;

export async function plantImageSrc(name: string): Promise<string | null> {
  const entry = plantEntry(name);
  if (!entry) return null;

  if (!installPromise) {
    installPromise = invoke<string>("install_plant_images").catch((e) => {
      installPromise = null; // let the next lookup retry
      throw e;
    });
  }
  const dir = await installPromise;
  return convertFileSrc(`${dir}/${entry.file}`);
}
