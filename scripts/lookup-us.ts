// npm run lookup:us -- <BTS Marketing Carrier CSV> UA292 2025-04-03 [--dry-run]
// Use only the selected flight and date. Never import passengers or write to the flight log.
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { DateTime } from "luxon";
import Papa from "papaparse";
import { dbPath } from "../lib/db/client";
import { aircraftByReg } from "../lib/lookup/adsbdb";
import { type Ticket, ticketSchema } from "../lib/lookup/tickets";
import { normalizeFlightNumber } from "../lib/rules/flight-number";
import { isValidIsoDate } from "../lib/rules/validate";

const FIELDS = [
  "FlightDate", "IATA_Code_Marketing_Airline", "Flight_Number_Marketing_Airline", "Origin", "Dest",
  "CRSDepTime", "CRSArrTime", "CRSElapsedTime", "Tail_Number", "Cancelled", "Diverted",
] as const;

// FAA ASQP marketing carrier designators. Operating airlines can differ on codeshares.
const AIRLINES: Record<string, [string, string]> = {
  AA: ["AAL", "American Airlines"], AS: ["ASA", "Alaska Airlines"], B6: ["JBU", "JetBlue Airways"],
  DL: ["DAL", "Delta Air Lines"], F9: ["FFT", "Frontier Airlines"], G4: ["AAY", "Allegiant Air"],
  HA: ["HAL", "Hawaiian Airlines"], NK: ["NKS", "Spirit Airlines"], UA: ["UAL", "United Airlines"],
  WN: ["SWA", "Southwest Airlines"],
};

const parseLine = (line: string) => {
  const result = Papa.parse<string[]>(line, { delimiter: ",", newline: "\n" });
  if (result.errors.length) throw new Error("Dòng CSV không hợp lệ.");
  return result.data[0].map((field) => field.trim());
};

type Timezone = (code: string) => string | undefined;

/** The elapsed minutes and both airport zones must reproduce the published scheduled arrival.
 * A westbound flight may arrive earlier on the clock without crossing midnight. */
function times(date: string, dep: string, arr: string, elapsed: number, origin?: string, dest?: string) {
  if (!origin || !dest || !Number.isInteger(elapsed) || elapsed <= 0 || elapsed > 1440) return {};
  const start = DateTime.fromFormat(`${date} ${dep}`, "yyyy-MM-dd HHmm", { zone: origin });
  if (!start.isValid || start.toFormat("HHmm") !== dep) return {};
  for (const possible of start.getPossibleOffsets()) {
    const end = possible.plus({ minutes: elapsed }).setZone(dest);
    if (!end.isValid || end.toFormat("HHmm") !== (arr === "2400" ? "0000" : arr)) continue;
    return {
      dep_time: possible.toFormat("HH:mm"),
      arr_time: end.toFormat("HH:mm"),
      arr_day_offset: DateTime.fromISO(end.toISODate()!, { zone: "utc" }).diff(DateTime.fromISO(date, { zone: "utc" }), "days").days,
    };
  }
  return {};
}

