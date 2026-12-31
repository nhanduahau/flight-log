// BR-01, SR-F-15. Shared by the form (client) and the API (server).
// Pure: DB access comes through ctx so this file is safe to import in the browser.
import type { FieldErrors, FlightInput, LookupSource, SeatClass } from "../types";
import { MAX_DURATION, MIN_DATE, MIN_DURATION } from "./constants";
import { normalizeFlightNumber } from "./flight-number";

export interface ValidateCtx {
  today: string; // YYYY-MM-DD
  /** Returns true when the IATA code exists in `airports`. Client may pass () => true. */
  airportExists: (iata: string) => boolean;
}

/** Normalized, validated input ready for the service (codes uppercased, flight number normalized, empty strings -> null). */
export interface CleanFlightInput {
  flight_number: string | null;
  airline_name: string | null;
  airline_iata: string | null;
  airline_icao: string | null;
  date: string;
  origin_iata: string;
  dest_iata: string;
  dep_time: string | null;
  arr_time: string | null;
  arr_day_offset: number;
  duration_min: number | null;
  duration_manual: boolean;
  aircraft_icao_type: string | null;
  aircraft_name: string | null;
  registration: string | null;
  seat: string | null;
  seat_class: "economy" | "premium_economy" | "business" | "first" | null;
  note: string | null;
  lookup_source: LookupSource;
}

export type ValidateResult = { ok: true; value: CleanFlightInput } | { ok: false; fields: FieldErrors };

/** BR-01 length limits, for E-LENGTH's {n}. */
export const FIELD_MAX_LENGTH = { airline_name: 80, aircraft_name: 80, registration: 10, note: 500 } as const;
export const SEAT_CLASSES: readonly SeatClass[] = ["economy", "premium_economy", "business", "first"];
export const LOOKUP_SOURCES: readonly LookupSource[] = ["ticket", "aerodatabox", "adsbdb", "manual"];
export const ARR_DAY_OFFSET_MIN = -1;
export const ARR_DAY_OFFSET_MAX = 2;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const IATA_AIRPORT_RE = /^[A-Z]{3}$/;
const AIRCRAFT_RE = /^[A-Z0-9]{2,4}$/;
const SEAT_RE = /^[0-9]{1,2}[A-K]$/;

