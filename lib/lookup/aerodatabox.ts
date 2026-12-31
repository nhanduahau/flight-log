// AeroDataBox provider (Bảng 8): GET /flights/number/{number}/{date} via RapidAPI. Server only.
import { DateTime } from "luxon";
import { aerodataboxKey } from "../config";
import { log } from "../log";
import { MAX_LEGS } from "../rules/constants";
import { isValidIsoDate } from "../rules/validate";
import { AIRCRAFT_TYPES } from "../setup/aircraft-types";
import type { FlightNumberParts } from "../types";
import { aircraftByReg } from "./adsbdb";
import { getJson } from "./http";
import { sameFlight } from "./identity";
import { matchAircraftByName } from "./ref";
import type { Provider, ProviderLeg, ProviderResult } from "./types";

export const AERODATABOX_HOST = "aerodatabox.p.rapidapi.com";
const BASE = `https://${AERODATABOX_HOST}`;

type Obj = Record<string, unknown>;

function obj(v: unknown): Obj | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

const LOCAL_RE = /^(\d{4}-\d{2}-\d{2})[ T]([01]\d|2[0-3]):([0-5]\d)/;

/** "2026-03-14 06:00+07:00" (or ISO with seconds) -> "2026-03-14T06:00". The wall clock is kept as is. */
export function parseLocal(s: string | null): string | null {
  const m = s ? LOCAL_RE.exec(s) : null;
  return m && isValidIsoDate(m[1]) ? `${m[1]}T${m[2]}:${m[3]}` : null;
}

/** "2026-03-13 23:00Z" + "Asia/Ho_Chi_Minh" -> "2026-03-14T06:00". */
function utcToLocal(utc: string | null, tz: string | null): string | null {
  if (!utc || !tz) return null;
  const iso = utc.trim().replace(" ", "T");
  const dt = DateTime.fromISO(iso, { zone: "utc" });
  if (!dt.isValid) return null;
  const local = dt.setZone(tz);
  return local.isValid ? local.toFormat("yyyy-MM-dd'T'HH:mm") : null;
}

/** Scheduled local time of a departure/arrival block. New style `scheduledTime.local`, old style `scheduledTimeLocal`. */
export function movementLocal(m: Obj | null): string | null {
  if (!m) return null;
  const st = obj(m.scheduledTime);
  const local = parseLocal(str(st?.local) ?? str(m.scheduledTimeLocal));
  if (local) return local;
  const tz = str(obj(m.airport)?.timeZone);
  return utcToLocal(str(st?.utc) ?? str(m.scheduledTimeUtc), tz);
}

function airportCode(m: Obj | null): { iata: string | null; icao: string | null } {
  const a = obj(m?.airport);
  return { iata: str(a?.iata)?.toUpperCase() ?? null, icao: str(a?.icao)?.toUpperCase() ?? null };
}

function toLeg(item: Obj, parts: FlightNumberParts): ProviderLeg {
  const dep = obj(item.departure);
  const arr = obj(item.arrival);
  const airline = obj(item.airline);
  const aircraft = obj(item.aircraft);
  return {
    flight_number: parts.normalized,
    airline_name: str(airline?.name),
    airline_iata: str(airline?.iata),
    airline_icao: str(airline?.icao),
    origin: airportCode(dep),
    dest: airportCode(arr),
    dep_local: movementLocal(dep),
    arr_local: movementLocal(arr),
    aircraft_icao_type: str(aircraft?.icaoCode) ?? str(aircraft?.icaoType),
    aircraft_model: str(aircraft?.model) ?? str(aircraft?.iataCodeShort) ?? str(aircraft?.modelCode),
    registration: str(aircraft?.reg),
  };
}

/** Re-validate even cached results. Never relabel a different flight or an arrival-only match. */
export function mapAerodatabox(payload: unknown, parts: FlightNumberParts, date: string): ProviderLeg[] {
  if (!Array.isArray(payload)) return [];
  const legs: ProviderLeg[] = [];
  for (const raw of payload) {
    const item = obj(raw);
    if (!item || /^cancell?ed$/i.test(str(item.status) ?? "")) continue;
    const leg = toLeg(item, parts);
    if (leg.dep_local?.slice(0, 10) !== date) continue;
    if (!sameFlight(parts, str(item.number), { iata: leg.airline_iata, icao: leg.airline_icao })) continue;
    legs.push(leg);
  }
  return legs;
}

/** A tail number can identify a specific aircraft when the model is missing or ambiguous.
 * Keep only the type in the provider's response shape, so a cache hit never re-fetches it. */
async function fillAircraft(payload: unknown[], legs: ProviderLeg[]) {
  const registrations = new Set<string>();
  for (const leg of legs) {
    if (!leg.registration || leg.aircraft_icao_type) continue;
    if (leg.aircraft_model && matchAircraftByName(AIRCRAFT_TYPES, leg.aircraft_model)) continue;
    registrations.add(leg.registration.toUpperCase());
    if (registrations.size === MAX_LEGS) break;
  }
  await Promise.all([...registrations].map(async (reg) => {
    const extra = await aircraftByReg(reg);
    if (!extra?.icao_type && !extra?.type) return;
    for (const row of payload) {
      const ac = obj(obj(row)?.aircraft);
      if (!ac || str(ac.reg)?.toUpperCase() !== reg) continue;
      ac.icaoCode ??= extra.icao_type;
      ac.model ??= [extra.manufacturer, extra.type].filter(Boolean).join(" ");
    }
  }));
}

export const aerodatabox: Provider = {
  name: "aerodatabox",
  enabled: () => aerodataboxKey() !== null,
  async lookup(parts, date): Promise<ProviderResult> {
    const key = aerodataboxKey();
    if (!key) return { kind: "empty" };
    const r = await getJson({
      source: "aerodatabox",
      url: `${BASE}/flights/number/${encodeURIComponent(parts.normalized)}/${date}?dateLocalRole=Departure`,
      fixtureKey: `${parts.normalized}_${date}`,
      headers: { "X-RapidAPI-Key": key, "X-RapidAPI-Host": AERODATABOX_HOST },
    });
    if (r.kind !== "response") return { kind: "failed", reason: r.kind };
    if (r.status === 401 || r.status === 403) {
      log.warn("key sai", { source: "aerodatabox", status: r.status });
      return { kind: "failed", reason: "auth" };
    }
    if (r.status === 404 || r.status === 204) return { kind: "empty" };
    if (r.status < 200 || r.status > 299) return { kind: "failed", reason: "http" };
    if (r.badJson) return { kind: "failed", reason: "bad_json" };
    if (r.json === null) return { kind: "empty" };
    if (!Array.isArray(r.json)) {
      log.warn("source bad json", { source: "aerodatabox", reason: "not an array" });
      return { kind: "failed", reason: "bad_json" };
    }
    const legs = mapAerodatabox(r.json, parts, date);
    if (!legs.length) return { kind: "empty" };
    await fillAircraft(r.json, legs);
    return { kind: "found", legs: mapAerodatabox(r.json, parts, date), payload: r.json };
  },
  mapPayload: mapAerodatabox,
};
