// FlightService (§3.3): create, update, delete, list. Every business rule comes from lib/rules (SR-NF-12).
import { getSqlite } from "../db/client";
import { nowIso, todayLocal } from "../clock";
import { AppError } from "../errors";
import type { FieldErrorCode } from "../messages";
import { PAGE_SIZE } from "../rules/constants";
import { composeLocal, computeDuration } from "../rules/duration";
import { normalizeFlightNumber } from "../rules/flight-number";
import { formatDate } from "../rules/format";
import { distanceKm } from "../rules/geo";
import { foldText } from "../rules/text";
import { validateFlightInput, type CleanFlightInput } from "../rules/validate";
import { flightInputSchema } from "../rules/schemas";
import { FLIGHT_COLUMNS, type Flight, type FlightListQuery, type FlightListResponse, type FlightView } from "../types";
import { airportExists, getAircraftType, getAirport, likeEscape } from "./reference-service";

/** A flight row as computed by the pipeline, before id and timestamps. */
export type FlightRowData = Omit<Flight, "id" | "created_at" | "updated_at">;

export type PrepareResult =
  | { ok: true; row: FlightRowData; clean: CleanFlightInput }
  | { ok: false; fields: Record<string, FieldErrorCode> };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * The one pipeline used by create, update, import and the seed scripts:
 * zod shape -> validateFlightInput (BR-01) -> composeLocal -> distanceKm (BR-06, client value ignored)
 * -> computeDuration (BR-07) -> aircraft name -> row.
 */
export function prepareFlight(input: unknown, opts: { today?: string } = {}): PrepareResult {
  const obj = isPlainObject(input) ? input : {};
  const shape = flightInputSchema.safeParse(obj);
  if (!shape.success) {
    const fields: Record<string, FieldErrorCode> = {};
    for (const issue of shape.error.issues) fields[String(issue.path[0] ?? "_")] = "E-VALID";
    return { ok: false, fields };
  }
  const v = validateFlightInput(shape.data, { today: opts.today ?? todayLocal(), airportExists });
  if (!v.ok) return { ok: false, fields: v.fields as Record<string, FieldErrorCode> };
  const c = v.value;

  const origin = getAirport(c.origin_iata);
  const dest = getAirport(c.dest_iata);
  if (!origin || !dest) {
    const fields: Record<string, FieldErrorCode> = {};
    if (!origin) fields.origin_iata = "E-AIRPORT";
    if (!dest) fields.dest_iata = "E-AIRPORT";
    return { ok: false, fields };
  }

  const dep_local = composeLocal(c.date, c.dep_time);
  const arr_local = composeLocal(c.date, c.arr_time, c.arr_day_offset);
  const distance_km = distanceKm(origin, dest);
  const d = computeDuration({
    duration_min: c.duration_min,
    duration_manual: c.duration_manual,
    dep_local,
    arr_local,
    origin_tz: origin.tz,
    dest_tz: dest.tz,
    distance_km,
  });
  if (!d.ok) return { ok: false, fields: { [d.field]: "E-DURATION" } };

  const known = c.aircraft_icao_type ? getAircraftType(c.aircraft_icao_type) : null;
  let airline_iata = c.airline_iata;
  let airline_icao = c.airline_icao;
  if (!airline_iata && !airline_icao && c.flight_number) {
    // Bảng 16: airline codes come from the lookup or are split from the flight number.
    const parts = normalizeFlightNumber(c.flight_number);
    if (parts?.kind === "iata") airline_iata = parts.code;
    else if (parts?.kind === "icao") airline_icao = parts.code;
  }

  return {
    ok: true,
    clean: c,
    row: {
      flight_number: c.flight_number,
      airline_name: c.airline_name,
      airline_iata,
      airline_icao,
      date: c.date,
      origin_iata: origin.iata,
      dest_iata: dest.iata,
      dep_local,
      arr_local,
      duration_min: d.minutes,
      duration_source: d.source,
      distance_km,
      aircraft_icao_type: c.aircraft_icao_type,
      aircraft_name: known ? known.name : c.aircraft_name,
      registration: c.registration,
      seat: c.seat,
      seat_class: c.seat_class,
      note: c.note,
      lookup_source: c.lookup_source,
    },
  };
}

