// Browser-side fetch helpers. Safe for client components (no server imports).
import { msg, type FieldErrorCode, type MessageCode } from "@/lib/messages";
import type { Airport, ApiErrorBody } from "@/lib/types";

export type ApiOk<T> = { ok: true; status: number; data: T };
export type ApiFail = {
  ok: false;
  status: number;
  code: MessageCode;
  message: string;
  fields?: Record<string, FieldErrorCode>;
};
export type ApiResult<T> = ApiOk<T> | ApiFail;

/** fetch + JSON. Network failure -> E-NET, 5xx (except 503 E-SETUP) -> E-SERVER (UR-NF-02). */
export async function api<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    return { ok: false, status: 0, code: "E-NET", message: msg("E-NET") };
  }
  if (res.status === 204) return { ok: true, status: 204, data: undefined as T };
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (res.ok) return { ok: true, status: res.status, data: body as T };
  const err = (body as ApiErrorBody | null)?.error;
  if (!err || (res.status >= 500 && err.code !== "E-SETUP")) {
    return { ok: false, status: res.status, code: "E-SERVER", message: msg("E-SERVER") };
  }
  return {
    ok: false,
    status: res.status,
    code: err.code,
    message: err.message || msg(err.code),
    fields: err.fields,
  };
}

export function jsonInit(method: string, body: unknown): RequestInit {
  return { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}

export function qs(params: Record<string, string | number | null | undefined>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : "";
}

const airportCache = new Map<string, Airport | null>();

/** Full airport row (with tz) for an IATA code, through /api/airports/search. */
export async function resolveAirport(iata: string): Promise<Airport | null> {
  const code = iata.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) return null;
  if (airportCache.has(code)) return airportCache.get(code) ?? null;
  const r = await api<{ items: Airport[] }>(`/api/airports/search${qs({ q: code })}`);
  if (!r.ok) return null;
  const hit = r.data.items.find((a) => a.iata === code) ?? null;
  airportCache.set(code, hit);
  return hit;
}

export function rememberAirport(a: Airport) {
  airportCache.set(a.iata, a);
}

/** "UTC+7", "UTC-5:30" for an IANA zone at a given date (default today). */
export function utcOffsetLabel(tz: string, date?: string): string {
  try {
    const at = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00Z`) : new Date();
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" }).formatToParts(at);
    const name = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
    const off = name.replace(/^GMT/, "");
    return `UTC${off === "" ? "+0" : off}`;
  } catch {
    return "";
  }
}

/** Route key used in URLs and test hooks: alphabetical, "HAN-SGN". */
export function routeKey(a: string, b: string): string {
  return [a, b].sort().join("-");
}
