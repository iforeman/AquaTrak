import Database from '@tauri-apps/plugin-sql';
import { invoke } from '@tauri-apps/api/core';

let db: Database | null = null;

const listeners = new Set<() => void>();

export function onDbChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyDbChange(): void {
  for (const l of [...listeners]) {
    try {
      l();
    } catch (e) {
      console.error('db change listener failed', e);
    }
  }
}

const WRAPPED = Symbol('dbChangeWrapped');

export function withChangeNotify(d: Database): Database {
  const w = d as unknown as Record<symbol, boolean> & { execute: Database['execute'] };
  if (w[WRAPPED]) return d;
  const original = d.execute.bind(d);
  w.execute = (async (...args: Parameters<Database['execute']>) => {
    const result = await original(...args);
    notifyDbChange();
    return result;
  }) as Database['execute'];
  w[WRAPPED] = true;
  return d;
}

export async function getDb(): Promise<Database> {
  if (db === null) {
    db = withChangeNotify(Database.get('sqlite:app_aquatic.db'));
  }
  return db;
}

export interface Stmt {
  sql: string;
  params?: unknown[];
}

type TxRunner = (stmts: Stmt[]) => Promise<void>;
let testTx: TxRunner | null = null;

export async function runTransaction(stmts: Stmt[]): Promise<void> {
  await getDb(); // the Rust side needs the plugin to have opened the database
  if (testTx) {
    await testTx(stmts);
  } else {
    await invoke('run_transaction', {
      statements: stmts.map((s) => ({ sql: s.sql, params: s.params ?? [] })),
    });
  }
  notifyDbChange();
}

export function setDbForTests(fakeDb: Database): void {
  db = fakeDb; // not wrapped: repo tests spy on fakeDb.execute itself
  testTx = (fakeDb as unknown as { runTransaction?: TxRunner }).runTransaction ?? null;
}

export function __resetDb(): void {
  db = null;
  testTx = null;
}

export { db as default };