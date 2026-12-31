// BR-02, §4.7.1
import type { FlightNumberParts } from "../types";

// The SRS pattern ^([A-Z0-9]{2}|[A-Z]{3})([0-9]{1,4})([A-Z]?)$ split into its two branches,
// so a 2-char code is tried first and the 3-letter (ICAO) code only when that fails.
// Example: "HVN253" fails as "HV" + "N253", then parses as HVN / 253.
const IATA_RE = /^([A-Z0-9]{2})([0-9]{1,4})([A-Z]?)$/;
const ICAO_RE = /^([A-Z]{3})([0-9]{1,4})([A-Z]?)$/;

function build(code: string, kind: FlightNumberParts["kind"], rawNumber: string, suffix: string): FlightNumberParts | null {
  const number = rawNumber.replace(/^0+/, "");
  if (number === "") return null; // "VN0", "VN000"
  return { code, kind, number, suffix, normalized: code + number + suffix };
}

/** Returns parts, or null when the input is not a valid flight number (E-FN). */
export function normalizeFlightNumber(input: string): FlightNumberParts | null {
  if (typeof input !== "string") return null;
  const s = input.toUpperCase().replace(/[\s-]+/g, "");
  const iata = IATA_RE.exec(s);
  if (iata && /[A-Z]/.test(iata[1])) {
    const parts = build(iata[1], "iata", iata[2], iata[3]);
    if (parts) return parts;
  }
  const icao = ICAO_RE.exec(s);
  if (icao) return build(icao[1], "icao", icao[2], icao[3]);
  return null;
}

/** Callsign for adsbdb: ICAO airline code + number + suffix (BR-03). */
export function toCallsign(icaoCode: string, parts: FlightNumberParts): string {
  return icaoCode.trim().toUpperCase() + parts.number + parts.suffix;
}
