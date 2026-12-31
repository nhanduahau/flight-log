// adsbdb provider (Bảng 8, BR-03): airline code -> ICAO, route by callsign, aircraft by registration.
// No key. Routes are not dated, so dep_local / arr_local are always null.
import { toCallsign } from "../rules/flight-number";
import type { FlightNumberParts } from "../types";
import { getJson, type HttpResult } from "./http";
import { sameFlight } from "./identity";
import type { Provider, ProviderLeg, ProviderResult } from "./types";

export const ADSBDB_BASE = "https://api.adsbdb.com/v0";
export const MAX_ICAO_CODES = 3; // BR-03

type Obj = Record<string, unknown>;

/** What we keep in lookup_cache for adsbdb: enough raw JSON to re-map without network. */
export interface AdsbdbPayload {
  airline: unknown | null; // `response` of /airline/{IATA}, null for ICAO input
  callsign: string;
  flightroute: unknown;
  aircraft?: unknown; // `response.aircraft` of /aircraft/{reg}, when looked up
}

function obj(v: unknown): Obj | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

type Step<T> = { kind: "ok"; value: T } | { kind: "empty" } | { kind: "failed"; reason: "timeout" | "network" | "http" | "bad_json" };

/** Common status handling: 404 = empty; 429, 5xx, other non-2xx, timeout, network, bad JSON = failed. */
function classify(r: HttpResult): Step<Obj> {
  if (r.kind !== "response") return { kind: "failed", reason: r.kind };
  if (r.status === 404 || r.status === 204) return { kind: "empty" };
  if (r.status < 200 || r.status > 299) return { kind: "failed", reason: "http" };
  if (r.badJson) return { kind: "failed", reason: "bad_json" };
  const body = obj(r.json);
  if (!body) return r.json === null ? { kind: "empty" } : { kind: "failed", reason: "bad_json" };
  return { kind: "ok", value: body };
}

function get(path: string, fixtureKey: string): Promise<HttpResult> {
  return getJson({ source: "adsbdb", url: `${ADSBDB_BASE}${path}`, fixtureKey });
}

/** ICAO codes for an IATA airline code, in source order, de-duplicated, at most 3. */
export function icaoCodesFromAirline(response: unknown): string[] {
  const list = Array.isArray(response) ? response : obj(response) ? [response] : [];
  const out: string[] = [];
  for (const a of list) {
    const code = str(obj(a)?.icao)?.toUpperCase();
    if (code && /^[A-Z]{3}$/.test(code) && !out.includes(code)) out.push(code);
    if (out.length >= MAX_ICAO_CODES) break;
  }
  return out;
}

async function airlineIcaoCodes(iata: string): Promise<Step<{ codes: string[]; raw: unknown }>> {
  const s = classify(await get(`/airline/${encodeURIComponent(iata)}`, `airline_${iata}`));
  if (s.kind !== "ok") return s;
  const codes = icaoCodesFromAirline(s.value.response);
  return codes.length ? { kind: "ok", value: { codes, raw: s.value.response } } : { kind: "empty" };
}

async function route(callsign: string): Promise<Step<unknown>> {
  const s = classify(await get(`/callsign/${encodeURIComponent(callsign)}`, `callsign_${callsign}`));
  if (s.kind !== "ok") return s;
  const fr = obj(obj(s.value.response)?.flightroute);
  if (!fr || !obj(fr.origin) || !obj(fr.destination)) return { kind: "empty" };
  return { kind: "ok", value: fr };
}

export async function aircraftByReg(reg: string) {
  reg = reg.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{1,9}$/.test(reg)) return null;
  const s = classify(await get(`/aircraft/${encodeURIComponent(reg)}`, `aircraft_${reg}`));
  if (s.kind !== "ok") return null; // enrichment only: a failure here does not fail the lookup
  const aircraft = obj(obj(s.value.response)?.aircraft);
  if (!aircraft || str(aircraft.registration)?.toUpperCase() !== reg) return null;
  return {
    registration: reg,
    manufacturer: str(aircraft.manufacturer),
    type: str(aircraft.type),
    icao_type: str(aircraft.icao_type),
  };
}

function airportCode(a: Obj | null): { iata: string | null; icao: string | null } {
  return { iata: str(a?.iata_code)?.toUpperCase() ?? null, icao: str(a?.icao_code)?.toUpperCase() ?? null };
}

/** Re-map a cached (or fresh) payload. */
export function mapAdsbdb(payload: unknown, parts: FlightNumberParts): ProviderLeg[] {
  const p = obj(payload);
  const fr = obj(p?.flightroute);
  if (!fr || !obj(fr.origin) || !obj(fr.destination)) return [];
  const airline = obj(fr.airline);
  const codes = { iata: str(airline?.iata), icao: str(airline?.icao) };
  const identifiers = [fr.callsign, fr.callsign_icao, fr.callsign_iata].map(str).filter((v) => v !== null);
  if (!identifiers.length || !identifiers.every((v) => sameFlight(parts, v, codes))) return [];
  if (str(p?.callsign) && !sameFlight(parts, str(p?.callsign), codes)) return [];
  const aircraft = obj(p?.aircraft);
  const manufacturer = str(aircraft?.manufacturer);
  const type = str(aircraft?.type);
  return [
    {
      flight_number: parts.normalized,
      airline_name: str(airline?.name),
      airline_iata: str(airline?.iata),
      airline_icao: str(airline?.icao),
      origin: airportCode(obj(fr.origin)),
      dest: airportCode(obj(fr.destination)),
      dep_local: null,
      arr_local: null,
      aircraft_icao_type: str(aircraft?.icao_type),
      aircraft_model: type ? (manufacturer && !type.startsWith(manufacturer) ? `${manufacturer} ${type}` : type) : null,
      registration: str(aircraft?.registration) ?? str(fr.registration),
    },
  ];
}

export const adsbdb: Provider = {
  name: "adsbdb",
  enabled: () => true,
  async lookup(parts): Promise<ProviderResult> {
    let codes: string[];
    let airlineRaw: unknown = null;
    if (parts.kind === "icao") {
      codes = [parts.code];
    } else {
      const a = await airlineIcaoCodes(parts.code);
      if (a.kind === "failed") return { kind: "failed", reason: a.reason };
      if (a.kind === "empty") return { kind: "empty" };
      codes = a.value.codes;
      airlineRaw = a.value.raw;
    }

    let failed: Extract<Step<unknown>, { kind: "failed" }>["reason"] | null = null;
    for (const icao of codes) {
      const callsign = toCallsign(icao, parts);
      const r = await route(callsign);
      if (r.kind === "failed") {
        failed = r.reason;
        continue;
      }
      if (r.kind === "empty") continue;
      const payload: AdsbdbPayload = { airline: airlineRaw, callsign, flightroute: r.value };
      let legs = mapAdsbdb(payload, parts);
      if (!legs.length) continue;
      // §4.1: enrich with /aircraft/{reg} only when the route carries a registration.
      const reg = str(obj(r.value)?.registration);
      if (reg) {
        const ac = await aircraftByReg(reg);
        if (ac) {
          payload.aircraft = ac;
          legs = mapAdsbdb(payload, parts);
        }
      }
      return { kind: "found", legs, payload };
    }
    if (failed) return { kind: "failed", reason: failed };
    return { kind: "empty" };
  },
  mapPayload: (payload, parts) => mapAdsbdb(payload, parts),
};
