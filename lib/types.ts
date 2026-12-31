// Shared domain and API types. Field names are snake_case everywhere
// (DB columns, API JSON, export files) so no mapping layer is needed.
// Source of truth: docs/SRS.md §4.5 (data dictionary) and §4.8 (API).

import type { FieldErrorCode, MessageCode } from "./messages";

export type SeatClass = "economy" | "premium_economy" | "business" | "first";
export type DurationSource = "times" | "manual" | "estimated";
export type ProviderName = "ticket" | "aerodatabox" | "adsbdb";
export type LookupSource = ProviderName | "manual";
export type AirportSize = "large" | "medium" | "small";
export type Unit = "km" | "mi";

/** One row of `flights` (Bảng 16). Column order = export/CSV column order. */
export interface Flight {
  id: string;
  flight_number: string | null;
  airline_name: string | null;
  airline_iata: string | null;
  airline_icao: string | null;
  date: string; // YYYY-MM-DD, local at origin
  origin_iata: string;
  dest_iata: string;
  dep_local: string | null; // YYYY-MM-DDTHH:mm, local at origin
  arr_local: string | null; // YYYY-MM-DDTHH:mm, local at destination
  duration_min: number;
  duration_source: DurationSource;
  distance_km: number;
  aircraft_icao_type: string | null;
  aircraft_name: string | null;
  registration: string | null;
  seat: string | null;
  seat_class: SeatClass | null;
  note: string | null;
  lookup_source: LookupSource;
  created_at: string; // ISO UTC with Z
  updated_at: string; // ISO UTC with Z
}

export const FLIGHT_COLUMNS: (keyof Flight)[] = [
  "id",
  "flight_number",
  "airline_name",
  "airline_iata",
  "airline_icao",
  "date",
  "origin_iata",
  "dest_iata",
  "dep_local",
  "arr_local",
  "duration_min",
  "duration_source",
  "distance_km",
  "aircraft_icao_type",
  "aircraft_name",
  "registration",
  "seat",
  "seat_class",
  "note",
  "lookup_source",
  "created_at",
  "updated_at",
];

/** Flight row joined with airport info, returned by GET /api/flights and /api/flights/:id. */
export interface FlightView extends Flight {
  origin_city: string | null;
  origin_name: string | null;
  origin_country: string | null;
  dest_city: string | null;
  dest_name: string | null;
  dest_country: string | null;
  origin_tz: string | null;
  dest_tz: string | null;
}

/** Body of POST /api/flights and PUT /api/flights/:id (§4.8 FlightInput). */
export interface FlightInput {
  flight_number?: string | null;
  airline_name?: string | null;
  airline_iata?: string | null;
  airline_icao?: string | null;
  date: string;
  origin_iata: string;
  dest_iata: string;
  dep_time?: string | null; // HH:mm
  arr_time?: string | null; // HH:mm
  arr_day_offset?: number | null; // -1..2
  duration_min?: number | null;
  duration_manual?: boolean;
  aircraft_icao_type?: string | null;
  aircraft_name?: string | null;
  registration?: string | null;
  seat?: string | null;
  seat_class?: SeatClass | null;
  note?: string | null;
  lookup_source?: LookupSource;
}

export interface Airport {
  iata: string;
  icao: string | null;
  name: string;
  city: string | null;
  country_iso: string | null;
  lat: number;
  lon: number;
  size: AirportSize;
  tz: string;
  name_search: string;
}

export interface AircraftType {
  icao_type: string;
  name: string;
  manufacturer: string;
  family: string;
}

/** Result of normalizeFlightNumber (§4.7.1). */
export interface FlightNumberParts {
  code: string;
  kind: "iata" | "icao";
  number: string;
  suffix: string;
  normalized: string;
}

// ---------- Lookup (§4.8 "Kết quả tra cứu") ----------
export interface LookupAirport {
  iata: string;
  name: string;
  city: string | null;
  lat: number;
  lon: number;
}

export interface LookupLeg {
  flight_number: string;
  airline_name: string | null;
  airline_iata: string | null;
  airline_icao: string | null;
  origin: LookupAirport | null;
  dest: LookupAirport | null;
  dep_time: string | null; // HH:mm local
  arr_time: string | null; // HH:mm local
  arr_day_offset: number | null;
  aircraft_icao_type: string | null;
  aircraft_name: string | null;
  registration: string | null;
  /** Form field names that were filled: subset of FlightInput keys. */
  filled_fields: string[];
}

export type LookupStatus = "found" | "not_found" | "unavailable";

export interface LookupResponse {
  status: LookupStatus;
  provider: ProviderName | null;
  from_cache: boolean;
  results: LookupLeg[];
}

export interface LookupStatusResponse {
  adsbdb: "ready";
  aerodatabox: "configured" | "missing";
}

// ---------- Stats (§4.8 "Số liệu") ----------
export interface StatsResponse {
  year: string | null;
  years: string[]; // desc
  totals: {
    flights: number;
    distance_km: number;
    duration_min: number;
    airports: number;
    countries: number;
    airlines: number;
  };
  comparisons: { earth_laps: number; moon_ratio: number };
  by_aircraft: { icao_type: string | null; name: string | null; family: string | null; count: number; distance_km: number }[];
  by_family: { family: string | null; count: number; distance_km: number }[];
  by_airline: { name: string | null; count: number; distance_km: number }[];
  by_airport: { iata: string; name: string; city: string | null; country_iso: string | null; lat: number; lon: number; visits: number }[];
  by_route: { a: string; b: string; count: number; distance_km: number; a_lat: number; a_lon: number; b_lat: number; b_lon: number }[];
  by_year: { year: string; flights: number; distance_km: number }[]; // asc
  records: {
    longest: RecordFlight | null;
    shortest: RecordFlight | null;
    avg_distance_km: number;
    avg_duration_min: number;
    estimated_count: number;
  };
}

export interface RecordFlight {
  id: string;
  flight_number: string | null;
  date: string;
  origin_iata: string;
  dest_iata: string;
  distance_km: number;
  duration_min: number;
  duration_source: DurationSource;
}

// ---------- List ----------
export type FlightSort = "date" | "flight_number" | "distance" | "duration";
export interface FlightListQuery {
  year?: string;
  q?: string;
  aircraft?: string;
  route?: string; // "HAN-SGN", direction-insensitive
  sort?: FlightSort;
  order?: "asc" | "desc";
  limit?: number;
  cursor?: string;
}
export interface FlightListResponse {
  items: FlightView[];
  next_cursor: string | null;
  total: number; // count matching the filters (not just this page)
}

// ---------- Import / settings / health ----------
export interface ImportError {
  row: number; // 1 = first flight row (CSV header not counted)
  code: MessageCode;
  field?: string;
  message: string; // e.g. "Dòng 7: sân bay XYZ không có trong danh sách."
}
export interface ImportResult {
  added: number;
  skipped: number;
  errors: ImportError[]; // full list; UI shows the first 20
}

export interface SettingsResponse {
  unit: Unit;
}

export interface HealthResponse {
  setup: boolean;
  setup_version: string | null;
  airports: number;
  aircraft_types: number;
}

// ---------- Errors (§4.8 "Lỗi") ----------
export interface ApiErrorBody {
  error: {
    code: MessageCode;
    message: string;
    fields?: Record<string, FieldErrorCode>;
  };
}

/** Validation result shared by form (client) and API (server). */
export type FieldErrors = Partial<Record<keyof FlightInput | "dep_local" | "arr_local", FieldErrorCode>>;