const INSERT_SQL = `INSERT INTO flights (
  id, flight_number, airline_name, airline_iata, airline_icao, date, origin_iata, dest_iata, dep_local, arr_local,
  duration_min, duration_source, distance_km, aircraft_icao_type, aircraft_name, registration, seat, seat_class, note,
  lookup_source, created_at, updated_at
) VALUES (
  @id, @flight_number, @airline_name, @airline_iata, @airline_icao, @date, @origin_iata, @dest_iata, @dep_local, @arr_local,
  @duration_min, @duration_source, @distance_km, @aircraft_icao_type, @aircraft_name, @registration, @seat, @seat_class, @note,
  @lookup_source, @created_at, @updated_at
)`;

/** Inserts a prepared row with a new UUID v4 and BR-15 timestamps. No duplicate check. Returns the id. */
export function insertFlightRow(row: FlightRowData): string {
  const id = crypto.randomUUID();
  const at = nowIso();
  getSqlite()
    .prepare(INSERT_SQL)
    .run({ ...row, id, created_at: at, updated_at: at });
  return id;
}

const VIEW_SELECT = `
SELECT f.*,
  o.city AS origin_city, o.name AS origin_name, o.country_iso AS origin_country, o.tz AS origin_tz,
  d.city AS dest_city, d.name AS dest_name, d.country_iso AS dest_country, d.tz AS dest_tz
FROM flights f
LEFT JOIN airports o ON o.iata = f.origin_iata
LEFT JOIN airports d ON d.iata = f.dest_iata`;

const FROM_JOIN = `
FROM flights f
LEFT JOIN airports o ON o.iata = f.origin_iata
LEFT JOIN airports d ON d.iata = f.dest_iata`;

function findView(id: string): FlightView | null {
  if (typeof id !== "string" || !id) return null;
  const row = getSqlite().prepare(`${VIEW_SELECT} WHERE f.id = ?`).get(id) as FlightView | undefined;
  return row ?? null;
}

/** SR-F-15..20. Throws AppError E-VALID (fields) or E-DUP (params flight_number, date). Returns the stored row joined. */
export function createFlight(input: unknown, opts: { allowDuplicate?: boolean } = {}): FlightView {
  const p = prepareFlight(input);
  if (!p.ok) throw new AppError("E-VALID", p.fields);
  const { row } = p;
  if (row.flight_number && !opts.allowDuplicate) {
    const dup = getSqlite()
      .prepare("SELECT 1 FROM flights WHERE flight_number = ? AND date = ? LIMIT 1")
      .get(row.flight_number, row.date);
    if (dup !== undefined) {
      throw new AppError("E-DUP", undefined, { flight_number: row.flight_number, date: formatDate(row.date) });
    }
  }
  const id = insertFlightRow(row);
  return findView(id) as FlightView;
}

/** SR-F-21. Keeps created_at. Throws E-NOTFOUND / E-VALID. Duplicate check does not apply to updates. */
export function updateFlight(id: string, input: unknown): FlightView {
  const existing = findView(id);
  if (!existing) throw new AppError("E-NOTFOUND");
  let body = input;
  // An edit that does not say where the data came from keeps the stored lookup_source (SR-F-19).
  if (isPlainObject(input) && (input.lookup_source === undefined || input.lookup_source === null)) {
    body = { ...input, lookup_source: existing.lookup_source };
  }
  const p = prepareFlight(body);
  if (!p.ok) throw new AppError("E-VALID", p.fields);
  const { row } = p;
  let updated_at = nowIso();
  if (updated_at <= existing.updated_at) updated_at = new Date(Date.parse(existing.updated_at) + 1).toISOString();
  getSqlite()
    .prepare(
      `UPDATE flights SET
        flight_number = @flight_number, airline_name = @airline_name, airline_iata = @airline_iata,
        airline_icao = @airline_icao, date = @date, origin_iata = @origin_iata, dest_iata = @dest_iata,
        dep_local = @dep_local, arr_local = @arr_local, duration_min = @duration_min,
        duration_source = @duration_source, distance_km = @distance_km, aircraft_icao_type = @aircraft_icao_type,
        aircraft_name = @aircraft_name, registration = @registration, seat = @seat, seat_class = @seat_class,
        note = @note, lookup_source = @lookup_source, updated_at = @updated_at
      WHERE id = @id`,
    )
    .run({ ...row, id, updated_at });
  return findView(id) as FlightView;
}

export function toFlight(v: Flight): Flight {
  const out = {} as Record<keyof Flight, unknown>;
  for (const c of FLIGHT_COLUMNS) out[c] = v[c];
  return out as unknown as Flight;
}

