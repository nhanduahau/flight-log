// Single SQLite connection per process. Server-only.
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { foldText } from "../rules/text";

export type Db = BetterSQLite3Database<typeof schema>;

interface Handle {
  path: string;
  sqlite: Database.Database;
  db: Db;
}

const g = globalThis as unknown as { __flightlogDb?: Handle };

export function dbPath(): string {
  return path.resolve(process.cwd(), process.env.DB_PATH ?? "data/flightlog.db");
}

export function migrationsDir(): string {
  return path.resolve(process.cwd(), "drizzle");
}

/** True when the DB file exists. Does not create it. */
export function dbFileExists(): boolean {
  return fs.existsSync(dbPath());
}

function open(file: string): Handle {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  // fl_fold(text): lowercase, strip Vietnamese and other diacritics (BR-09, SR-F-26).
  sqlite.function("fl_fold", { deterministic: true }, (v: unknown) =>
    v === null || v === undefined ? null : foldText(String(v)),
  );
  return { path: file, sqlite, db: drizzle(sqlite, { schema }) };
}

/**
 * Returns the shared connection. Opens it (creating the file) on first use.
 * If DB_PATH changed since the last call (tests), reopens.
 */
export function getDb(): Db {
  return getHandle().db;
}

export function getSqlite(): Database.Database {
  return getHandle().sqlite;
}

function getHandle(): Handle {
  const file = dbPath();
  if (g.__flightlogDb && g.__flightlogDb.path === file) return g.__flightlogDb;
  closeDb();
  g.__flightlogDb = open(file);
  return g.__flightlogDb;
}

/** Applies pending Drizzle migrations. Never drops tables or rows (SR-F-01). */
export function runMigrations(): void {
  migrate(getDb(), { migrationsFolder: migrationsDir() });
}

export function closeDb(): void {
  if (g.__flightlogDb) {
    try {
      g.__flightlogDb.sqlite.close();
    } catch {
      // ignore
    }
    g.__flightlogDb = undefined;
  }
}

export { schema };
