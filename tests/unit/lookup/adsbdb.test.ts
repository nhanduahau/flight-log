import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adsbdb, icaoCodesFromAirline, mapAdsbdb } from "@/lib/lookup/adsbdb";
import { captureConsole, parts } from "./helpers";

let cap: ReturnType<typeof captureConsole>;
beforeEach(() => {
  process.env.LOOKUP_FIXTURES_DIR = path.resolve("tests/fixtures/lookup");
  delete process.env.FLIGHTLOG_LOG;
  cap = captureConsole();
});
afterEach(() => cap.restore());

const paths = () => cap.sourceCalls().map((c) => /"path":"([^"]+)"/.exec(c.text)![1]);

describe("icaoCodesFromAirline", () => {
  it("source order, unique, at most 3, only 3-letter codes", () => {
    expect(icaoCodesFromAirline([{ icao: "AAA" }, { icao: "aaa" }, { icao: "" }, { icao: "BBB" }, { icao: "CCC" }, { icao: "DDD" }])).toEqual([
      "AAA",
      "BBB",
      "CCC",
    ]);
    expect(icaoCodesFromAirline({ icao: "HVN" })).toEqual(["HVN"]);
    expect(icaoCodesFromAirline("unknown airline")).toEqual([]);
  });
});

describe("adsbdb.lookup", () => {
  it("X3: VN -> HVN -> HVN253, no times, payload keeps the raw route", async () => {
    const r = await adsbdb.lookup(parts("VN", "253"), "2026-03-14");
    expect(paths()).toEqual(["/v0/airline/VN", "/v0/callsign/HVN253"]);
    expect(r.kind).toBe("found");
    if (r.kind !== "found") return;
    expect(r.legs).toEqual([
      {
        flight_number: "VN253",
        airline_name: "Vietnam Airlines",
        airline_iata: "VN",
        airline_icao: "HVN",
        origin: { iata: "SGN", icao: "VVTS" },
        dest: { iata: "HAN", icao: "VVNB" },
        dep_local: null,
        arr_local: null,
        aircraft_icao_type: null,
        aircraft_model: null,
        registration: null,
      },
    ]);
    const p = r.payload as { callsign: string; airline: unknown; flightroute: { callsign: string } };
    expect(p.callsign).toBe("HVN253");
    expect(p.flightroute.callsign).toBe("HVN253");
    expect(Array.isArray(p.airline)).toBe(true);
    expect(mapAdsbdb(r.payload, parts("VN", "253"))).toEqual(r.legs);
  });

  it("BR-03 tries ICAO codes in order until a route is found", async () => {
    const r = await adsbdb.lookup(parts("XY", "123"), "2026-01-05");
    expect(paths()).toEqual(["/v0/airline/XY", "/v0/callsign/AAA123", "/v0/callsign/BBB123"]);
    expect(r.kind === "found" && r.legs[0].airline_icao).toBe("BBB");
  });

  it("BR-03 stops after 3 codes", async () => {
    const r = await adsbdb.lookup(parts("XY", "124"), "2026-01-05");
    expect(paths()).toEqual(["/v0/airline/XY", "/v0/callsign/AAA124", "/v0/callsign/BBB124", "/v0/callsign/CCC124"]);
    expect(r).toEqual({ kind: "empty" }); // DDD124 exists but is the 4th code
  });

  it("ICAO input skips the airline call", async () => {
    const r = await adsbdb.lookup(parts("HVN", "253", "icao"), "2026-03-14");
    expect(paths()).toEqual(["/v0/callsign/HVN253"]);
    expect(r.kind).toBe("found");
  });

  it("unknown airline (404) is empty, 429 is failed", async () => {
    expect(await adsbdb.lookup(parts("ZZ", "999"), "2026-01-05")).toEqual({ kind: "empty" });
    expect(await adsbdb.lookup(parts("QZ", "1"), "2026-01-05")).toEqual({ kind: "failed", reason: "http" });
  });

  it("timeout / 5xx / bad JSON on the callsign are failed", async () => {
    expect(await adsbdb.lookup(parts("VN", "777"), "2026-01-05")).toEqual({ kind: "failed", reason: "timeout" });
    expect(await adsbdb.lookup(parts("VN", "503"), "2026-01-05")).toEqual({ kind: "failed", reason: "http" });
    expect(await adsbdb.lookup(parts("VN", "555"), "2026-01-05")).toEqual({ kind: "failed", reason: "bad_json" });
  });

  it("unknown callsign is empty", async () => {
    expect(await adsbdb.lookup(parts("VN", "4321"), "2026-01-05")).toEqual({ kind: "empty" });
  });

  it("enriches with /aircraft/{reg} when the route carries a registration", async () => {
    const r = await adsbdb.lookup(parts("VN", "321"), "2026-01-05");
    expect(paths()).toEqual(["/v0/airline/VN", "/v0/callsign/HVN321", "/v0/aircraft/VN-A321"]);
    expect(r.kind === "found" && r.legs[0]).toMatchObject({
      aircraft_icao_type: "A321",
      aircraft_model: "Airbus A321-231",
      registration: "VN-A321",
    });
  });

  it("mapAdsbdb tolerates junk", () => {
    expect(mapAdsbdb(null, parts("VN", "1"))).toEqual([]);
    expect(mapAdsbdb({ flightroute: "x" }, parts("VN", "1"))).toEqual([]);
  });

  it("refuses mismatches between requested flight, route and airline even in cached data", async () => {
    const requested = parts("VN", "253");
    const original = await adsbdb.lookup(requested, "2026-03-14");
    expect(original.kind).toBe("found");
    if (original.kind !== "found") return;
    const payload = original.payload as { flightroute: Record<string, unknown> };
    expect(mapAdsbdb(payload, parts("VJ", "253"))).toEqual([]);
    expect(mapAdsbdb(payload, parts("VN", "254"))).toEqual([]);
    for (const wrong of [
      { callsign_icao: "HVN253A" },
      { callsign_iata: "VN222" },
      { airline: { iata: "VJ", icao: "VJC" } },
      { origin: null },
    ]) {
      expect(mapAdsbdb({ ...payload, flightroute: { ...payload.flightroute, ...wrong } }, requested)).toEqual([]);
    }
  });
});
