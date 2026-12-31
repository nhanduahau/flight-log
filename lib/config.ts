// Server-only configuration. Never import from a client component (SR-F-14).
// Values are read on each call so tests can switch them; in production they
// come from .env.local, which Next loads once at start.
import path from "node:path";

export function isTestEnv(): boolean {
  // NODE_ENV=test for Vitest. FLIGHTLOG_ENV=test lets Playwright run the real
  // Next server (which forces NODE_ENV) with lookup fixtures.
  return process.env.NODE_ENV === "test" || process.env.FLIGHTLOG_ENV === "test";
}

export function aerodataboxKey(): string | null {
  const k = process.env.AERODATABOX_API_KEY?.trim();
  return k ? k : null;
}

/** Fixture dir for lookup providers; only honoured in test env (§4.1, Bảng 11). */
export function lookupFixturesDir(): string | null {
  if (!isTestEnv()) return null;
  const d = process.env.LOOKUP_FIXTURES_DIR?.trim();
  return d ? path.resolve(process.cwd(), d) : null;
}

export function airportsCsvUrl(): string | null {
  return process.env.AIRPORTS_CSV_URL?.trim() || null;
}