/** SR-F-22. Returns the deleted row (for the toast). Throws E-NOTFOUND. */
export function deleteFlight(id: string): Flight {
  const existing = findView(id);
  if (!existing) throw new AppError("E-NOTFOUND");
  getSqlite().prepare("DELETE FROM flights WHERE id = ?").run(id);
  return toFlight(existing);
}

export function getFlight(id: string): FlightView {
  const v = findView(id);
  if (!v) throw new AppError("E-NOTFOUND");
  return v;
}

/** Builds WHERE for the list filters (SR-F-26, SR-F-27). */
function listWhere(q: FlightListQuery): { sql: string; params: unknown[] } {
  const parts: string[] = [];
  const params: unknown[] = [];
  if (q.year) {
    if (!/^\d{4}$/.test(q.year)) throw new AppError("E-VALID", { year: "E-VALID" });
    parts.push("f.date >= ? AND f.date <= ?");
    params.push(`${q.year}-01-01`, `${q.year}-12-31`);
  }
  const folded = q.q ? foldText(q.q) : "";
  if (folded) {
    const p = "%" + likeEscape(folded) + "%";
    const cols = [
      "f.flight_number",
      "f.origin_iata",
      "f.dest_iata",
      "o.city",
      "d.city",
      "f.airline_name",
      "f.aircraft_icao_type",
    ];
    parts.push("(" + cols.map((c) => `fl_fold(${c}) LIKE ? ESCAPE '\\'`).join(" OR ") + ")");
    for (let i = 0; i < cols.length; i++) params.push(p);
  }
  if (q.aircraft && q.aircraft.trim()) {
    parts.push("UPPER(f.aircraft_icao_type) = ?");
    params.push(q.aircraft.trim().toUpperCase());
  }
  if (q.route && q.route.trim()) {
    const m = /^([A-Za-z]{3})-([A-Za-z]{3})$/.exec(q.route.trim());
    if (!m) throw new AppError("E-VALID", { route: "E-VALID" });
    const a = m[1].toUpperCase();
    const b = m[2].toUpperCase();
    parts.push("((f.origin_iata = ? AND f.dest_iata = ?) OR (f.origin_iata = ? AND f.dest_iata = ?))");
    params.push(a, b, b, a);
  }
  return { sql: parts.length ? "WHERE " + parts.join(" AND ") : "", params };
}

function orderBy(sort: FlightListQuery["sort"], order: FlightListQuery["order"]): string {
  const dir = order === "asc" ? "ASC" : "DESC";
  const tie = "f.date DESC, f.dep_local DESC, f.created_at DESC, f.id DESC";
  switch (sort) {
    case "flight_number":
      return `ORDER BY (f.flight_number IS NULL) ASC, f.flight_number ${dir}, ${tie}`;
    case "distance":
      return `ORDER BY f.distance_km ${dir}, ${tie}`;
    case "duration":
      return `ORDER BY f.duration_min ${dir}, ${tie}`;
    case "date":
    default:
      return `ORDER BY f.date ${dir}, f.dep_local ${dir}, f.created_at ${dir}, f.id ${dir}`;
  }
}

/** SR-F-25..28. Cursor is an opaque offset string. */
export function listFlights(q: FlightListQuery): FlightListResponse {
  const limit = q.limit ?? PAGE_SIZE;
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new AppError("E-VALID", { limit: "E-VALID" });
  let offset = 0;
  if (q.cursor !== undefined && q.cursor !== "") {
    if (!/^\d{1,9}$/.test(q.cursor)) throw new AppError("E-VALID", { cursor: "E-VALID" });
    offset = Number(q.cursor);
  }
  const where = listWhere(q);
  const db = getSqlite();
  const total = (db.prepare(`SELECT COUNT(*) AS n ${FROM_JOIN} ${where.sql}`).get(...where.params) as { n: number }).n;
  const items = db
    .prepare(`${VIEW_SELECT} ${where.sql} ${orderBy(q.sort, q.order)} LIMIT ? OFFSET ?`)
    .all(...where.params, limit, offset) as FlightView[];
  const next = offset + items.length;
  return { items, next_cursor: items.length > 0 && next < total ? String(next) : null, total };
}

/** Every stored flight in FLIGHT_COLUMNS shape, oldest first (export, dedupe). */
export function allFlights(): Flight[] {
  return getSqlite().prepare("SELECT * FROM flights ORDER BY date ASC, dep_local ASC, created_at ASC, id ASC").all() as Flight[];
}
