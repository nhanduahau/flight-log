// Default RefData backed by the SQLite reference tables (airports, aircraft_types).
import { eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { aircraftTypes, airports } from "../db/schema";
import type { AircraftType, Airport } from "../types";
import type { RefData } from "./types";

// Common IATA equipment codes on itineraries. Ambiguous family codes (e.g. 787) are omitted.
const EQUIPMENT = new Map(Object.entries({
  "319": "A319", "320": "A320", "321": "A321", "32N": "A20N", "32Q": "A21N",
  "332": "A332", "333": "A333", "339": "A339", "359": "A359", "351": "A35K", "388": "A388",
  "738": "B738", "73H": "B738", "739": "B739", "7M8": "B38M", "7M9": "B39M",
  "77W": "B77W", "77L": "B77L", "788": "B788", "789": "B789", "78X": "B78X",
}));

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\b(a3(?:19|20|21))[- ](?:\d{3}nx?\b|neo\b)/g, "$1neo")
    .replace(/\b(a3(?:30|50))[- ](\d{1,2})\d\d\b/g, "$1-$200")
    .replace(/\bb(7\d7)(?=[- ])/g, "$1")
    .replace(/\b737[- ](7|8|9|10)[- ]max\b/g, "737 max $1")
    .replace(/\b737[- ]max[- ]?(7|8|9|10)\b/g, "737 max $1")
    .replace(/\b737[- ]([6789])[a-z0-9]{2}(?:er)?\b/g, "737-$100")
    .replace(/\s+/g, " ")
    .trim();
}

/** "Airbus A321-200" -> "Airbus A321", "A321-231" -> "A321". Null when there is no such suffix. */
function stripVariant(s: string): string | null {
  const out = s.replace(/-\d{3}[a-z]?$/i, "");
  return out !== s ? out : null;
}

function withoutManufacturer(t: AircraftType): string {
  const n = norm(t.name);
  const m = norm(t.manufacturer);
  return n.startsWith(m + " ") ? n.slice(m.length + 1) : n;
}

function startsAtBoundary(s: string, prefix: string): boolean {
  if (!prefix || !s.startsWith(prefix)) return false;
  return s.length === prefix.length || !/[a-z0-9]/.test(s[prefix.length]);
}

/**
 * Best aircraft type for a free-text model name. Order: exact name, exact ICAO code,
 * name without manufacturer ("737-800"), then the same after stripping a "-NNN" variant,
 * then the longest type name that the model starts with ("Boeing 787-9 Dreamliner" -> B789).
 */
export function matchAircraftByName(types: AircraftType[], model: string): AircraftType | null {
  const m = norm(model);
  if (!m) return null;
  const equipment = EQUIPMENT.get(m.toUpperCase());
  if (equipment) return types.find((type) => type.icao_type === equipment) ?? null;
  const exact = (q: string): AircraftType | null =>
    types.find((t) => norm(t.name) === q) ??
    types.find((t) => t.icao_type.toLowerCase() === q) ??
    types.find((t) => withoutManufacturer(t) === q) ??
    null;

  const stripped = stripVariant(m);
  const direct = exact(m) ?? (stripped ? exact(stripped) : null);
  if (direct) return direct;

  let best: AircraftType | null = null;
  let bestLen = 0;
  for (const q of stripped ? [m, stripped] : [m]) {
    for (const t of types) {
      for (const cand of [norm(t.name), withoutManufacturer(t)]) {
        if (cand.length > bestLen && startsAtBoundary(q, cand)) {
          best = t;
          bestLen = cand.length;
        }
      }
    }
  }
  return best;
}

function toAirport(r: typeof airports.$inferSelect): Airport {
  return { ...r, size: r.size as Airport["size"] };
}

/** RefData reading the current DB connection. aircraft_types is loaded once per instance. */
export function createDbRef(): RefData {
  let types: AircraftType[] | null = null;
  const allTypes = (): AircraftType[] => (types ??= getDb().select().from(aircraftTypes).all());
  return {
    airportByIata(iata) {
      const code = iata.trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(code)) return null;
      const r = getDb().select().from(airports).where(eq(airports.iata, code)).get();
      return r ? toAirport(r) : null;
    },
    airportByIcao(icao) {
      const code = icao.trim().toUpperCase();
      if (!/^[A-Z0-9]{3,4}$/.test(code)) return null;
      const r = getDb().select().from(airports).where(eq(airports.icao, code)).orderBy(airports.iata).limit(1).get();
      return r ? toAirport(r) : null;
    },
    aircraftByType(icaoType) {
      const code = icaoType.trim().toUpperCase();
      return allTypes().find((t) => t.icao_type === code) ?? null;
    },
    aircraftByName(model) {
      return matchAircraftByName(allTypes(), model);
    },
  };
}
