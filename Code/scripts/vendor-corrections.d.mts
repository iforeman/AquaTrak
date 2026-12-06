export declare const CORRECTIONS: { file: string; keys?: string[]; from?: string | RegExp; to?: string; set?: Record<string, unknown> }[];
export declare function applyCorrections<T>(file: string, data: T): T;
