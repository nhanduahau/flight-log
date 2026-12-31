// Contracts for the lookup subsystem (§3.3 LookupService, §4.1, §4.7.2).
import type { AircraftType, Airport, FlightNumberParts, LookupResponse, ProviderName } from "../types";

/** A leg as one provider describes it, before matching against our tables. */
export interface ProviderLeg {
  flight_number: string; // normalized, e.g. "VN253"
  airline_name: string | null;
  airline_iata: string | null;
  airline_icao: string | null;
  origin: { iata: string | null; icao: string | null };
  dest: { iata: string | null; icao: string | null };
  dep_local: string | null; // "YYYY-MM-DDTHH:mm" local at origin, or null (adsbdb)
  arr_local: string | null; // "YYYY-MM-DDTHH:mm" local at destination
  aircraft_icao_type: string | null; // when the source gives a code
  aircraft_model: string | null; // free-text model name, e.g. "Airbus A321"
  registration: string | null;
}

export type ProviderResult =
  | { kind: "found"; legs: ProviderLeg[]; payload: unknown } // payload = raw JSON kept in cache
  | { kind: "empty" } // 404 or empty array: source answered "no such flight"
  | { kind: "failed"; reason: "timeout" | "network" | "http" | "auth" | "bad_json" }; // counts as failed (SR-F-10)

export interface Provider {
  name: Exclude<ProviderName, "ticket">;
  /** aerodatabox: only when AERODATABOX_API_KEY is set. adsbdb: always. */
  enabled(): boolean;
  lookup(parts: FlightNumberParts, date: string): Promise<ProviderResult>;
  /** Re-map a cached raw payload without network (Bảng 11 "Khoá cache"). */
  mapPayload(payload: unknown, parts: FlightNumberParts, date: string): ProviderLeg[];
}

/** Read access to reference tables needed by the mapper. Default impl in lib/lookup/ref.ts. */
export interface RefData {
  airportByIata(iata: string): Airport | null;
  airportByIcao(icao: string): Airport | null;
  aircraftByType(icaoType: string): AircraftType | null;
  /** Best match by model name, e.g. "Airbus A321" or "Airbus A321-200" -> A321. */
  aircraftByName(model: string): AircraftType | null;
}

export type LookupOutcome =
  | { ok: true; response: LookupResponse }
  | { ok: false; code: "E-FN" | "E-VALID"; fields: Record<string, "E-FN" | "E-REQUIRED" | "E-DATE" | "E-FUTURE"> };

/**
 * Fixture format (tests only, LOOKUP_FIXTURES_DIR, NODE_ENV=test):
 *   {dir}/{provider}/{key}.json
 *   aerodatabox key: "{FLIGHTNUMBER}_{YYYY-MM-DD}"   e.g. aerodatabox/VN253_2026-03-14.json
 *   adsbdb keys:     "airline_{CODE}", "callsign_{CALLSIGN}", "aircraft_{REG}"
 * File body: { "status": <http status>, "body": <json> }  or  { "timeout": true }.
 * Extras (tests of edge cases): { "status": 200, "raw": "<not json" } sends `raw` as the response text;
 * { "network": true } simulates a connection error.
 * A missing file behaves as HTTP 404 with an empty body.
 */
export interface FixtureFile {
  status?: number;
  body?: unknown;
  timeout?: boolean;
  raw?: string;
  network?: boolean;
}
