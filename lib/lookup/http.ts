// Outbound GET for lookup providers (SR-F-09, SR-NF-14, Bảng 11 "Kiểm thử không gọi mạng thật").
// One log line per call: source, path, status or "timeout"/"network", ms. Never the key, never the payload.
import fs from "node:fs";
import path from "node:path";
import { lookupFixturesDir } from "../config";
import { log, logSourceCall } from "../log";
import { LOOKUP_TIMEOUT_MS } from "../rules/constants";
import type { ProviderName } from "../types";
import type { FixtureFile } from "./types";

export interface GetJsonRequest {
  source: ProviderName;
  url: string;
  /** File name (without .json) under {LOOKUP_FIXTURES_DIR}/{source}/ used instead of the network in tests. */
  fixtureKey: string;
  headers?: Record<string, string>;
  /** Defaults to LOOKUP_TIMEOUT_MS. */
  timeoutMs?: number;
}

export type HttpResult =
  | { kind: "response"; status: number; json: unknown; badJson: boolean }
  | { kind: "timeout" }
  | { kind: "network" };

/** Fixture file names: letters, digits, `_` and `-` only, so a key can never escape the folder. */
export function fixtureFileName(key: string): string {
  return `${key.replace(/[^A-Za-z0-9_-]/g, "_")}.json`;
}

function parseText(status: number, text: string): HttpResult {
  if (text.trim() === "") return { kind: "response", status, json: null, badJson: false };
  try {
    return { kind: "response", status, json: JSON.parse(text), badJson: false };
  } catch {
    return { kind: "response", status, json: null, badJson: true };
  }
}

function readFixture(dir: string, source: ProviderName, key: string): HttpResult {
  const file = path.join(dir, source, fixtureFileName(key));
  if (!fs.existsSync(file)) return { kind: "response", status: 404, json: null, badJson: false };
  const f = JSON.parse(fs.readFileSync(file, "utf8")) as FixtureFile;
  if (f.timeout) return { kind: "timeout" };
  if (f.network) return { kind: "network" };
  const status = f.status ?? 200;
  if (typeof f.raw === "string") return parseText(status, f.raw);
  return { kind: "response", status, json: f.body ?? null, badJson: false };
}

async function fetchReal(req: GetJsonRequest): Promise<HttpResult> {
  try {
    const res = await fetch(req.url, {
      method: "GET",
      headers: { Accept: "application/json", ...(req.headers ?? {}) },
      signal: AbortSignal.timeout(req.timeoutMs ?? LOOKUP_TIMEOUT_MS),
      cache: "no-store",
    });
    // Reading the body is inside the same timeout signal.
    const text = await res.text();
    return parseText(res.status, text);
  } catch (e) {
    const name = (e as { name?: string } | null)?.name;
    if (name === "TimeoutError" || name === "AbortError") return { kind: "timeout" };
    return { kind: "network" };
  }
}

/** GET a JSON resource (or its fixture in test env) and log the call. Never throws. */
export async function getJson(req: GetJsonRequest): Promise<HttpResult> {
  const started = performance.now();
  const dir = lookupFixturesDir();
  let result: HttpResult;
  if (dir) {
    try {
      result = readFixture(dir, req.source, req.fixtureKey);
    } catch {
      result = { kind: "network" }; // unreadable fixture file
    }
  } else {
    result = await fetchReal(req);
  }
  const pathname = new URL(req.url).pathname;
  logSourceCall(req.source, pathname, result.kind === "response" ? result.status : result.kind, performance.now() - started);
  if (result.kind === "response" && result.badJson) log.warn("source bad json", { source: req.source, path: pathname });
  return result;
}
