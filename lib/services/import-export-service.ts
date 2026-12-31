// ImportExportService (§3.3, §4.4 Bảng 14, §4.7.7). Export JSON/CSV; import through the FlightService pipeline.
import Papa from "papaparse";
import path from "node:path";
import { getSqlite } from "../db/client";
import { nowIso, todayLocal } from "../clock";
import { AppError } from "../errors";
import { log } from "../log";
import { msg, type FieldErrorCode, type MessageCode } from "../messages";
import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS } from "../rules/constants";
import { dedupeKey } from "../rules/dedupe";
import { splitLocal } from "../rules/duration";
import { FLIGHT_COLUMNS, type Flight, type ImportError, type ImportResult } from "../types";
import { allFlights, insertFlightRow, prepareFlight, toFlight, type FlightRowData } from "./flight-service";

export interface ExportFile {
  filename: string;
  contentType: string;
  body: string;
}

const FORMULA_START = /^[=+\-@]/;
const ESCAPED_FORMULA = /^'[=+\-@]/;
const CSV_REQUIRED = ["date", "origin_iata", "dest_iata"] as const;

function filename(ext: "json" | "csv"): string {
  return `flightlog-${todayLocal().replace(/-/g, "")}.${ext}`;
}

/** SR-NF-08: a text cell that starts with = + - @ gets a leading ' so spreadsheets do not run it. */
export function csvCell(v: unknown): string | number {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return v;
  const s = String(v);
  return FORMULA_START.test(s) ? "'" + s : s;
}

/** SR-F-43, SR-F-44. */
export function exportFlights(format: "json" | "csv"): ExportFile {
  const rows = allFlights().map(toFlight);
  if (format === "json") {
    return {
      filename: filename("json"),
      contentType: "application/json; charset=utf-8",
      body: JSON.stringify({ version: 1, exported_at: nowIso(), flights: rows }, null, 2),
    };
  }
  const csv = Papa.unparse(
    { fields: [...FLIGHT_COLUMNS], data: rows.map((r) => FLIGHT_COLUMNS.map((c) => csvCell(r[c]))) },
    { newline: "\r\n", quotes: false, escapeFormulae: false },
  );
  return { filename: filename("csv"), contentType: "text/csv; charset=utf-8", body: "\uFEFF" + csv + "\r\n" };
}

export interface ImportOptions {
  /** Test hook: called before each insert inside the transaction (i = 0-based index in the insert list). */
  beforeInsert?: (i: number) => void;
  today?: string;
}

type RawRow = Record<string, unknown>;

function emptyToNull(v: unknown, unescape: boolean): unknown {
  if (typeof v === "string") {
    const s = v.trim();
    if (s === "") return null;
    // The ' formula guard is only added by CSV export, so only CSV undoes it (lossless JSON round trip).
    return unescape && ESCAPED_FORMULA.test(s) ? s.slice(1) : v;
  }
  return v;
}

const LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** One exported row (JSON or CSV) -> FlightInput (Bảng 14). Ignores id, distance_km, duration_source, created_at, updated_at. */
export function rowToInput(raw: RawRow, opts: { csv?: boolean } = {}): Record<string, unknown> {
  const r: RawRow = {};
  for (const [k, v] of Object.entries(raw)) r[k] = emptyToNull(v, opts.csv === true);
  const date = typeof r.date === "string" ? r.date.trim() : r.date;
  const dep_local = typeof r.dep_local === "string" ? r.dep_local.trim() : null;
  const arr_local = typeof r.arr_local === "string" ? r.arr_local.trim() : null;

  // A non-string dep_local/arr_local (e.g. 5 or {}) is passed on so BR-01 reports E-TIME.
  let dep_time: unknown = r.dep_time ?? (r.dep_local != null && typeof r.dep_local !== "string" ? r.dep_local : null);
  let arr_time: unknown = r.arr_time ?? (r.arr_local != null && typeof r.arr_local !== "string" ? r.arr_local : null);
  let arr_day_offset: unknown = r.arr_day_offset ?? null;
  if (dep_local || arr_local) {
    const okDate = typeof date === "string" && DATE_RE.test(date);
    const okDep = !dep_local || LOCAL_RE.test(dep_local);
    const okArr = !arr_local || LOCAL_RE.test(arr_local);
    if (okDate && okDep && okArr) {
      const s = splitLocal(date, dep_local, arr_local);
      dep_time = s.dep_time;
      arr_time = s.arr_time;
      arr_day_offset = s.arr_day_offset;
    } else {
      // Let BR-01 report the bad value (E-TIME) instead of guessing.
      dep_time = dep_local ? (LOCAL_RE.test(dep_local) ? dep_local.slice(11) : dep_local) : null;
      arr_time = arr_local ? (LOCAL_RE.test(arr_local) ? arr_local.slice(11) : arr_local) : null;
      arr_day_offset = 0;
    }
  }

  const manual = r.duration_source === "manual" || r.duration_manual === true || r.duration_manual === "true";
  let duration_min: unknown = null;
  if (manual && r.duration_min !== null && r.duration_min !== undefined) {
    duration_min = typeof r.duration_min === "string" ? Number(r.duration_min) : r.duration_min;
  }
  if (typeof arr_day_offset === "string") arr_day_offset = Number(arr_day_offset);

  const pick = (k: string) => (r[k] === undefined ? null : r[k]);
  return {
    flight_number: pick("flight_number"),
    airline_name: pick("airline_name"),
    airline_iata: pick("airline_iata"),
    airline_icao: pick("airline_icao"),
    date: date ?? null,
    origin_iata: pick("origin_iata"),
    dest_iata: pick("dest_iata"),
    dep_time,
    arr_time,
    arr_day_offset,
    duration_min,
    duration_manual: manual && duration_min !== null,
    aircraft_icao_type: pick("aircraft_icao_type"),
    aircraft_name: pick("aircraft_name"),
    registration: pick("registration"),
    seat: pick("seat"),
    seat_class: pick("seat_class"),
    note: pick("note"),
    ...(r.lookup_source ? { lookup_source: r.lookup_source } : {}),
  };
}

