// SRS §4.5, Bảng 16 and 17. Column keys are snake_case on purpose (see lib/types.ts).
import { sql } from "drizzle-orm";
import { check, index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const airports = sqliteTable(
  "airports",
  {
    iata: text("iata").primaryKey(),
    icao: text("icao"),
    name: text("name").notNull(),
    city: text("city"),
    country_iso: text("country_iso"),
    lat: real("lat").notNull(),
    lon: real("lon").notNull(),
    size: text("size", { enum: ["large", "medium", "small"] }).notNull(),
    tz: text("tz").notNull(),
    name_search: text("name_search").notNull(),
  },
  (t) => [index("airports_icao_idx").on(t.icao), index("airports_name_search_idx").on(t.name_search)],
);

export const aircraftTypes = sqliteTable("aircraft_types", {
  icao_type: text("icao_type").primaryKey(),
  name: text("name").notNull(),
  manufacturer: text("manufacturer").notNull(),
  family: text("family").notNull(),
});

export const flights = sqliteTable(
  "flights",
  {
    id: text("id").primaryKey(),
    flight_number: text("flight_number"),
    airline_name: text("airline_name"),
    airline_iata: text("airline_iata"),
    airline_icao: text("airline_icao"),
    date: text("date").notNull(),
    origin_iata: text("origin_iata")
      .notNull()
      .references(() => airports.iata),
    dest_iata: text("dest_iata")
      .notNull()
      .references(() => airports.iata),
    dep_local: text("dep_local"),
    arr_local: text("arr_local"),
    duration_min: integer("duration_min").notNull(),
    duration_source: text("duration_source", { enum: ["times", "manual", "estimated"] }).notNull(),
    distance_km: real("distance_km").notNull(),
    aircraft_icao_type: text("aircraft_icao_type"), // soft reference, no FK (§4.5)
    aircraft_name: text("aircraft_name"),
    registration: text("registration"),
    seat: text("seat"),
    seat_class: text("seat_class", { enum: ["economy", "premium_economy", "business", "first"] }),
    note: text("note"),
    lookup_source: text("lookup_source", { enum: ["ticket", "aerodatabox", "adsbdb", "manual"] }).notNull(),
    created_at: text("created_at").notNull(),
    updated_at: text("updated_at").notNull(),
  },
  (t) => [
    index("flights_date_idx").on(t.date),
    index("flights_fn_date_idx").on(t.flight_number, t.date),
    index("flights_origin_idx").on(t.origin_iata),
    index("flights_dest_idx").on(t.dest_iata),
    check("flights_diff_airports", sql`${t.origin_iata} <> ${t.dest_iata}`),
    check("flights_duration_range", sql`${t.duration_min} BETWEEN 1 AND 1440`),
  ],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const lookupCache = sqliteTable("lookup_cache", {
  key: text("key").primaryKey(),
  status: text("status", { enum: ["found", "not_found"] }).notNull(),
  payload: text("payload"),
  fetched_at: text("fetched_at").notNull(),
  expires_at: text("expires_at"),
});

export type FlightRow = typeof flights.$inferSelect;
export type AirportRow = typeof airports.$inferSelect;
export type AircraftTypeRow = typeof aircraftTypes.$inferSelect;
export type LookupCacheRow = typeof lookupCache.$inferSelect;
