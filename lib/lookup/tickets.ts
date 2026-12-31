// Optional server-only reference file. It never populates the personal flight log.
import fs from "node:fs";
import { z } from "zod";
import { isTestEnv } from "../config";
import { composeLocal } from "../rules/duration";
import { normalizeFlightNumber } from "../rules/flight-number";
import { ARR_DAY_OFFSET_MAX, ARR_DAY_OFFSET_MIN } from "../rules/validate";
import type { FlightNumberParts } from "../types";
import type { ProviderLeg } from "./types";

const code = z.string().regex(/^[A-Z]{3}$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const ticketSchema = z.object({
  flight_number: z.string().refine((s) => normalizeFlightNumber(s) !== null),
  date: z.iso.date(),
  origin_iata: code,
  dest_iata: code,
  dep_time: time.nullish(),
  arr_time: time.nullish(),
  arr_day_offset: z.number().int().min(ARR_DAY_OFFSET_MIN).max(ARR_DAY_OFFSET_MAX).nullish(),
  airline_icao: code.nullish(),
  airline_name: z.string().max(80).nullish(),
  aircraft_icao_type: z.string().regex(/^[A-Z0-9]{2,4}$/).nullish(),
  aircraft_name: z.string().max(80).nullish(),
  registration: z.string().regex(/^[A-Z0-9-]{2,10}$/).nullish(),
}).refine((t) => t.origin_iata !== t.dest_iata);

export type Ticket = z.infer<typeof ticketSchema>;

function readRows(): unknown[] {
  // Tests must never see personal data, even when run beside a live database.
  const file = isTestEnv() ? process.env.TEST_TICKETS_FILE : "data/tickets.local.json";
  if (!file) return [];
  try {
    const rows: unknown = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    if (Array.isArray(rows)) return rows;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
  }
  // Avoid logging file contents or leaking itinerary details on a parse error.
  console.warn("Không đọc được dữ liệu tra cứu từ vé trên máy.");
  return [];
}

export function lookupTickets(parts: FlightNumberParts, date: string): ProviderLeg[] {
  const matches: ProviderLeg[] = [];
  const seen = new Set<string>();
  for (const row of readRows()) {
    if (!row || typeof row !== "object" || !("date" in row) || row.date !== date) continue;
    const parsed = ticketSchema.safeParse(row);
    if (!parsed.success) continue;
    const t = parsed.data;
    const fn = normalizeFlightNumber(t.flight_number)!;
    const icao = fn.kind === "icao" ? fn.code : t.airline_icao ?? null;
    if (fn.number !== parts.number || fn.suffix !== parts.suffix) continue;
    if (fn.code !== parts.code && icao !== parts.code) continue;

    const leg: ProviderLeg = {
      flight_number: parts.normalized,
      airline_name: t.airline_name ?? null,
      airline_iata: fn.kind === "iata" ? fn.code : null,
      airline_icao: icao,
      origin: { iata: t.origin_iata, icao: null },
      dest: { iata: t.dest_iata, icao: null },
      dep_local: composeLocal(date, t.dep_time),
      arr_local: composeLocal(date, t.arr_time, t.arr_day_offset),
      aircraft_icao_type: t.aircraft_icao_type ?? null,
      aircraft_model: t.aircraft_name ?? null,
      registration: t.registration ?? null,
    };
    const key = JSON.stringify(leg);
    if (!seen.has(key)) matches.push(leg);
    seen.add(key);
  }
  return matches;
}
