import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { appDataDir } from "@tauri-apps/api/path";

export type TankPhotoMeta = {
  tank_id: string;
  event_type: string;
  title: string;
  occurred_at: string;
  ext: string;
  note?: string;
};

export function photoMeta(meta: TankPhotoMeta): string {
  return encodeURIComponent(JSON.stringify(meta));
}

export async function addPhotoEvent(meta: TankPhotoMeta, file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  return invoke<string>("add_photo_event", new Uint8Array(buf), {
    headers: { "x-meta": photoMeta(meta) },
  });
}

export async function photoSrc(rel: string): Promise<string> {
  return convertFileSrc(`${await appDataDir()}/${rel}`);
}
