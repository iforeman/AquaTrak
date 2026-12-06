declare module "node:crypto";
declare module "node:fs";
declare module "node:os";
declare module "node:path";
declare module "node:sqlite" {
  export const DatabaseSync: any;
  export type DatabaseSync = any;
}
