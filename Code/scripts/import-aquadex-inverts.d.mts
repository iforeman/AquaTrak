export function sciKey(s: string | null | undefined): string;
export function nameKey(s: string | null | undefined): string;

export interface DedupKeys {
  sci: Set<string>;
  names: Set<string>;
}

export function buildKeys(fish: unknown): DedupKeys;

export interface InvertRow {
  commonName?: string;
  scientificName?: string;
  synonyms?: string[];
}

export function duplicateReason(row: InvertRow, keys: DedupKeys): string | null;

export interface WaterFlags {
  is_freshwater?: number;
  is_brackish?: number;
  is_marine?: number;
}

export function waterTypesOf(row: WaterFlags): string[];
export function resolveMediaUri(uri: string | null | undefined, repo: string, dbDir: string): string | null;
