// BR-07 §4.7.5
import { DateTime } from "luxon";
import type { DurationSource } from "../types";
import { EST_OVERHEAD_MIN, EST_SPEED_KMH, MAX_DURATION, MIN_DURATION } from "./constants";

export interface DurationArgs {
  duration_min?: number | null;
  duration_manual?: boolean;
  dep_local?: string | null; // YYYY-MM-DDTHH:mm
  arr_local?: string | null; // YYYY-MM-DDTHH:mm
  origin_tz?: string | null;
  dest_tz?: string | null;
  distance_km: number;
}

export type DurationResult =
  | { ok: true; minutes: number; source: DurationSource }
  | { ok: false; code: "E-DURATION"; field: "arr_time" | "duration_min" };

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for an integer number of minutes within MIN_DURATION..MAX_DURATION. */
export function isValidDurationMin(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= MIN_DURATION && n <= MAX_DURATION;
}

export function computeDuration(args: DurationArgs): DurationResult {
  // (1) manual
  if (args.duration_manual && args.duration_min != null) {
    const m = args.duration_min;
    if (!isValidDurationMin(m)) return { ok: false, code: "E-DURATION", field: "duration_min" };
    return { ok: true, minutes: m, source: "manual" };
  }
  // (2) times, converted to UTC with each airport's zone; luxon handles DST gaps and overlaps.
  if (args.dep_local && args.arr_local && args.origin_tz && args.dest_tz) {
    const dep = DateTime.fromISO(args.dep_local, { zone: args.origin_tz });
    const arr = DateTime.fromISO(args.arr_local, { zone: args.dest_tz });
    if (dep.isValid && arr.isValid) {
      const m = Math.round(arr.diff(dep, "minutes").minutes);
      if (!isValidDurationMin(m)) return { ok: false, code: "E-DURATION", field: "arr_time" };
      return { ok: true, minutes: m, source: "times" };
    }
    // Unknown zone or unparseable time: fall through to the estimate.
  }
  // (3) estimated. Clamped so a stored value always satisfies BR-01 (only matters past ~18,800 km).
  const est = estimateDurationMin(args.distance_km);
  return { ok: true, minutes: Math.min(MAX_DURATION, Math.max(MIN_DURATION, est)), source: "estimated" };
}

/** round(km / 800 * 60 + 30) */
export function estimateDurationMin(distanceKm: number): number {
  return Math.round((distanceKm / EST_SPEED_KMH) * 60 + EST_OVERHEAD_MIN);
}

function addDays(date: string, days: number): string | null {
  const m = DATE_RE.exec(date);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

function dayDiff(from: string, to: string): number | null {
  const a = Date.parse(from + "T00:00:00Z");
  const b = Date.parse(to + "T00:00:00Z");
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

/** dep_local = date + "T" + dep_time; arr_local = (date + offset days) + "T" + arr_time. null when time missing. */
export function composeLocal(date: string, time: string | null | undefined, dayOffset?: number | null): string | null {
  if (time == null) return null;
  const t = time.trim();
  if (!TIME_RE.test(t)) return null;
  const offset = dayOffset ?? 0;
  if (!Number.isInteger(offset) || offset < -1 || offset > 2) return null;
  const day = addDays(date, offset);
  return day === null ? null : `${day}T${t}`;
}

/** Inverse of composeLocal for the edit form: { dep_time, arr_time, arr_day_offset }. */
export function splitLocal(date: string, dep_local: string | null, arr_local: string | null): { dep_time: string | null; arr_time: string | null; arr_day_offset: number } {
  const time = (s: string | null) => (s && s.length >= 16 ? s.slice(11, 16) : null);
  let arr_day_offset = 0;
  if (arr_local && arr_local.length >= 10) arr_day_offset = dayDiff(date, arr_local.slice(0, 10)) ?? 0;
  return { dep_time: time(dep_local), arr_time: time(arr_local), arr_day_offset };
}
