// BR-13 §4.7.8. Pure; usable on client and server. All output vi-VN.
import type { Unit } from "../types";
import { EARTH_CIRCUMFERENCE_KM, EARTH_MOON_KM, KM_PER_MILE } from "./constants";

const LOCALE = "vi-VN";
const intFmt = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const decFmts = new Map<number, Intl.NumberFormat>();

function decFmt(digits: number): Intl.NumberFormat {
  let f = decFmts.get(digits);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    decFmts.set(digits, f);
  }
  return f;
}

/** Whole minutes, never -0. Averages can be fractional (262.9 -> 263). */
function wholeMinutes(min: number): number {
  return Math.max(0, Math.round(min)) + 0;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Integer with vi-VN grouping: 26192 -> "26.192". */
export function formatInt(n: number): string { return intFmt.format(Math.round(n) + 0); }
/** Fixed decimals vi-VN: (0.6536, 2) -> "0,65". */
export function formatDecimal(n: number, digits: number): string { return decFmt(digits).format(n); }
/** Distance rounded to unit: (26192.4,"km") -> "26.192 km"; (26192.4,"mi") -> "16.275 mi". */
export function formatDistance(km: number, unit: Unit): string { return `${formatDistanceValue(km, unit)} ${unit}`; }
/** Number only, no unit suffix: (12598.5,"km") -> "12.599". */
export function formatDistanceValue(km: number, unit: Unit): string { return formatInt(kmToUnit(km, unit)); }
export function kmToUnit(km: number, unit: Unit): number { return unit === "mi" ? km / KM_PER_MILE : km; }
/** One flight, long: 125 -> "2 giờ 05 phút"; 53 -> "53 phút"; estimated adds "~" prefix. */
export function formatDurationLong(min: number, estimated?: boolean): string {
  const m = wholeMinutes(min);
  const h = Math.floor(m / 60);
  const body = h === 0 ? `${m} phút` : `${h} giờ ${pad2(m % 60)} phút`;
  return (estimated ? "~" : "") + body;
}
/** One flight, table: 125 -> "2g05"; 53 -> "0g53"; estimated "~0g53". */
export function formatDurationShort(min: number, estimated?: boolean): string {
  const m = wholeMinutes(min);
  return `${estimated ? "~" : ""}${Math.floor(m / 60)}g${pad2(m % 60)}`;
}
/** Total: 2103 -> "1 ngày 11 giờ 3 phút"; 1485 -> "1 ngày 45 phút"; 0 -> "0 phút". */
export function formatTotalDuration(min: number): string {
  const m = wholeMinutes(min);
  const days = Math.floor(m / 1440);
  const hours = Math.floor((m % 1440) / 60);
  const mins = m % 60;
  const parts: string[] = [];
  if (days) parts.push(`${formatInt(days)} ngày`);
  if (hours) parts.push(`${hours} giờ`);
  if (mins) parts.push(`${mins} phút`);
  return parts.length ? parts.join(" ") : "0 phút";
}
/** Sub line: 2103 -> "35 giờ 3 phút"; 1485 -> "24 giờ 45 phút"; 45 -> "0 giờ 45 phút". */
export function formatTotalHours(min: number): string {
  const m = wholeMinutes(min);
  return `${formatInt(Math.floor(m / 60))} giờ ${m % 60} phút`;
}
/** 0.6536 -> "0,65 vòng" */
export function formatEarthLaps(laps: number): string { return `${formatDecimal(laps, 2)} vòng`; }
/** <1: percent 1 decimal "6,8%"; >=1: "1,24 lần". 0.999 -> "99,9%"; 1 -> "1,00 lần". */
export function formatMoonRatio(ratio: number): string {
  // Compare the rounded percent so 0.99996 does not show "100,0%" (looks like arrival).
  return Math.round(ratio * 1000) < 1000 ? `${formatDecimal(ratio * 100, 1)}%` : `${formatDecimal(ratio, 2)} lần`;
}
/** "2025-09-02" -> "02/09/2025" */
export function formatDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate ?? "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : (isoDate ?? "");
}
/** "2025-09-02T23:30" -> "23:30" */
export function formatTime(local: string | null): string {
  if (!local) return "";
  const m = /(?:^|T)(\d{2}:\d{2})/.exec(local);
  return m ? m[1] : "";
}
/** earth laps and moon ratio from total km (BR-12). Unrounded. */
export function comparisons(totalKm: number): { earth_laps: number; moon_ratio: number } {
  return { earth_laps: totalKm / EARTH_CIRCUMFERENCE_KM, moon_ratio: totalKm / EARTH_MOON_KM };
}
