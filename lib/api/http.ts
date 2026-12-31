// Route helpers shared by every app/api route (SRS §4.8 "Lỗi", SR-F-05, SR-NF-08). Server-only.
import type { z } from "zod";
import { AppError } from "../errors";
import { msg, type FieldErrorCode } from "../messages";
import { log } from "../log";
import { MAX_BODY_BYTES } from "../rules/constants";
import { isSetup } from "../services/settings-service";
import type { ApiErrorBody } from "../types";

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

/** AppError -> §4.8 error body with its HTTP status. Anything else -> 500 E-SERVER, logged, no stack in the body. */
export function errorResponse(e: unknown): Response {
  if (e instanceof AppError) {
    const body: ApiErrorBody = { error: { code: e.code, message: msg(e.code, e.params ?? {}) } };
    if (e.fields && Object.keys(e.fields).length > 0) body.error.fields = e.fields;
    if (e.status >= 500) log.error("request failed", { code: e.code });
    return json(body, e.status);
  }
  const err = e as Error | undefined;
  log.error("unexpected error", { name: err?.name ?? "unknown", message: err?.message ?? String(e) });
  const body: ApiErrorBody = { error: { code: "E-SERVER", message: msg("E-SERVER") } };
  return json(body, 500);
}

export interface RouteOptions {
  /** Default true: return 503 E-SETUP when settings.setup_version is missing. */
  requireSetup?: boolean;
}

export type RouteContext<P extends Record<string, string> = Record<string, string>> = { params: Promise<P> };

/**
 * Wraps a handler with the setup guard and error mapping.
 * The context is optional in the returned signature so tests can call `GET(req)` on routes without params.
 */
export function route<P extends Record<string, string> = Record<string, string>>(
  handler: (req: Request, ctx: RouteContext<P>) => Promise<Response> | Response,
  opts: RouteOptions = {},
): (req: Request, ctx?: RouteContext<P>) => Promise<Response> {
  const requireSetup = opts.requireSetup ?? true;
  return async (req, ctx) => {
    try {
      if (requireSetup && !isSetup()) throw new AppError("E-SETUP");
      return await handler(req, ctx ?? { params: Promise.resolve({} as P) });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

/** Throws 413 E-FILE-SIZE when the declared Content-Length is over `max`. */
export function checkContentLength(req: Request, max = MAX_BODY_BYTES): void {
  const cl = req.headers.get("content-length");
  if (cl !== null && Number(cl) > max) throw new AppError("E-FILE-SIZE");
}

/** Reads the body as bytes, stopping as soon as it passes `max` (413 E-FILE-SIZE). */
export async function readBodyBytes(req: Request, max = MAX_BODY_BYTES): Promise<Uint8Array> {
  checkContentLength(req, max);
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      throw new AppError("E-FILE-SIZE");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

/** JSON body, max MAX_BODY_BYTES (413 E-FILE-SIZE). Invalid or empty JSON -> 400 E-VALID. */
export async function readJson(req: Request, max = MAX_BODY_BYTES): Promise<unknown> {
  const bytes = await readBodyBytes(req, max);
  const text = new TextDecoder("utf-8").decode(bytes);
  if (!text.trim()) throw new AppError("E-VALID");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AppError("E-VALID");
  }
}

/** Zod issues -> `{ field: "E-VALID" }` map (first path segment). */
export function zodFields(error: z.ZodError): Record<string, FieldErrorCode> {
  const fields: Record<string, FieldErrorCode> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "_";
    fields[key] = "E-VALID";
  }
  return fields;
}

/** Parses the URL query with a Zod schema; empty values are dropped. Failure -> 400 E-VALID with fields. */
export function parseQuery<S extends z.ZodType>(req: Request, schema: S): z.infer<S> {
  const sp = new URL(req.url).searchParams;
  const raw: Record<string, string> = {};
  for (const [k, v] of sp.entries()) if (v !== "") raw[k] = v;
  const r = schema.safeParse(raw);
  if (!r.success) throw new AppError("E-VALID", zodFields(r.error));
  return r.data;
}

/** Parses a JSON body with a Zod schema. Failure -> 400 E-VALID with fields. */
export async function parseJsonBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  const body = await readJson(req);
  const r = schema.safeParse(body);
  if (!r.success) throw new AppError("E-VALID", zodFields(r.error));
  return r.data;
}
