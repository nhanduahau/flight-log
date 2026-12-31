// Demo (§5.1 Bảng 30) and benchmark (SR-NF-03) data, shared by scripts/seed-*.ts and tests.
import { getSqlite } from "../db/client";
import { todayLocal } from "../clock";
import { composeLocal } from "../rules/duration";
import { dedupeKey } from "../rules/dedupe";
import { DEMO_FLIGHTS } from "../setup/demo-flights";
import type { FlightInput } from "../types";
import { allFlights, createFlight, insertFlightRow, prepareFlight } from "./flight-service";

export interface SeedDemoResult {
  added: number;
  skipped: number;
  /** ref (F1..F8) -> id of the inserted (or already present) flight */
  ids: Record<string, string>;
}

function inputKey(f: FlightInput): string {
  return dedupeKey({
    flight_number: f.flight_number ?? null,
    date: f.date,
    origin_iata: f.origin_iata,
    dest_iata: f.dest_iata,
    dep_local: composeLocal(f.date, f.dep_time ?? null),
  });
}

/** Inserts F1..F8 through createFlight; a flight whose BR-14 key already exists is skipped (idempotent). */
export function seedDemoFlights(): SeedDemoResult {
  const existing = new Map<string, string>();
  for (const f of allFlights()) existing.set(dedupeKey(f), f.id);
  const ids: Record<string, string> = {};
  let added = 0;
  let skipped = 0;
  for (const { ref, ...input } of DEMO_FLIGHTS) {
    const key = inputKey(input);
    const found = existing.get(key);
    if (found) {
      ids[ref] = found;
      skipped++;
      continue;
    }
    const v = createFlight(input, { allowDuplicate: true });
    existing.set(key, v.id);
    ids[ref] = v.id;
    added++;
  }
  return { added, skipped, ids };
}

/** mulberry32: small deterministic PRNG. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const AIRLINES: { name: string; iata: string; icao: string }[] = [
  { name: "Vietnam Airlines", iata: "VN", icao: "HVN" },
  { name: "Vietjet", iata: "VJ", icao: "VJC" },
  { name: "Bamboo Airways", iata: "QH", icao: "BAV" },
  { name: "United", iata: "UA", icao: "UAL" },
  { name: "Singapore Airlines", iata: "SQ", icao: "SIA" },
  { name: "Japan Airlines", iata: "JL", icao: "JAL" },
  { name: "Korean Air", iata: "KE", icao: "KAL" },
  { name: "Qatar Airways", iata: "QR", icao: "QTR" },
];

const pad = (n: number) => String(n).padStart(2, "0");

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

export const BENCH_SEED = 20261116;

/** Deterministic random flights (fixed seed). Uses large airports when the table has at least 20. */
export function generateBenchInputs(count: number, seed = BENCH_SEED): FlightInput[] {
  const db = getSqlite();
  let codes = (db.prepare("SELECT iata FROM airports WHERE size = 'large' ORDER BY iata").all() as { iata: string }[]).map(
    (r) => r.iata,
  );
  if (codes.length < 20) codes = (db.prepare("SELECT iata FROM airports ORDER BY iata").all() as { iata: string }[]).map((r) => r.iata);
  const types = (db.prepare("SELECT icao_type FROM aircraft_types ORDER BY icao_type").all() as { icao_type: string }[]).map(
    (r) => r.icao_type,
  );
  if (codes.length < 2) return [];
  const rnd = prng(seed);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
  const start = "2015-01-01";
  const span = Math.max(0, daysBetween(start, todayLocal()));
  const out: FlightInput[] = [];
  for (let i = 0; i < count; i++) {
    const origin = pick(codes);
    let dest = pick(codes);
    while (dest === origin) dest = pick(codes);
    const al = pick(AIRLINES);
    const withNumber = rnd() < 0.9;
    const withTime = rnd() < 0.7;
    out.push({
      flight_number: withNumber ? `${al.iata}${1 + Math.floor(rnd() * 9999)}` : null,
      airline_name: withNumber ? al.name : null,
      airline_iata: withNumber ? al.iata : null,
      airline_icao: withNumber ? al.icao : null,
      date: addDays(start, Math.floor(rnd() * (span + 1))),
      origin_iata: origin,
      dest_iata: dest,
      dep_time: withTime ? `${pad(Math.floor(rnd() * 24))}:${pad(Math.floor(rnd() * 12) * 5)}` : null,
      aircraft_icao_type: rnd() < 0.85 && types.length ? pick(types) : null,
      seat: rnd() < 0.5 ? `${1 + Math.floor(rnd() * 60)}${"ABCDEFGHJK"[Math.floor(rnd() * 10)]}` : null,
      lookup_source: "manual",
    });
  }
  return out;
}

/**
 * Inserts `count` bench flights in one transaction through the same pipeline (no dedupe).
 * A generated flight that fails BR-01/BR-07 (for example an estimated duration over 24 h) is replaced by the next one.
 */
export function seedBench(count: number, seed = BENCH_SEED): number {
  const sqlite = getSqlite();
  let inserted = 0;
  const tx = sqlite.transaction(() => {
    let batch = 0;
    while (inserted < count && batch < 50) {
      const inputs = generateBenchInputs(count - inserted, seed + batch);
      if (inputs.length === 0) break;
      for (const input of inputs) {
        const p = prepareFlight(input);
        if (!p.ok) continue;
        insertFlightRow(p.row);
        inserted++;
      }
      batch++;
    }
  });
  tx();
  return inserted;
}
