// Console logger (SR-NF-14). Never pass keys or full payloads to it.
type Level = "debug" | "info" | "warn" | "error";

function write(level: Level, msg: string, meta?: Record<string, unknown>) {
  if (process.env.FLIGHTLOG_LOG === "silent") return;
  const line = `[flightlog] ${level.toUpperCase()} ${msg}${meta ? " " + JSON.stringify(meta) : ""}`;
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const log = {
  debug: (m: string, meta?: Record<string, unknown>) => write("debug", m, meta),
  info: (m: string, meta?: Record<string, unknown>) => write("info", m, meta),
  warn: (m: string, meta?: Record<string, unknown>) => write("warn", m, meta),
  error: (m: string, meta?: Record<string, unknown>) => write("error", m, meta),
};

/**
 * One line per call to an external source (SR-NF-14):
 * `[flightlog] INFO source call {"source":"adsbdb","path":"/v0/airline/VN","status":200,"ms":120}`
 * status is a number or "timeout" / "network". Timeouts and errors use warn (SR-F-09).
 */
export function logSourceCall(source: string, pathname: string, status: number | "timeout" | "network", ms: number) {
  // Any non-2xx except 404 (= "no such flight") is an error for SR-F-09.
  const bad = typeof status !== "number" || status < 200 || (status > 299 && status !== 404);
  (bad ? log.warn : log.info)("source call", { source, path: pathname, status, ms: Math.round(ms) });
}
