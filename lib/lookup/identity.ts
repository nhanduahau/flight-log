import { normalizeFlightNumber } from "../rules/flight-number";
import type { FlightNumberParts } from "../types";

/** A provider may use the other airline designator, e.g. HVN253 for VN253.
 * Require an explicit IATA ↔ ICAO mapping before accepting the alternate form. */
export function sameFlight(
  requested: FlightNumberParts,
  number: string | null,
  airline: { iata: string | null; icao: string | null },
): boolean {
  const actual = number && normalizeFlightNumber(number);
  if (!actual || actual.number !== requested.number || actual.suffix !== requested.suffix) return false;
  const requestedAirline = airline[requested.kind]?.toUpperCase();
  if (requestedAirline && requestedAirline !== requested.code) return false;
  if (requested.kind === actual.kind) return requested.code === actual.code;
  return requestedAirline === requested.code && airline[actual.kind]?.toUpperCase() === actual.code;
}
