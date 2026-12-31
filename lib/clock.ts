// Time helpers. FLIGHTLOG_TODAY (YYYY-MM-DD) overrides "today" in test env only.
import { isTestEnv } from "./config";

/** Today's date on this machine, YYYY-MM-DD, local time (BR-01). */
export function todayLocal(): string {
  const o = process.env.FLIGHTLOG_TODAY;
  if (o && isTestEnv()) return o;
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Current instant as ISO 8601 UTC with ms and Z (BR-15). */
export function nowIso(): string {
  return new Date().toISOString();
}
