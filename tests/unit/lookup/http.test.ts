import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixtureFileName, getJson } from "@/lib/lookup/http";
import { captureConsole } from "./helpers";

let dir: string;
let cap: ReturnType<typeof captureConsole>;

function put(source: string, key: string, data: unknown) {
  fs.mkdirSync(path.join(dir, source), { recursive: true });
  fs.writeFileSync(path.join(dir, source, `${key}.json`), JSON.stringify(data));
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "fl-http-"));
  process.env.LOOKUP_FIXTURES_DIR = dir;
  delete process.env.FLIGHTLOG_LOG;
  cap = captureConsole();
});

afterEach(() => {
  cap.restore();
  vi.unstubAllGlobals();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("fixture mode", () => {
  it("reads {status, body} and logs one info line", async () => {
    put("adsbdb", "airline_VN", { status: 200, body: { response: [{ icao: "HVN" }] } });
    const r = await getJson({ source: "adsbdb", url: "https://api.adsbdb.com/v0/airline/VN", fixtureKey: "airline_VN" });
    expect(r).toEqual({ kind: "response", status: 200, json: { response: [{ icao: "HVN" }] }, badJson: false });
    const calls = cap.sourceCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0].level).toBe("log");
    expect(calls[0].text).toContain('"source":"adsbdb"');
    expect(calls[0].text).toContain('"path":"/v0/airline/VN"');
    expect(calls[0].text).toContain('"status":200');
    expect(calls[0].text).toMatch(/"ms":\d+/);
    expect(calls[0].text).not.toContain("HVN"); // no payload in the log
  });

  it("missing file is a 404 with an empty body", async () => {
    const r = await getJson({ source: "adsbdb", url: "https://api.adsbdb.com/v0/callsign/XXX1", fixtureKey: "callsign_XXX1" });
    expect(r).toEqual({ kind: "response", status: 404, json: null, badJson: false });
    expect(cap.sourceCalls()[0].text).toContain('"status":404');
  });

  it("timeout fixture resolves at once as timeout and logs warn", async () => {
    put("aerodatabox", "VN777_2026-01-05", { timeout: true });
    const t0 = Date.now();
    const r = await getJson({
      source: "aerodatabox",
      url: "https://aerodatabox.p.rapidapi.com/flights/number/VN777/2026-01-05",
      fixtureKey: "VN777_2026-01-05",
    });
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(r).toEqual({ kind: "timeout" });
    const calls = cap.sourceCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0].level).toBe("warn");
    expect(calls[0].text).toContain('"status":"timeout"');
  });

  it("raw text that is not JSON is flagged badJson and warned", async () => {
    put("adsbdb", "callsign_X", { status: 200, raw: "<html>" });
    const r = await getJson({ source: "adsbdb", url: "https://api.adsbdb.com/v0/callsign/X", fixtureKey: "callsign_X" });
    expect(r).toEqual({ kind: "response", status: 200, json: null, badJson: true });
    expect(cap.lines.filter((l) => l.level === "warn").map((l) => l.text).join("\n")).toContain("bad json");
  });

  it("network fixture and unreadable file both give network", async () => {
    put("adsbdb", "callsign_N", { network: true });
    fs.writeFileSync(path.join(dir, "adsbdb", "callsign_BROKEN.json"), "{not json");
    const a = await getJson({ source: "adsbdb", url: "https://api.adsbdb.com/v0/callsign/N", fixtureKey: "callsign_N" });
    const b = await getJson({ source: "adsbdb", url: "https://api.adsbdb.com/v0/callsign/BROKEN", fixtureKey: "callsign_BROKEN" });
    expect(a).toEqual({ kind: "network" });
    expect(b).toEqual({ kind: "network" });
    expect(cap.sourceCalls().map((c) => c.text)).toEqual([
      expect.stringContaining('"status":"network"'),
      expect.stringContaining('"status":"network"'),
    ]);
  });

  it("does not use fetch at all", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    await getJson({ source: "adsbdb", url: "https://api.adsbdb.com/v0/airline/VN", fixtureKey: "airline_VN" });
    expect(f).not.toHaveBeenCalled();
  });

  it("fixture names cannot leave the folder", () => {
    expect(fixtureFileName("../../etc/passwd")).toBe("______etc_passwd.json");
    expect(fixtureFileName("aircraft_VN-A899")).toBe("aircraft_VN-A899.json");
  });

  it("fixtures are ignored outside the test env", async () => {
    const prev = process.env.NODE_ENV;
    const f = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", f);
    try {
      (process.env as Record<string, string>).NODE_ENV = "production";
      delete process.env.FLIGHTLOG_ENV;
      const r = await getJson({ source: "adsbdb", url: "https://api.adsbdb.com/v0/airline/VN", fixtureKey: "airline_VN" });
      expect(r).toEqual({ kind: "network" });
      expect(f).toHaveBeenCalledOnce();
    } finally {
      (process.env as Record<string, string>).NODE_ENV = prev ?? "test";
    }
  });
});

