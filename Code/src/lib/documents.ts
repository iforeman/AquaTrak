import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { appDataDir } from "@tauri-apps/api/path";
import { resolveModel } from "./ai";

export const DOCUMENT_ACCEPT = "image/*,application/pdf";

export interface InvoiceDraft {
  supplier: string | null;
  number: string | null;
  issue_date: string | null;
  total: number | null;
  warranty_until: string | null;
}

export async function storeDocument(file: File): Promise<{ path: string; name: string }> {
  const path = await invoke<string>("store_document", new Uint8Array(await file.arrayBuffer()), {
    headers: { "x-name": encodeURIComponent(file.name) },
  });
  return { path, name: file.name };
}

export async function documentUrl(rel: string): Promise<string> {
  return convertFileSrc(`${await appDataDir()}/${rel}`);
}

export const isPdf = (path: string): boolean => /\.pdf$/i.test(path);

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function readInvoice(file: File): Promise<InvoiceDraft> {
  if (file.type === "application/pdf" || isPdf(file.name)) {
    throw new Error("Only a photo of an invoice can be read; enter a PDF's details by hand.");
  }
  const imageB64 = toBase64(new Uint8Array(await file.arrayBuffer()));
  const model = await resolveModel().catch((e: unknown) => {
    if (e instanceof Error && /need your OK/.test(e.message)) throw e;
    return null;
  });
  return invoke<InvoiceDraft>("read_invoice", { imageB64, model });
}
