// ReferenceDataService (§3.3): airport search (BR-09, §4.7.6) and aircraft type search (SR-F-24).
import { getSqlite } from "../db/client";
import { rankAirports } from "../rules/airport-rank";
import { SEARCH_LIMIT } from "../rules/constants";
import { foldText } from "../rules/text";
import type { AircraftType, Airport } from "../types";

/** Escapes LIKE wildcards; queries use ESCAPE '\'. */
export function likeEscape(s: string): string {
  return s.replace(/[\\%_]/g, (c) => "\\" + c);
}

const CANDIDATE_SQL = `
SELECT iata, icao, name, city, country_iso, lat, lon, size, tz, name_search
FROM airports
WHERE iata = @Q OR icao = @Q OR iata LIKE @Qp ESCAPE '\\' OR name_search LIKE @fc ESCAPE '\\'
ORDER BY
  CASE
    WHEN iata = @Q THEN 1
    WHEN icao = @Q THEN 2
    WHEN iata LIKE @Qp ESCAPE '\\' THEN 3
    WHEN fl_fold(city) LIKE @fp ESCAPE '\\' THEN 4
    ELSE 5
  END,
  CASE size WHEN 'large' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
  name
LIMIT 200`;

/** SR-F-23: SQL candidates (max 200), then BR-09 ranking from lib/rules, max 8. */
export function searchAirports(q: string): Airport[] {
  const f = foldText(q ?? "");
  if (!f) return [];
  const Q = f.toUpperCase();
  const e = likeEscape(f);
  const rows = getSqlite()
    .prepare(CANDIDATE_SQL)
    .all({ Q, Qp: likeEscape(Q) + "%", fc: "%" + e + "%", fp: e + "%" }) as Airport[];
  return rankAirports(q, rows, SEARCH_LIMIT);
}

/**
 * SR-F-24: match code or name, case-insensitive. Rank: exact code, code prefix, then code/name contains;
 * ties by code A-Z. Max 8.
 */
export function searchAircraftTypes(q: string): AircraftType[] {
  const f = foldText(q ?? "");
  if (!f) return [];
  const all = getSqlite()
    .prepare("SELECT icao_type, name, manufacturer, family FROM aircraft_types")
    .all() as AircraftType[];
  const scored: { t: AircraftType; r: number }[] = [];
  for (const t of all) {
    const code = t.icao_type.toLowerCase();
    const name = foldText(t.name);
    let r: number | null = null;
    if (code === f) r = 0;
    else if (code.startsWith(f)) r = 1;
    else if (code.includes(f) || name.includes(f)) r = 2;
    if (r !== null) scored.push({ t, r });
  }
  scored.sort((a, b) => a.r - b.r || a.t.icao_type.localeCompare(b.t.icao_type));
  return scored.slice(0, SEARCH_LIMIT).map((s) => s.t);
}

export function airportExists(iata: string): boolean {
  if (typeof iata !== "string" || !iata) return false;
  return getSqlite().prepare("SELECT 1 FROM airports WHERE iata = ?").get(iata.trim().toUpperCase()) !== undefined;
}

export function getAirport(iata: string): Airport | null {
  if (typeof iata !== "string" || !iata) return null;
  const row = getSqlite()
    .prepare("SELECT iata, icao, name, city, country_iso, lat, lon, size, tz, name_search FROM airports WHERE iata = ?")
    .get(iata.trim().toUpperCase()) as Airport | undefined;
  return row ?? null;
}

export function getAircraftType(icaoType: string): AircraftType | null {
  if (!icaoType) return null;
  const row = getSqlite()
    .prepare("SELECT icao_type, name, manufacturer, family FROM aircraft_types WHERE icao_type = ?")
    .get(icaoType.trim().toUpperCase()) as AircraftType | undefined;
  return row ?? null;
}
