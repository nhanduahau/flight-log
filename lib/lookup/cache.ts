// lookup_cache access (BR-05, Bảng 18). Local tickets are never copied into this cache.
import { and, inArray, isNotNull, lte } from "drizzle-orm";
import { getDb } from "../db/client";
import { lookupCache } from "../db/schema";
import { NOT_FOUND_TTL_HOURS } from "../rules/constants";
import type { Provider } from "./types";

export type CacheSource = Provider["name"] | "all";

export function cacheKey(source: CacheSource, normalized: string, date: string): string {
  return `${source}:${normalized}:${date}`;
}

function keysFor(normalized: string, date: string): string[] {
  return (["aerodatabox", "adsbdb", "all"] as const).map((s) => cacheKey(s, normalized, date));
}

export interface CachedState {
  /** Found rows by provider, raw payload already parsed. */
  found: Partial<Record<Provider["name"], unknown>>;
  notFound: Set<CacheSource>;
}

/** Deletes rows of this number and date whose expires_at has passed (Bảng 18 "Hết hạn"). */
export function purgeExpired(normalized: string, date: string, now: Date): void {
  getDb()
    .delete(lookupCache)
    .where(
      and(
        inArray(lookupCache.key, keysFor(normalized, date)),
        isNotNull(lookupCache.expires_at),
        lte(lookupCache.expires_at, now.toISOString()),
      ),
    )
    .run();
}

export function readCache(normalized: string, date: string): CachedState {
  const rows = getDb().select().from(lookupCache).where(inArray(lookupCache.key, keysFor(normalized, date))).all();
  const state: CachedState = { found: {}, notFound: new Set() };
  for (const r of rows) {
    const source = r.key.slice(0, r.key.indexOf(":"));
    if (source !== "all" && source !== "adsbdb" && source !== "aerodatabox") continue;
    if (r.status === "not_found") state.notFound.add(source);
    // Old undated routes were cached forever. They cannot establish the route on a specific day.
    if (source === "adsbdb" && !r.expires_at) {
      deleteKey(r.key);
      continue;
    }
    if (r.status === "found" && (source === "aerodatabox" || source === "adsbdb") && r.payload) {
      try {
        state.found[source] = JSON.parse(r.payload);
      } catch {
        deleteKey(r.key); // unreadable row: drop it and look up again
      }
    }
  }
  return state;
}

export function deleteKey(key: string): void {
  getDb().delete(lookupCache).where(inArray(lookupCache.key, [key])).run();
}

function upsert(row: typeof lookupCache.$inferInsert): void {
  getDb()
    .insert(lookupCache)
    .values(row)
    .onConflictDoUpdate({
      target: lookupCache.key,
      set: { status: row.status, payload: row.payload, fetched_at: row.fetched_at, expires_at: row.expires_at },
    })
    .run();
}

/** Callsigns change routes. Same-day and incomplete records may gain an aircraft assignment later. */
export function writeFound(
  source: Provider["name"], normalized: string, date: string, payload: unknown, now: Date, missingAircraft = false,
): void {
  const refresh = source === "adsbdb" || missingAircraft || date >= now.toISOString().slice(0, 10);
  upsert({
    key: cacheKey(source, normalized, date),
    status: "found",
    payload: JSON.stringify(payload),
    fetched_at: now.toISOString(),
    expires_at: refresh ? new Date(now.getTime() + 86_400_000).toISOString() : null,
  });
}

/** A miss without an API key must not block a later dated search with a key. */
export function writeNotFound(normalized: string, date: string, now: Date, source: CacheSource = "all"): void {
  upsert({
    key: cacheKey(source, normalized, date),
    status: "not_found",
    payload: null,
    fetched_at: now.toISOString(),
    expires_at: new Date(now.getTime() + NOT_FOUND_TTL_HOURS * 3_600_000).toISOString(),
  });
}