/** Raw BTS monthly files can be hundreds of MB. Each BTS flight occupies one physical CSV line. */
export async function findUsTrips(file: string, input: string, date: string, tz: Timezone): Promise<Ticket[]> {
  const flight = normalizeFlightNumber(input);
  if (!flight || flight.kind !== "iata" || !isValidIsoDate(date)) throw new Error("Cần số hiệu IATA và ngày YYYY-MM-DD.");
  const matches: Ticket[] = [];
  const inputStream = fs.createReadStream(file, { encoding: "utf8" });
  const lines = createInterface({ input: inputStream, crlfDelay: Infinity });
  let header: string[] | undefined;
  try {
    for await (const line of lines) {
      if (!header) {
        header = parseLine(line.replace(/^\uFEFF/, ""));
        for (const field of FIELDS) {
          if (!header.includes(field)) throw new Error(`Tệp BTS thiếu cột ${field}.`);
        }
        continue;
      }
      if (!line.includes(date) || !line.includes(flight.code) || !line.includes(flight.number)) continue;
      const values = parseLine(line);
      const get = (key: (typeof FIELDS)[number]) => values[header!.indexOf(key)] ?? "";
      const number = normalizeFlightNumber(get("IATA_Code_Marketing_Airline") + get("Flight_Number_Marketing_Airline"));
      if (number?.normalized !== flight.normalized || get("FlightDate") !== date) continue;
      if (![get("Cancelled"), get("Diverted")].every((x) => /^0(?:\.0+)?$/.test(x))) continue;
      const origin = get("Origin");
      const dest = get("Dest");
      const [airline_icao, airline_name] = AIRLINES[flight.code] ?? [];
      const registration = get("Tail_Number").toUpperCase();
      const ticket = ticketSchema.parse({
        flight_number: flight.normalized,
        date,
        origin_iata: origin,
        dest_iata: dest,
        airline_name,
        airline_icao,
        registration: /^N[1-9][0-9A-Z]{0,4}$/.test(registration) ? registration : undefined,
        ...times(date, get("CRSDepTime"), get("CRSArrTime"), Number(get("CRSElapsedTime")), tz(origin), tz(dest)),
      });
      matches.push(ticket);
    }
    if (!header) throw new Error("Tệp CSV trống.");
    return matches;
  } finally {
    inputStream.destroy();
  }
}

/** Existing ticket times and aircraft data take precedence. A new leg has a different route. */
export function mergeTrips(existing: Ticket[], additions: Ticket[]): Ticket[] {
  const rows = [...existing];
  for (const trip of additions) {
    const index = rows.findIndex((row) =>
      row.date === trip.date && normalizeFlightNumber(row.flight_number)?.normalized === trip.flight_number &&
      row.origin_iata === trip.origin_iata && row.dest_iata === trip.dest_iata,
    );
    if (index === -1) {
      rows.push(trip);
      continue;
    }
    const current = rows[index];
    if (current.registration && current.registration !== trip.registration) continue;
    if (current.aircraft_icao_type && current.aircraft_icao_type !== trip.aircraft_icao_type) continue;
    const updated = { ...current };
    if (trip.registration) updated.registration = trip.registration;
    if (trip.aircraft_icao_type) updated.aircraft_icao_type = trip.aircraft_icao_type;
    if (!current.dep_time && !current.arr_time && trip.dep_time && trip.arr_time) {
      Object.assign(updated, { dep_time: trip.dep_time, arr_time: trip.arr_time, arr_day_offset: trip.arr_day_offset });
    }
    rows[index] = updated;
  }
  return rows;
}

async function main(args: string[]) {
  const [file, flight, date, option] = args;
  if (!file || !flight || !date || args.length > 4 || (option && option !== "--dry-run")) {
    throw new Error("Cách dùng: npm run lookup:us -- BTS.csv UA292 2025-04-03 [--dry-run]");
  }
  const db = new Database(dbPath(), { readonly: true, fileMustExist: true });
  const zone = db.prepare<[string], { tz: string }>("SELECT tz FROM airports WHERE iata = ?");
  const rows = await findUsTrips(file, flight, date, (code) => zone.get(code)?.tz).finally(() => db.close());
  if (!rows.length) {
    console.log("Không tìm thấy chuyến bay phù hợp trong tệp.");
    return;
  }
  for (const row of rows) {
    if (!row.registration) continue;
    const aircraft = await aircraftByReg(row.registration);
    if (aircraft?.icao_type && /^[A-Z0-9]{2,4}$/.test(aircraft.icao_type)) row.aircraft_icao_type = aircraft.icao_type;
  }
  console.table(rows);
  if (option === "--dry-run") return;

  const output = path.resolve("data/tickets.local.json");
  const previous: unknown = fs.existsSync(output) ? JSON.parse(fs.readFileSync(output, "utf8")) : [];
  if (!Array.isArray(previous)) throw new Error("Dữ liệu vé phải là một mảng JSON.");
  for (const ticket of previous) ticketSchema.parse(ticket);
  const merged = mergeTrips(previous, rows);
  if (JSON.stringify(previous) === JSON.stringify(merged)) return;
  const temp = `${output}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(merged, null, 2) + "\n", { flag: "wx" });
  fs.renameSync(temp, output);
  console.log("Đã cập nhật data/tickets.local.json.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
