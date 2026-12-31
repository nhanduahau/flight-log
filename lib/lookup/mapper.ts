// ResultMapper (§4.1, §4.7.2 step 6, §4.8 "Kết quả tra cứu"): ProviderLeg -> LookupLeg.
import { MAX_LEGS } from "../rules/constants";
import type { Airport, LookupAirport, LookupLeg } from "../types";
import type { ProviderLeg, RefData } from "./types";

/** Order of `filled_fields` (form field names, SR-F-13). */
export const FILLABLE_FIELDS = [
  "flight_number",
  "airline_name",
  "origin_iata",
  "dest_iata",
  "dep_time",
  "arr_time",
  "aircraft_icao_type",
  "registration",
] as const;

const AIRLINE_NAME_MAX = 80; // BR-01
const REGISTRATION_MAX = 10; // BR-01
const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function clean(s: string | null | undefined): string | null {
  const t = typeof s === "string" ? s.trim() : "";
  return t ? t : null;
}

function toLookupAirport(a: Airport): LookupAirport {
  return { iata: a.iata, name: a.name, city: a.city, lat: a.lat, lon: a.lon };
}

/** IATA first; if missing or unknown, ICAO via airports.icao. Unknown -> null (SR-F-12). */
export function resolveAirport(ref: RefData, code: { iata: string | null; icao: string | null }): LookupAirport | null {
  const iata = clean(code.iata)?.toUpperCase();
  const icao = clean(code.icao)?.toUpperCase();
  const a = (iata ? ref.airportByIata(iata) : null) ?? (icao ? ref.airportByIcao(icao) : null);
  return a ? toLookupAirport(a) : null;
}

function hhmm(local: string | null): string | null {
  const m = local ? LOCAL_RE.exec(local) : null;
  return m ? `${m[4]}:${m[5]}` : null;
}

function dayNumber(local: string): number | null {
  const m = LOCAL_RE.exec(local);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000;
}

/** Arrival local date minus departure local date, in days. Null unless both times are known. */
export function dayOffset(depLocal: string | null, arrLocal: string | null): number | null {
  if (!depLocal || !arrLocal) return null;
  const d = dayNumber(depLocal);
  const a = dayNumber(arrLocal);
  return d === null || a === null ? null : a - d;
}

function aircraftOf(ref: RefData, leg: ProviderLeg): { icao: string | null; name: string | null } {
  const model = clean(leg.aircraft_model);
  const code = clean(leg.aircraft_icao_type)?.toUpperCase() ?? null;
  if (code && /^[A-Z0-9]{2,4}$/.test(code)) {
    const t = ref.aircraftByType(code);
    return { icao: code, name: t?.name ?? model };
  }
  const t = model ? ref.aircraftByName(model) : null;
  return { icao: t?.icao_type ?? null, name: t?.name ?? model };
}

export function mapLeg(ref: RefData, leg: ProviderLeg): LookupLeg {
  const origin = resolveAirport(ref, leg.origin);
  const dest = resolveAirport(ref, leg.dest);
  const aircraft = aircraftOf(ref, leg);
  const reg = clean(leg.registration)?.toUpperCase() ?? null;
  const airlineName = clean(leg.airline_name)?.slice(0, AIRLINE_NAME_MAX) ?? null;
  const depTime = hhmm(leg.dep_local);
  const arrTime = hhmm(leg.arr_local);
  const out: LookupLeg = {
    flight_number: leg.flight_number,
    airline_name: airlineName,
    airline_iata: clean(leg.airline_iata)?.toUpperCase() ?? null,
    airline_icao: clean(leg.airline_icao)?.toUpperCase() ?? null,
    origin,
    dest,
    dep_time: depTime,
    arr_time: arrTime,
    arr_day_offset: depTime && arrTime ? dayOffset(leg.dep_local, leg.arr_local) : null,
    aircraft_icao_type: aircraft.icao,
    aircraft_name: aircraft.name,
    registration: reg && reg.length <= REGISTRATION_MAX ? reg : null,
    filled_fields: [],
  };
  const value: Record<(typeof FILLABLE_FIELDS)[number], unknown> = {
    flight_number: out.flight_number,
    airline_name: out.airline_name,
    origin_iata: out.origin,
    dest_iata: out.dest,
    dep_time: out.dep_time,
    arr_time: out.arr_time,
    aircraft_icao_type: out.aircraft_icao_type,
    registration: out.registration,
  };
  out.filled_fields = FILLABLE_FIELDS.filter((f) => value[f] !== null && value[f] !== undefined && value[f] !== "");
  return out;
}

/** Sort by departure local time (nulls last, stable), keep MAX_LEGS, map each (SR-F-11). */
export function mapLegs(ref: RefData, legs: ProviderLeg[]): LookupLeg[] {
  const sorted = legs
    .map((l, i) => ({ l, i }))
    .sort((a, b) => {
      const x = a.l.dep_local;
      const y = b.l.dep_local;
      if (x && y && x !== y) return x < y ? -1 : 1;
      if (x && !y) return -1;
      if (!x && y) return 1;
      return a.i - b.i;
    })
    .slice(0, MAX_LEGS);
  return sorted.map(({ l }) => mapLeg(ref, l));
}
