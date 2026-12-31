// Zod schemas for request shapes (SR-NF-08). Business rules live in validate.ts.
import { z } from "zod";

export const flightInputSchema = z.looseObject({
  flight_number: z.string().nullish(),
  airline_name: z.string().nullish(),
  airline_iata: z.string().nullish(),
  airline_icao: z.string().nullish(),
  date: z.string().nullish(),
  origin_iata: z.string().nullish(),
  dest_iata: z.string().nullish(),
  dep_time: z.string().nullish(),
  arr_time: z.string().nullish(),
  arr_day_offset: z.coerce.number().int().nullish(),
  duration_min: z.coerce.number().nullish(),
  duration_manual: z.boolean().nullish(),
  aircraft_icao_type: z.string().nullish(),
  aircraft_name: z.string().nullish(),
  registration: z.string().nullish(),
  seat: z.string().nullish(),
  seat_class: z.string().nullish(),
  note: z.string().nullish(),
  lookup_source: z.string().nullish(),
});

export const listQuerySchema = z.object({
  year: z.string().regex(/^\d{4}$/).optional(),
  q: z.string().max(100).optional(),
  aircraft: z.string().max(10).optional(),
  route: z.string().max(10).optional(),
  sort: z.enum(["date", "flight_number", "distance", "duration"]).optional(),
  order: z.enum(["asc", "desc"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  cursor: z.string().max(20).optional(),
});

export const lookupQuerySchema = z.object({
  flightNumber: z.string().max(20),
  date: z.string().max(20),
});

export const settingsSchema = z.object({ unit: z.enum(["km", "mi"]) });
