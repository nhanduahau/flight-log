// LookupService (§4.7.2 Bảng 20, BR-03..BR-05, SR-F-06..SR-F-14). Server only.
import { aerodataboxKey } from "../config";
import { todayLocal } from "../clock";
import { MIN_DATE } from "../rules/constants";
import { normalizeFlightNumber } from "../rules/flight-number";
import type { LookupLeg, LookupResponse, LookupStatusResponse, ProviderName } from "../types";
import { adsbdb } from "./adsbdb";
import { aerodatabox } from "./aerodatabox";
import { deleteKey, cacheKey, purgeExpired, readCache, writeFound, writeNotFound } from "./cache";
import { FILLABLE_FIELDS, mapLegs } from "./mapper";
import { createDbRef } from "./ref";
import { lookupTickets } from "./tickets";
import type { LookupOutcome, Provider, RefData } from "./types";

/** Dated flights always take priority over undated route suggestions, even in cache. */
export const PROVIDERS: Provider[] = [aerodatabox, adsbdb];

export type DateError = "E-REQUIRED" | "E-DATE" | "E-FUTURE";

/** BR-01 date part: YYYY-MM-DD, a real calendar date, from MIN_DATE to today. */
export function checkLookupDate(date: string | null | undefined, today: string): DateError | null {
  const d = (date ?? "").trim();
  if (!d) return "E-REQUIRED";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) return "E-DATE";
  const [y, mo, da] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, da));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== da) return "E-DATE";
  if (d < MIN_DATE) return "E-DATE";
  if (d > today) return "E-FUTURE";
  return null;
}

export interface ResolvedOptions {
  today: string;
  ref: RefData;
  now: () => Date;
}

export function resolveOptions(opts: { today?: string; ref?: RefData; now?: () => Date }): ResolvedOptions {
  return { today: opts.today ?? todayLocal(), ref: opts.ref ?? createDbRef(), now: opts.now ?? (() => new Date()) };
}

function response(status: LookupResponse["status"], provider: ProviderName | null, fromCache: boolean, results: LookupLeg[]): LookupOutcome {
  return { ok: true, response: { status, provider, from_cache: fromCache, results } };
}

/** The ticket owns the route and times. Only fill missing aircraft on a unique matching leg. */
export function withTicketAircraft(ticket: LookupLeg, dated: LookupLeg[]): LookupLeg {
  if (ticket.aircraft_icao_type || !ticket.origin || !ticket.dest) return ticket;
  const matches = dated.filter((leg) =>
    leg.flight_number === ticket.flight_number &&
    leg.origin?.iata === ticket.origin?.iata &&
    leg.dest?.iata === ticket.dest?.iata &&
    (!ticket.registration || leg.registration === ticket.registration),
  );
  const candidates = matches.length > 1 ? matches.filter((leg) => leg.dep_time === ticket.dep_time) : matches;
  const match = candidates[0];
  if (candidates.length !== 1 || !match?.aircraft_icao_type) return ticket;
  const fields = new Set([...ticket.filled_fields, "aircraft_icao_type"]);
  if (match.registration) fields.add("registration");
  return {
    ...ticket,
    aircraft_icao_type: match.aircraft_icao_type,
    aircraft_name: match.aircraft_name,
    registration: match.registration ?? ticket.registration,
    filled_fields: FILLABLE_FIELDS.filter((f) => fields.has(f)),
  };
}

export async function runLookup(flightNumber: string, date: string, opts: ResolvedOptions): Promise<LookupOutcome> {
  // Step 1: validate. Nothing is called when input is wrong (SR-F-06).
  const raw = typeof flightNumber === "string" ? flightNumber.trim() : "";
  const parts = raw ? normalizeFlightNumber(raw) : null;
  const dateErr = checkLookupDate(typeof date === "string" ? date : null, opts.today);
  if (!parts) {
    const fields: Record<string, "E-FN" | "E-REQUIRED" | "E-DATE" | "E-FUTURE"> = { flight_number: raw ? "E-FN" : "E-REQUIRED" };
    if (dateErr) fields.date = dateErr;
    return { ok: false, code: raw ? "E-FN" : "E-VALID", fields };
  }
  if (dateErr) return { ok: false, code: "E-VALID", fields: { date: dateErr } };

  const fn = parts.normalized;
  const d = date.trim();
  const now = opts.now();

  const tickets = mapLegs(opts.ref, lookupTickets(parts, d));
  if (tickets.length && (tickets.every((t) => t.aircraft_icao_type) || !aerodatabox.enabled())) {
    return response("found", "ticket", false, tickets);
  }

  // Read each provider's cache immediately before trying that provider. Otherwise an old
  // callsign-only answer can suppress the dated search even after a key is configured.
  purgeExpired(fn, d, now);
  const cached = readCache(fn, d);
  let failed = false;
  let queried = false;
  let datedMiss = false;
  const found = (name: ProviderName, fromCache: boolean, legs: LookupLeg[]) => {
    // Keep an explicit dated miss separate from a route-only hit.
    if (datedMiss) writeNotFound(fn, d, now, "aerodatabox");
    if (tickets.length) {
      return response("found", "ticket", false, tickets.map((ticket) => withTicketAircraft(ticket, legs)));
    }
    return response("found", name, fromCache, legs);
  };
  // Undated routes cannot enrich a ticket. A failed enrichment must not hide a local match.
  for (const p of tickets.length ? [aerodatabox] : PROVIDERS) {
    const name = p.name;
    if (name in cached.found) {
      const legs = mapLegs(opts.ref, p.mapPayload(cached.found[name], parts, d));
      if (legs.length) return found(name, true, legs);
      deleteKey(cacheKey(name, fn, d));
    }
    if (!p.enabled() || cached.notFound.has("all") || cached.notFound.has(name)) continue;
    queried = true;
    const r = await p.lookup(parts, d);
    if (r.kind === "failed") {
      failed = true;
      continue;
    }
    if (r.kind === "empty") {
      if (name === "aerodatabox") datedMiss = true;
      continue;
    }
    const legs = mapLegs(opts.ref, r.legs);
    if (!legs.length) continue;
    writeFound(name, fn, d, r.payload, now, legs.some((l) => !l.aircraft_icao_type));
    return found(name, false, legs);
  }

  // Step 5: unavailable is never cached; not_found is cached for 24 h.
  if (tickets.length) return found("ticket", false, []);
  if (failed) return response("unavailable", null, false, []);
  if (!queried) return response("not_found", null, true, []);
  writeNotFound(fn, d, now, aerodatabox.enabled() ? "all" : "adsbdb");
  return response("not_found", null, false, []);
}

/** SR-F-48: never exposes the key itself. */
export function getLookupStatus(): LookupStatusResponse {
  return { adsbdb: "ready", aerodatabox: aerodataboxKey() ? "configured" : "missing" };
}
