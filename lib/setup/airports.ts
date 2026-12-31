// SR-F-02, BR-08: parse and filter OurAirports airports.csv.
import Papa from "papaparse";
import tzlookup from "tz-lookup";
import type { Airport, AirportSize } from "../types";
import { foldText } from "../rules/text";

export const REQUIRED_COLUMNS = [
  "ident",
  "type",
  "name",
  "latitude_deg",
  "longitude_deg",
  "iso_country",
  "municipality",
  "scheduled_service",
  "iata_code",
] as const;

export class SetupError extends Error {}

type Raw = Record<(typeof REQUIRED_COLUMNS)[number], string>;

const SIZE_RANK: Record<string, number> = { large_airport: 3, medium_airport: 2, small_airport: 1 };

function sizeOf(type: string): AirportSize {
  return type === "large_airport" ? "large" : type === "medium_airport" ? "medium" : "small";
}

/** BR-08 eligibility of one row. */
export function isEligible(r: Pick<Raw, "iata_code" | "type" | "scheduled_service">): boolean {
  return (
    /^[A-Z]{3}$/.test(r.iata_code ?? "") &&
    r.type !== "closed" &&
    (r.type === "large_airport" || r.type === "medium_airport" || r.scheduled_service === "yes")
  );
}

/** True when `a` should win over `b` for the same IATA code (BR-08 tie rule). */
function better(a: Raw, b: Raw): boolean {
  const sa = SIZE_RANK[a.type] ?? 0;
  const sb = SIZE_RANK[b.type] ?? 0;
  if (sa !== sb) return sa > sb;
  return a.scheduled_service === "yes" && b.scheduled_service !== "yes";
}

/** Parse CSV text, check columns, filter BR-08, dedupe by IATA, add tz and name_search. */
export function parseAirportsCsv(text: string): Airport[] {
  const parsed = Papa.parse<Raw>(text.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: true });
  const fields = parsed.meta.fields ?? [];
  const missing = REQUIRED_COLUMNS.filter((c) => !fields.includes(c));
  if (missing.length) throw new SetupError(`File sân bay thiếu cột: ${missing.join(", ")}`);

  const byIata = new Map<string, Raw>();
  for (const r of parsed.data) {
    if (!isEligible(r)) continue;
    const lat = Number(r.latitude_deg);
    const lon = Number(r.longitude_deg);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const prev = byIata.get(r.iata_code);
    if (!prev || better(r, prev)) byIata.set(r.iata_code, r);
  }

  const out: Airport[] = [];
  for (const r of byIata.values()) {
    const lat = Number(r.latitude_deg);
    const lon = Number(r.longitude_deg);
    const city = r.municipality?.trim() || null;
    out.push({
      iata: r.iata_code,
      icao: r.ident?.trim() || null,
      name: r.name.trim(),
      city,
      country_iso: r.iso_country?.trim() || null,
      lat,
      lon,
      size: sizeOf(r.type),
      tz: tzlookup(lat, lon),
      name_search: foldText(`${r.name} ${city ?? ""}`),
    });
  }
  out.sort((a, b) => a.iata.localeCompare(b.iata));
  return out;
}
