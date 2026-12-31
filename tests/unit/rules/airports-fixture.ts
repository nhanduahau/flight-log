// Test helper: real OurAirports rows from tests/fixtures/files/airports-small.csv (read-only, no network).
import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import type { AirportSize } from "@/lib/types";
import type { RankCandidate } from "@/lib/rules/airport-rank";

interface CsvRow {
  ident: string;
  type: string;
  name: string;
  latitude_deg: string;
  longitude_deg: string;
  municipality: string;
  iata_code: string;
}

export interface FixtureAirport extends RankCandidate { lat: number; lon: number }

const SIZES: Record<string, AirportSize> = { large_airport: "large", medium_airport: "medium" };

let cache: Map<string, FixtureAirport> | null = null;

export function fixtureAirports(): Map<string, FixtureAirport> {
  if (cache) return cache;
  const file = path.resolve(__dirname, "../../fixtures/files/airports-small.csv");
  const parsed = Papa.parse<CsvRow>(fs.readFileSync(file, "utf8"), { header: true, skipEmptyLines: true });
  cache = new Map();
  for (const r of parsed.data) {
    if (!/^[A-Z]{3}$/.test(r.iata_code ?? "")) continue;
    cache.set(r.iata_code, {
      iata: r.iata_code,
      icao: r.ident || null,
      name: r.name,
      city: r.municipality || null,
      size: SIZES[r.type] ?? "small",
      lat: Number(r.latitude_deg),
      lon: Number(r.longitude_deg),
    });
  }
  return cache;
}

export function ap(iata: string): FixtureAirport {
  const a = fixtureAirports().get(iata);
  if (!a) throw new Error(`airport ${iata} missing from fixture`);
  return a;
}
