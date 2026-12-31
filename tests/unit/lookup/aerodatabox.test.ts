import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aerodatabox, mapAerodatabox, movementLocal, parseLocal } from "@/lib/lookup/aerodatabox";
import { captureConsole, parts } from "./helpers";

const FIX = path.resolve("tests/fixtures/lookup");
const body = (key: string) => JSON.parse(fs.readFileSync(path.join(FIX, "aerodatabox", `${key}.json`), "utf8")).body;

let cap: ReturnType<typeof captureConsole>;
beforeEach(() => {
  process.env.LOOKUP_FIXTURES_DIR = FIX;
  process.env.AERODATABOX_API_KEY = "test-key";
  delete process.env.FLIGHTLOG_LOG;
  cap = captureConsole();
});
afterEach(() => cap.restore());

describe("time parsing", () => {
  it("reads local wall clock from both styles", () => {
    expect(parseLocal("2026-03-14 06:00+07:00")).toBe("2026-03-14T06:00");
    expect(parseLocal("2026-03-14T06:00:00+07:00")).toBe("2026-03-14T06:00");
    expect(parseLocal("garbage")).toBeNull();
    expect(movementLocal({ scheduledTime: { utc: "2026-03-13 23:00Z", local: "2026-03-14 06:00+07:00" } })).toBe("2026-03-14T06:00");
    expect(movementLocal({ scheduledTimeLocal: "2026-03-10 09:30+07:00", scheduledTimeUtc: "2026-03-10 02:30Z" })).toBe("2026-03-10T09:30");
  });

  it("falls back to UTC + airport time zone", () => {
    expect(movementLocal({ airport: { timeZone: "Asia/Ho_Chi_Minh" }, scheduledTimeUtc: "2026-01-05 01:05Z" })).toBe("2026-01-05T08:05");
    expect(movementLocal({ airport: { timeZone: "Asia/Seoul" }, scheduledTime: { utc: "2026-01-04 22:00Z" } })).toBe("2026-01-05T07:00");
    expect(movementLocal({ scheduledTimeUtc: "2026-01-05 01:05Z" })).toBeNull(); // no tz: do not guess
    expect(movementLocal(null)).toBeNull();
  });
});

describe("mapAerodatabox", () => {
  it("X1 new style", () => {
    expect(mapAerodatabox(body("VN253_2026-03-14"), parts("VN", "253"), "2026-03-14")).toEqual([
      {
        flight_number: "VN253",
        airline_name: "Vietnam Airlines",
        airline_iata: "VN",
        airline_icao: "HVN",
        origin: { iata: "SGN", icao: "VVTS" },
        dest: { iata: "HAN", icao: "VVNB" },
        dep_local: "2026-03-14T06:00",
        arr_local: "2026-03-14T08:05",
        aircraft_icao_type: null,
        aircraft_model: "Airbus A321",
        registration: "VN-A899",
      },
    ]);
  });

  it("X2 old style keeps both legs (sorting is the mapper's job)", () => {
    const legs = mapAerodatabox(body("QH201_2026-03-10"), parts("QH", "201"), "2026-03-10");
    expect(legs.map((l) => `${l.origin.iata}-${l.dest.iata} ${l.dep_local} ${l.arr_local}`)).toEqual([
      "DAD-SGN 2026-03-10T09:30 2026-03-10T10:50",
      "HAN-DAD 2026-03-10T07:00 2026-03-10T08:20",
    ]);
  });

  it("ICAO-only and missing airports", () => {
    const [a] = mapAerodatabox(body("VN600_2026-01-05"), parts("VN", "600"), "2026-01-05");
    expect(a.origin).toEqual({ iata: null, icao: "VVTS" });
    expect(a.arr_local).toBe("2026-01-05T08:05");
    expect(a.aircraft_model).toBeNull();
    expect(a.registration).toBeNull();
    const [b] = mapAerodatabox(body("VN601_2026-01-05"), parts("VN", "601"), "2026-01-05");
    expect(b.dest).toEqual({ iata: null, icao: null });
    expect(b.aircraft_model).toBe("Boeing 787-9 Dreamliner");
  });

  it("keeps only legs departing on the date when the source also returns the day before", () => {
    const legs = mapAerodatabox(body("VN408_2026-01-05"), parts("VN", "408"), "2026-01-05");
    expect(legs).toHaveLength(1);
    expect(legs[0].registration).toBe("VN-A862");
    // no leg departs on the date: return nothing, a leg from another day would be saved with the wrong date
    expect(mapAerodatabox(body("VN408_2026-01-05"), parts("VN", "408"), "2026-01-07")).toHaveLength(0);
  });

  it("ignores junk entries and non-arrays", () => {
    expect(mapAerodatabox({ a: 1 }, parts("VN", "1"), "2026-01-05")).toEqual([]);
    expect(mapAerodatabox([null, 3, "x"], parts("VN", "1"), "2026-01-05")).toEqual([]);
  });

  it("rejects another airline, flight, suffix, missing departure date and cancelled legs", () => {
    const [valid] = body("VN253_2026-03-14");
    const rows = [
      { ...valid, number: "VJ 253" },
      { ...valid, number: "VN 254" },
      { ...valid, number: "VN 253A" },
      { ...valid, airline: { iata: "VJ" } },
      { ...valid, number: null },
      { ...valid, departure: {} },
      { ...valid, status: "Cancelled" },
      { ...valid, status: "Canceled" },
    ];
    expect(mapAerodatabox(rows, parts("VN", "253"), "2026-03-14")).toEqual([]);
  });

  it("accepts the same number under both documented airline designators and reads an ICAO type", () => {
    const [flight] = body("VN253_2026-03-14");
    const rows = [{ ...flight, number: "VN 0253", aircraft: { icaoCode: "A21N" } }];
    expect(mapAerodatabox(rows, parts("HVN", "253", "icao"), "2026-03-14")).toMatchObject([
      { flight_number: "HVN253", aircraft_icao_type: "A21N" },
    ]);
    expect(mapAerodatabox(rows, parts("VJC", "253", "icao"), "2026-03-14")).toEqual([]);
  });
});

