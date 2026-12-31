// SettingsService (§3.3). Unit, setup version, health.
import { dbFileExists, getSqlite } from "../db/client";
import type { HealthResponse, SettingsResponse, Unit } from "../types";

function setupVersion(): string | null {
  if (!dbFileExists()) return null;
  try {
    const row = getSqlite().prepare("SELECT value FROM settings WHERE key = 'setup_version'").get() as
      | { value: string }
      | undefined;
    return row?.value ?? null;
  } catch {
    return null; // tables missing or file unreadable
  }
}

/** SR-F-05: true when settings.setup_version exists. Never creates the DB file and never throws. */
export function isSetup(): boolean {
  return setupVersion() !== null;
}

function countOf(table: "airports" | "aircraft_types"): number {
  try {
    return (getSqlite().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
  } catch {
    return 0;
  }
}

export function getHealth(): HealthResponse {
  const version = setupVersion();
  if (version === null) {
    const exists = dbFileExists();
    return {
      setup: false,
      setup_version: null,
      airports: exists ? countOf("airports") : 0,
      aircraft_types: exists ? countOf("aircraft_types") : 0,
    };
  }
  return { setup: true, setup_version: version, airports: countOf("airports"), aircraft_types: countOf("aircraft_types") };
}

export function getSettings(): SettingsResponse {
  const row = getSqlite().prepare("SELECT value FROM settings WHERE key = 'unit'").get() as { value: string } | undefined;
  return { unit: row?.value === "mi" ? "mi" : "km" };
}

/** SR-F-47: only the display unit changes; stored distances stay in km. */
export function updateSettings(unit: Unit): SettingsResponse {
  getSqlite()
    .prepare("INSERT INTO settings (key, value) VALUES ('unit', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(unit);
  return getSettings();
}