describe("network mode (fetch stubbed, no real network)", () => {
  beforeEach(() => {
    delete process.env.LOOKUP_FIXTURES_DIR;
  });

  it("sends headers with a timeout signal and never logs the key", async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ number: "VN 253" }]), { status: 200 }));
    vi.stubGlobal("fetch", f);
    const r = await getJson({
      source: "aerodatabox",
      url: "https://aerodatabox.p.rapidapi.com/flights/number/VN253/2026-03-14",
      fixtureKey: "VN253_2026-03-14",
      headers: { "X-RapidAPI-Key": "secret-key-123", "X-RapidAPI-Host": "aerodatabox.p.rapidapi.com" },
    });
    expect(r).toEqual({ kind: "response", status: 200, json: [{ number: "VN 253" }], badJson: false });
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://aerodatabox.p.rapidapi.com/flights/number/VN253/2026-03-14");
    expect((init.headers as Record<string, string>)["X-RapidAPI-Key"]).toBe("secret-key-123");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const all = cap.lines.map((l) => l.text).join("\n");
    expect(all).not.toContain("secret-key-123");
    expect(all).toContain('"path":"/flights/number/VN253/2026-03-14"');
  });

  it("TimeoutError -> timeout, other errors -> network", async () => {
    const timeoutErr = new DOMException("The operation was aborted due to timeout", "TimeoutError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(timeoutErr).mockRejectedValueOnce(new TypeError("fetch failed")));
    const req = { source: "adsbdb" as const, url: "https://api.adsbdb.com/v0/airline/VN", fixtureKey: "airline_VN" };
    expect(await getJson(req)).toEqual({ kind: "timeout" });
    expect(await getJson(req)).toEqual({ kind: "network" });
    const calls = cap.sourceCalls();
    expect(calls.map((c) => c.level)).toEqual(["warn", "warn"]);
    expect(calls[0].text).toContain('"status":"timeout"');
    expect(calls[1].text).toContain('"status":"network"');
  });

  it("really aborts after timeoutMs", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
          }),
      ),
    );
    const t0 = Date.now();
    const r = await getJson({ source: "adsbdb", url: "https://api.adsbdb.com/v0/airline/VN", fixtureKey: "x", timeoutMs: 50 });
    expect(r).toEqual({ kind: "timeout" });
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  it("empty body is json null; 5xx is logged as warn", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 503 })));
    const r = await getJson({ source: "adsbdb", url: "https://api.adsbdb.com/v0/airline/VN", fixtureKey: "x" });
    expect(r).toEqual({ kind: "response", status: 503, json: null, badJson: false });
    expect(cap.sourceCalls()[0].level).toBe("warn");
  });
});

import { describe as d3, it as i3, expect as e3, vi as v3 } from "vitest";
import { logSourceCall } from "@/lib/log";
d3("SR-F-09 log level (review fix)", () => {
  i3("HTTP 400 is logged at warn, 404 at info", () => {
    const w = v3.spyOn(console, "warn").mockImplementation(() => {});
    const l = v3.spyOn(console, "log").mockImplementation(() => {});
    logSourceCall("aerodatabox", "/x", 400, 5);
    logSourceCall("aerodatabox", "/x", 404, 5);
    e3(w).toHaveBeenCalledTimes(1);
    e3(l).toHaveBeenCalledTimes(1);
    w.mockRestore(); l.mockRestore();
  });
});