describe("aerodatabox.lookup statuses", () => {
  const run = (n: string, date = "2026-01-05") => aerodatabox.lookup(parts("VN", n), date);

  it("enabled only with a key", () => {
    expect(aerodatabox.enabled()).toBe(true);
    process.env.AERODATABOX_API_KEY = "  ";
    expect(aerodatabox.enabled()).toBe(false);
  });

  it("found keeps the raw array as payload", async () => {
    const r = await aerodatabox.lookup(parts("VN", "253"), "2026-03-14");
    expect(r.kind).toBe("found");
    if (r.kind === "found") expect(r.payload).toEqual(body("VN253_2026-03-14"));
  });

  it("[] / 204 / 404 are empty", async () => {
    expect(await aerodatabox.lookup(parts("ZZ", "999"), "2026-01-05")).toEqual({ kind: "empty" });
    expect(await run("204")).toEqual({ kind: "empty" });
    expect(await run("1")).toEqual({ kind: "empty" }); // no fixture = 404
  });

  it("401 / 403 are auth failures and warn 'key sai'", async () => {
    expect(await run("401")).toEqual({ kind: "failed", reason: "auth" });
    expect(await run("403")).toEqual({ kind: "failed", reason: "auth" });
    const warns = cap.lines.filter((l) => l.level === "warn" && l.text.includes("key sai"));
    expect(warns).toHaveLength(2);
    expect(cap.lines.map((l) => l.text).join("\n")).not.toContain("test-key");
  });

  it("429 / 5xx / timeout / bad JSON / non-array are failures", async () => {
    expect(await run("429")).toEqual({ kind: "failed", reason: "http" });
    expect(await run("503")).toEqual({ kind: "failed", reason: "http" });
    expect(await run("777")).toEqual({ kind: "failed", reason: "timeout" });
    expect(await run("555")).toEqual({ kind: "failed", reason: "bad_json" });
    expect(await run("607")).toEqual({ kind: "failed", reason: "bad_json" });
  });

  it("logs the request path, not the key", async () => {
    await aerodatabox.lookup(parts("VN", "253"), "2026-03-14");
    const calls = cap.sourceCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0].text).toContain('"path":"/flights/number/VN253/2026-03-14"');
    expect(calls[0].text).not.toContain("test-key");
  });
});