const FIELD_ORDER = [
  "date",
  "origin_iata",
  "dest_iata",
  "flight_number",
  "dep_time",
  "arr_time",
  "dep_local",
  "arr_local",
  "arr_day_offset",
  "duration_min",
  "aircraft_icao_type",
  "registration",
  "seat",
  "seat_class",
  "airline_name",
  "note",
];

const MAX_LEN: Record<string, number> = { airline_name: 80, note: 500, registration: 10 };

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/** "Dòng 4: sân bay XYZ không có trong danh sách." (§4.4). */
export function importErrorMessage(row: number, code: MessageCode, field: string | undefined, input: RawRow): string {
  if (code === "E-AIRPORT" && field) {
    const v = input[field];
    const iata = typeof v === "string" ? v.trim().toUpperCase() : "";
    return `Dòng ${row}: sân bay ${iata} không có trong danh sách.`;
  }
  if (code === "E-REQUIRED" && field) return `Dòng ${row}: thiếu ${field}. ${msg("E-REQUIRED")}`;
  const params: Record<string, string | number> = code === "E-LENGTH" && field ? { n: MAX_LEN[field] ?? "" } : {};
  return `Dòng ${row}: ${lowerFirst(msg(code, params))}`;
}

function firstField(fields: Record<string, FieldErrorCode>): [string | undefined, FieldErrorCode] {
  const keys = Object.keys(fields);
  keys.sort((a, b) => {
    const ia = FIELD_ORDER.indexOf(a);
    const ib = FIELD_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const k = keys[0];
  return k === undefined ? [undefined, "E-VALID"] : [k, fields[k]];
}

function parseJsonRows(text: string): RawRow[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new AppError("E-FILE-FORMAT", undefined, { columns: "flights" });
  }
  const list = Array.isArray(data)
    ? data
    : typeof data === "object" && data !== null && Array.isArray((data as { flights?: unknown }).flights)
      ? (data as { flights: unknown[] }).flights
      : null;
  if (!list) throw new AppError("E-FILE-FORMAT", undefined, { columns: "flights" });
  return list.map((x) => (typeof x === "object" && x !== null && !Array.isArray(x) ? (x as RawRow) : { __invalid: true }));
}

function parseCsvRows(text: string): RawRow[] {
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: "greedy" });
  const fields = (parsed.meta.fields ?? []).map((f) => f.trim());
  const missing = CSV_REQUIRED.filter((c) => !fields.includes(c));
  if (missing.length) throw new AppError("E-FILE-FORMAT", undefined, { columns: missing.join(", ") });
  return parsed.data.map((row) => {
    const out: RawRow = {};
    for (const [k, v] of Object.entries(row)) if (k !== "__parsed_extra") out[k.trim()] = v;
    return out;
  });
}

/** Throws AppError E-FILE-TYPE / E-FILE-SIZE / E-FILE-FORMAT. One transaction (SR-F-46). */
export function importFlights(name: string, data: Buffer, opts: ImportOptions = {}): ImportResult {
  const ext = path.extname(name ?? "").toLowerCase();
  if (ext !== ".json" && ext !== ".csv") throw new AppError("E-FILE-TYPE");
  if (data.byteLength > IMPORT_MAX_BYTES) throw new AppError("E-FILE-SIZE");
  const text = data.toString("utf8").replace(/^\uFEFF/, "");
  const isCsv = ext === ".csv";
  const rows = isCsv ? parseCsvRows(text) : parseJsonRows(text);
  if (rows.length > IMPORT_MAX_ROWS) throw new AppError("E-FILE-SIZE");

  // §4.7.7 step 1: keys of every stored flight.
  const keys = new Set<string>(
    allFlights().map((f: Flight) =>
      dedupeKey({
        flight_number: f.flight_number,
        date: f.date,
        origin_iata: f.origin_iata,
        dest_iata: f.dest_iata,
        dep_local: f.dep_local,
      }),
    ),
  );

  const errors: ImportError[] = [];
  const toInsert: FlightRowData[] = [];
  let skipped = 0;
  rows.forEach((raw, i) => {
    const rowNo = i + 1;
    if (raw.__invalid) {
      errors.push({ row: rowNo, code: "E-VALID", message: `Dòng ${rowNo}: ${lowerFirst(msg("E-VALID"))}` });
      return;
    }
    const input = rowToInput(raw, { csv: isCsv });
    const p = prepareFlight(input, { today: opts.today });
    if (!p.ok) {
      const [field, code] = firstField(p.fields);
      errors.push({ row: rowNo, code, ...(field ? { field } : {}), message: importErrorMessage(rowNo, code, field, input) });
      return;
    }
    const key = dedupeKey(p.row);
    if (keys.has(key)) {
      skipped++;
      return;
    }
    keys.add(key);
    toInsert.push(p.row);
  });

  const sqlite = getSqlite();
  const tx = sqlite.transaction((list: FlightRowData[]) => {
    list.forEach((row, i) => {
      opts.beforeInsert?.(i);
      insertFlightRow(row);
    });
  });
  try {
    tx(toInsert);
  } catch (e) {
    log.error("import failed, nothing saved", { message: (e as Error).message });
    throw new AppError("E-SERVER");
  }
  return { added: toInsert.length, skipped, errors };
}
