// SR-F-01..04, §4.4 Hình 8. Library form of `npm run setup` (used by the script and by tests).
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { getDb, getSqlite, runMigrations } from "../db/client";
import { aircraftTypes, airports, settings } from "../db/schema";
import { AIRCRAFT_TYPES } from "./aircraft-types";
import { parseAirportsCsv, SetupError } from "./airports";
import {
  AIRPORTS_CSV_URL_DEFAULT,
  AIRPORTS_CSV_URL_MIRROR,
  AIRPORTS_DOWNLOAD_TIMEOUT_MS,
  SETUP_VERSION,
} from "../rules/constants";
import { nowIso } from "../clock";

export { SetupError };

export interface SetupOptions {
  /** http(s) URL, file:// URL, or plain file path. Default: AIRPORTS_CSV_URL env, then OurAirports. */
  source?: string;
  log?: (line: string) => void;
}

export interface SetupResult {
  airports: number;
  aircraftTypes: number;
  source: string;
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(AIRPORTS_DOWNLOAD_TIMEOUT_MS) });
  if (!res.ok) throw new SetupError(`Tải file sân bay lỗi HTTP ${res.status}: ${url}`);
  return await res.text();
}

async function readSource(src: string): Promise<string> {
  if (/^https?:\/\//i.test(src)) {
    try {
      return await fetchText(src);
    } catch (e) {
      if (e instanceof SetupError) throw e;
      throw new SetupError(`Không tải được file sân bay (${(e as Error).message}): ${src}`);
    }
  }
  const file = src.startsWith("file://") ? new URL(src).pathname : path.resolve(process.cwd(), src);
  if (!fs.existsSync(file)) throw new SetupError(`Không tìm thấy file sân bay: ${file}`);
  return fs.readFileSync(file, "utf8");
}

/** Download + parse. Uses the GitHub mirror only when the default URL was used and failed. */
async function loadAirportsText(opts: SetupOptions): Promise<{ text: string; source: string }> {
  const explicit = opts.source ?? process.env.AIRPORTS_CSV_URL?.trim();
  if (explicit) return { text: await readSource(explicit), source: explicit };
  try {
    return { text: await readSource(AIRPORTS_CSV_URL_DEFAULT), source: AIRPORTS_CSV_URL_DEFAULT };
  } catch (e) {
    opts.log?.(`${(e as Error).message}. Thử bản sao trên GitHub...`);
    return { text: await readSource(AIRPORTS_CSV_URL_MIRROR), source: AIRPORTS_CSV_URL_MIRROR };
  }
}

/**
 * Creates missing tables, then upserts airports and aircraft types in one transaction.
 * Never deletes from `flights`. On any error before the transaction commits, `airports` is unchanged.
 */
export async function runSetup(opts: SetupOptions = {}): Promise<SetupResult> {
  runMigrations();
  const { text, source } = await loadAirportsText(opts);
  const list = parseAirportsCsv(text);
  if (list.length === 0) throw new SetupError(`File sân bay không có dòng hợp lệ: ${source}`);

  const db = getDb();
  const sqlite = getSqlite();
  const tx = sqlite.transaction(() => {
    for (const a of list) {
      db.insert(airports)
        .values(a)
        .onConflictDoUpdate({
          target: airports.iata,
          set: {
            icao: a.icao,
            name: a.name,
            city: a.city,
            country_iso: a.country_iso,
            lat: a.lat,
            lon: a.lon,
            size: a.size,
            tz: a.tz,
            name_search: a.name_search,
          },
        })
        .run();
    }
    for (const t of AIRCRAFT_TYPES) {
      db.insert(aircraftTypes)
        .values(t)
        .onConflictDoUpdate({
          target: aircraftTypes.icao_type,
          set: { name: t.name, manufacturer: t.manufacturer, family: t.family },
        })
        .run();
    }
    const at = nowIso();
    for (const [key, value] of [
      ["setup_version", SETUP_VERSION],
      ["setup_at", at],
    ] as const) {
      db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run();
    }
    db.insert(settings).values({ key: "unit", value: "km" }).onConflictDoNothing().run();
  });
  tx();

  const count = (t: "airports" | "aircraft_types") =>
    (db.get<{ n: number }>(sql.raw(`SELECT COUNT(*) AS n FROM ${t}`)) as { n: number }).n;
  return { airports: count("airports"), aircraftTypes: count("aircraft_types"), source };
}
