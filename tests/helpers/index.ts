// Integration test helpers: temp SQLite DB, setup with the small airports file, demo data, request helpers.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeDb, getSqlite } from "@/lib/db/client";
import { runSetup } from "@/lib/setup/run";
import { seedDemoFlights } from "@/lib/services/seed-service";

/** "Today" for every integration test (SRS §5.1: from 16/11/2026). */
export const TEST_TODAY = "2026-11-16";
export const TOMORROW = "2026-11-17";
export const SMALL_AIRPORTS = path.resolve(process.cwd(), "tests/fixtures/files/airports-small.csv");
export const FIXTURES = path.resolve(process.cwd(), "tests/fixtures/files");

let template: string | null = null;

function freshDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "flightlog-test-"));
}

export function testEnv(): void {
  process.env.FLIGHTLOG_LOG = "silent";
  process.env.FLIGHTLOG_TODAY = TEST_TODAY;
  process.env.FLIGHTLOG_ENV = "test";
  delete process.env.AIRPORTS_CSV_URL;
}

/**
 * Points DB_PATH at a fresh file in os.tmpdir().
 * With setup (default) the DB is a copy of one runSetup({ source: airports-small.csv }) made once per test file.
 */
export async function setupTestDb(opts: { setup?: boolean } = {}): Promise<string> {
  testEnv();
  closeDb();
  const file = path.join(freshDir(), "flightlog.db");
  if (opts.setup === false) {
    process.env.DB_PATH = file;
    return file;
  }
  if (!template || !fs.existsSync(template)) {
    const t = path.join(freshDir(), "template.db");
    process.env.DB_PATH = t;
    await runSetup({ source: SMALL_AIRPORTS });
    closeDb();
    template = t;
  }
  fs.copyFileSync(template, file);
  process.env.DB_PATH = file;
  return file;
}

/** Inserts F1..F8 (Bảng 30) and returns ref -> id. */
export function seedDemo(): Record<string, string> {
  return seedDemoFlights().ids;
}

export function countFlights(): number {
  return (getSqlite().prepare("SELECT COUNT(*) AS n FROM flights").get() as { n: number }).n;
}

export function countRows(table: "airports" | "aircraft_types" | "flights" | "settings"): number {
  return (getSqlite().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}

// ---------- requests ----------
export interface ReqInit {
  method?: string;
  json?: unknown;
  body?: BodyInit;
  headers?: Record<string, string>;
}

export function req(urlPath: string, init: ReqInit = {}): Request {
  const headers: Record<string, string> = { ...(init.headers ?? {}) };
  let body: BodyInit | undefined = init.body;
  if (init.json !== undefined) {
    body = JSON.stringify(init.json);
    headers["content-type"] = "application/json";
  }
  return new Request(`http://localhost${urlPath}`, { method: init.method ?? (body ? "POST" : "GET"), headers, body });
}

export function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

export interface JsonRes<T = unknown> {
  status: number;
  body: T;
  headers: Headers;
}

export async function read<T = unknown>(res: Response | Promise<Response>): Promise<JsonRes<T>> {
  const r = await res;
  const text = await r.text();
  return { status: r.status, body: (text ? JSON.parse(text) : null) as T, headers: r.headers };
}

/** multipart/form-data request with one field "file". */
export function uploadReq(urlPath: string, filename: string, content: string | Buffer, type = "text/plain"): Request {
  const fd = new FormData();
  const bytes = typeof content === "string" ? new TextEncoder().encode(content) : new Uint8Array(content);
  fd.append("file", new File([bytes], filename, { type }));
  return new Request(`http://localhost${urlPath}`, { method: "POST", body: fd });
}

export function fixture(name: string): Buffer {
  return fs.readFileSync(path.join(FIXTURES, name));
}

export interface ErrBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}