/** YYYY-MM-DD and a real calendar date. Range checks (MIN_DATE, today) are separate. */
export function isValidIsoDate(s: string): boolean {
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

/** HH:mm, 00:00..23:59. */
export function isValidTime(s: string): boolean {
  return TIME_RE.test(s);
}

const INVALID = Symbol("invalid");
type Parsed<T> = T | null | typeof INVALID;

/** Trimmed string, "" -> null. Finite numbers become strings (CSV/JSON leniency). Other types are invalid. */
function text(v: unknown): Parsed<string> {
  if (v === undefined || v === null) return null;
  if (typeof v === "number" && Number.isFinite(v)) v = String(v);
  if (typeof v !== "string") return INVALID;
  const t = v.trim();
  return t === "" ? null : t;
}

/** Integer from a number or a numeric string; "" / null -> null. */
function integer(v: unknown): Parsed<number> {
  if (v === undefined || v === null) return null;
  if (typeof v === "number") return Number.isInteger(v) ? v : INVALID;
  if (typeof v !== "string") return INVALID;
  const t = v.trim();
  if (t === "") return null;
  return /^[+-]?\d+$/.test(t) ? Number(t) : INVALID;
}

/** Boolean from true/false, 1/0, "true"/"false", "1"/"0", "yes"/"no"; missing -> false. */
function bool(v: unknown): boolean | typeof INVALID {
  if (v === undefined || v === null) return false;
  if (typeof v === "boolean") return v;
  if (v === 1 || v === 0) return v === 1;
  if (typeof v === "string") {
    const t = v.trim().toLowerCase();
    if (t === "" || t === "false" || t === "0" || t === "no") return false;
    if (t === "true" || t === "1" || t === "yes") return true;
  }
  return INVALID;
}

const charLength = (s: string) => [...s].length;

/**
 * Checks every BR-01 rule and returns ALL field errors at once.
 * Does not compute distance/duration (E-DURATION comes from computeDuration).
 * Unknown keys (distance_km, duration_source, created_at, ...) are ignored.
 * `input` is unknown because it comes from JSON / CSV.
 */
export function validateFlightInput(input: unknown, ctx: ValidateCtx): ValidateResult {
  const raw: Record<string, unknown> =
    input !== null && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const fields: FieldErrors = {};
  const upper = (v: Parsed<string>): Parsed<string> => (typeof v === "string" ? v.toUpperCase() : v);

  // date
  const date = text(raw.date);
  if (date === null) fields.date = "E-REQUIRED";
  else if (date === INVALID || !isValidIsoDate(date) || date < MIN_DATE) fields.date = "E-DATE";
  else if (date > ctx.today) fields.date = "E-FUTURE";

  // airports
  const airport = (key: "origin_iata" | "dest_iata"): string | null => {
    const v = upper(text(raw[key]));
    if (v === null) fields[key] = "E-REQUIRED";
    else if (v === INVALID || !IATA_AIRPORT_RE.test(v) || !ctx.airportExists(v)) fields[key] = "E-AIRPORT";
    else return v;
    return null;
  };
  const origin = airport("origin_iata");
  const dest = airport("dest_iata");
  if (origin !== null && dest !== null && origin === dest) fields.dest_iata = "E-SAME-AIRPORT";

  // flight number (BR-02) and airline codes taken from it
  const fnRaw = text(raw.flight_number);
  let flight_number: string | null = null;
  let airline_iata = upper(text(raw.airline_iata));
  let airline_icao = upper(text(raw.airline_icao));
  if (airline_iata === INVALID) airline_iata = null;
  if (airline_icao === INVALID) airline_icao = null;
  if (fnRaw === INVALID) fields.flight_number = "E-FN";
  else if (fnRaw !== null) {
    const parts = normalizeFlightNumber(fnRaw);
    if (!parts) fields.flight_number = "E-FN";
    else {
      flight_number = parts.normalized;
      if (parts.kind === "iata" && airline_iata === null) airline_iata = parts.code;
      if (parts.kind === "icao" && airline_icao === null) airline_icao = parts.code;
    }
  }

  // times
  const time = (key: "dep_time" | "arr_time"): string | null => {
    const v = text(raw[key]);
    if (v === null) return null;
    if (v === INVALID || !isValidTime(v)) {
      fields[key] = "E-TIME";
      return null;
    }
    return v;
  };
  const dep_time = time("dep_time");
  const arr_time = time("arr_time");
  const offset = integer(raw.arr_day_offset);
  let arr_day_offset = 0;
  if (offset === INVALID || (offset !== null && (offset < ARR_DAY_OFFSET_MIN || offset > ARR_DAY_OFFSET_MAX))) {
    fields.arr_time ??= "E-VALID";
  } else if (offset !== null) arr_day_offset = offset;

  // duration
  const manual = bool(raw.duration_manual);
  const duration_manual = manual === true;
  let duration_min: number | null = null;
  if (manual === INVALID) fields.duration_min = "E-VALID";
  else if (duration_manual) {
    const d = integer(raw.duration_min);
    if (d === null || d === INVALID || d < MIN_DURATION || d > MAX_DURATION) fields.duration_min = "E-DURATION";
    else duration_min = d;
  }

  // aircraft, registration, seat
  const aircraft_icao_type = upper(text(raw.aircraft_icao_type));
  if (aircraft_icao_type === INVALID || (aircraft_icao_type !== null && !AIRCRAFT_RE.test(aircraft_icao_type)))
    fields.aircraft_icao_type = "E-AIRCRAFT";

  const limited = (key: keyof typeof FIELD_MAX_LENGTH, v: Parsed<string>): string | null => {
    if (v === INVALID) fields[key] = "E-VALID";
    else if (v !== null && charLength(v) > FIELD_MAX_LENGTH[key]) fields[key] = "E-LENGTH";
    else return v;
    return null;
  };
  const registration = limited("registration", upper(text(raw.registration)));
  const airline_name = limited("airline_name", text(raw.airline_name));
  const aircraft_name = limited("aircraft_name", text(raw.aircraft_name));
  const note = limited("note", text(raw.note));

  const seat = upper(text(raw.seat));
  if (seat === INVALID || (seat !== null && !SEAT_RE.test(seat))) fields.seat = "E-SEAT";

  const seatClassRaw = text(raw.seat_class);
  const seatClass = typeof seatClassRaw === "string" ? seatClassRaw.toLowerCase() : seatClassRaw;
  if (seatClass === INVALID || (seatClass !== null && !SEAT_CLASSES.includes(seatClass as SeatClass)))
    fields.seat_class = "E-VALID";

  const sourceRaw = text(raw.lookup_source);
  const lookup_source: LookupSource =
    typeof sourceRaw === "string" && LOOKUP_SOURCES.includes(sourceRaw.toLowerCase() as LookupSource)
      ? (sourceRaw.toLowerCase() as LookupSource)
      : "manual";

  if (Object.keys(fields).length > 0) return { ok: false, fields };

  return {
    ok: true,
    value: {
      flight_number,
      airline_name,
      airline_iata,
      airline_icao,
      date: date as string,
      origin_iata: origin as string,
      dest_iata: dest as string,
      dep_time,
      arr_time,
      arr_day_offset,
      duration_min,
      duration_manual,
      aircraft_icao_type: aircraft_icao_type as string | null,
      aircraft_name,
      registration,
      seat: seat as string | null,
      seat_class: seatClass as SeatClass | null,
      note,
      lookup_source,
    },
  };
}

/** Zod schema for the raw request body shape (types only, no business rules). */
export { flightInputSchema } from "./schemas";
export type { FlightInput };
