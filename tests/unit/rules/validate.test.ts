import { describe, expect, it } from "vitest";
import {
  FIELD_MAX_LENGTH, flightInputSchema, isValidIsoDate, isValidTime, validateFlightInput, type ValidateCtx,
} from "@/lib/rules/validate";
import { fixtureAirports } from "./airports-fixture";

const ctx: ValidateCtx = { today: "2026-11-16", airportExists: (iata) => fixtureAirports().has(iata) };
const base = { date: "2026-01-01", origin_iata: "SGN", dest_iata: "HAN" };

function ok(input: unknown, c: ValidateCtx = ctx) {
  const r = validateFlightInput(input, c);
  if (!r.ok) throw new Error("expected ok, got " + JSON.stringify(r.fields));
  return r.value;
}
function fields(input: unknown, c: ValidateCtx = ctx) {
  const r = validateFlightInput(input, c);
  if (r.ok) throw new Error("expected errors");
  return r.fields;
}

describe("validateFlightInput (BR-01, SR-F-15)", () => {
  it("SR-F-15.1 empty form -> E-REQUIRED on date, origin, dest", () => {
    expect(fields({})).toEqual({ date: "E-REQUIRED", origin_iata: "E-REQUIRED", dest_iata: "E-REQUIRED" });
  });
  it("SR-F-15.1 empty strings count as missing", () => {
    expect(fields({ date: " ", origin_iata: "", dest_iata: null })).toEqual({ date: "E-REQUIRED", origin_iata: "E-REQUIRED", dest_iata: "E-REQUIRED" });
  });
  it("SR-F-15.1 non-object input -> all required", () => {
    for (const v of [null, undefined, "x", 3, []]) expect(fields(v)).toEqual({ date: "E-REQUIRED", origin_iata: "E-REQUIRED", dest_iata: "E-REQUIRED" });
  });
  it("SR-F-15.1 SGN=SGN and seat A23 -> E-SAME-AIRPORT on dest and E-SEAT, all at once", () => {
    expect(fields({ ...base, dest_iata: "SGN", seat: "A23" })).toEqual({ dest_iata: "E-SAME-AIRPORT", seat: "E-SEAT" });
  });
  it("BR-01 minimal valid input with defaults", () => {
    expect(ok({ date: " 2026-01-01 ", origin_iata: " sgn ", dest_iata: "han" })).toEqual({
      flight_number: null, airline_name: null, airline_iata: null, airline_icao: null,
      date: "2026-01-01", origin_iata: "SGN", dest_iata: "HAN",
      dep_time: null, arr_time: null, arr_day_offset: 0,
      duration_min: null, duration_manual: false,
      aircraft_icao_type: null, aircraft_name: null, registration: null, seat: null, seat_class: null, note: null,
      lookup_source: "manual",
    });
  });
  it("BR-01 full valid input is normalized", () => {
    expect(
      ok({
        ...base, flight_number: "vn 0253", airline_name: " Vietnam Airlines ", dep_time: "06:00", arr_time: "08:05", arr_day_offset: 0,
        aircraft_icao_type: "a321", aircraft_name: "Airbus A321", registration: "vn-a899", seat: "23a", seat_class: "economy",
        note: "  hello ", lookup_source: "aerodatabox", distance_km: 1, duration_source: "times", id: "x",
      }),
    ).toEqual({
      flight_number: "VN253", airline_name: "Vietnam Airlines", airline_iata: "VN", airline_icao: null,
      date: "2026-01-01", origin_iata: "SGN", dest_iata: "HAN", dep_time: "06:00", arr_time: "08:05", arr_day_offset: 0,
      duration_min: null, duration_manual: false, aircraft_icao_type: "A321", aircraft_name: "Airbus A321",
      registration: "VN-A899", seat: "23A", seat_class: "economy", note: "hello", lookup_source: "aerodatabox",
    });
  });
  it("SR-F-16.1 unknown keys such as distance_km are ignored", () => {
    const v = ok({ ...base, distance_km: 1, foo: "bar" });
    expect(v).not.toHaveProperty("distance_km");
    expect(v).not.toHaveProperty("foo");
  });

  describe("date", () => {
    it("§5.4 today is accepted, tomorrow is E-FUTURE", () => {
      expect(ok({ ...base, date: "2026-11-16" }).date).toBe("2026-11-16");
      expect(fields({ ...base, date: "2026-11-17" })).toEqual({ date: "E-FUTURE" });
    });
    it("SR-F-15.2 future date -> E-FUTURE", () => {
      expect(fields({ ...base, date: "2027-01-01" })).toEqual({ date: "E-FUTURE" });
    });
    it("BR-01 1950-01-01 ok, 1949-12-31 -> E-DATE", () => {
      expect(ok({ ...base, date: "1950-01-01" }).date).toBe("1950-01-01");
      expect(fields({ ...base, date: "1949-12-31" })).toEqual({ date: "E-DATE" });
    });
    it("BR-01 malformed or impossible dates -> E-DATE", () => {
      for (const d of ["2026-02-30", "2025-02-29", "2026-13-01", "2026-1-1", "01/01/2026", "2026-01-01T00:00", "abc", "20260101"]) {
        expect(fields({ ...base, date: d }), d).toEqual({ date: "E-DATE" });
      }
      expect(fields({ ...base, date: 20260101 })).toEqual({ date: "E-DATE" });
      expect(fields({ ...base, date: true })).toEqual({ date: "E-DATE" });
    });
    it("BR-01 leap day 2024-02-29 is valid", () => {
      expect(ok({ ...base, date: "2024-02-29" }).date).toBe("2024-02-29");
    });
  });

  describe("airports", () => {
    it("I2 dòng 4 unknown airport XYZ -> E-AIRPORT", () => {
      expect(fields({ ...base, dest_iata: "XYZ" })).toEqual({ dest_iata: "E-AIRPORT" });
    });
    it("BR-01 malformed codes -> E-AIRPORT without calling airportExists", () => {
      const seen: string[] = [];
      const c: ValidateCtx = { today: ctx.today, airportExists: (i) => (seen.push(i), true) };
      expect(fields({ ...base, origin_iata: "SG", dest_iata: "HAN1" }, c)).toEqual({ origin_iata: "E-AIRPORT", dest_iata: "E-AIRPORT" });
      expect(fields({ ...base, origin_iata: { x: 1 } }, c)).toEqual({ origin_iata: "E-AIRPORT" });
      expect(seen).toEqual(["HAN"]); // only the well-formed dest of the second call
    });
    it("BR-01 same airport compared after uppercasing", () => {
      expect(fields({ ...base, origin_iata: "sgn", dest_iata: " SGN" })).toEqual({ dest_iata: "E-SAME-AIRPORT" });
    });
    it("BR-01 same unknown airport -> E-AIRPORT on both, not E-SAME-AIRPORT", () => {
      expect(fields({ ...base, origin_iata: "XYZ", dest_iata: "XYZ" })).toEqual({ origin_iata: "E-AIRPORT", dest_iata: "E-AIRPORT" });
    });
    it("BR-01 client ctx () => true accepts any 3-letter code", () => {
      expect(ok({ ...base, dest_iata: "QQQ" }, { today: ctx.today, airportExists: () => true }).dest_iata).toBe("QQQ");
    });
  });

  describe("flight number and airline codes", () => {
    it("SR-F-06.2 invalid flight numbers -> E-FN", () => {
      for (const fn of ["12345", "V", "VN12345", "VN0"]) expect(fields({ ...base, flight_number: fn }), fn).toEqual({ flight_number: "E-FN" });
      expect(fields({ ...base, flight_number: { a: 1 } })).toEqual({ flight_number: "E-FN" });
    });
    it("BR-02 IATA flight number fills airline_iata", () => {
      expect(ok({ ...base, flight_number: "VJ122" })).toMatchObject({ flight_number: "VJ122", airline_iata: "VJ", airline_icao: null });
    });
    it("BR-02 ICAO flight number fills airline_icao", () => {
      expect(ok({ ...base, flight_number: "hvn253" })).toMatchObject({ flight_number: "HVN253", airline_iata: null, airline_icao: "HVN" });
    });
    it("BR-02 given airline codes are kept (uppercased)", () => {
      expect(ok({ ...base, flight_number: "VN253", airline_iata: "bl", airline_icao: "hvn" })).toMatchObject({ airline_iata: "BL", airline_icao: "HVN" });
    });
    it("BR-02 airline codes without a flight number are kept; bad types dropped", () => {
      expect(ok({ ...base, airline_iata: "vn", airline_icao: "" })).toMatchObject({ airline_iata: "VN", airline_icao: null });
      expect(ok({ ...base, airline_iata: [], airline_icao: {} })).toMatchObject({ airline_iata: null, airline_icao: null });
    });
    it("BR-02 a numeric flight_number (JSON number) is invalid", () => {
      expect(fields({ ...base, flight_number: 253 })).toEqual({ flight_number: "E-FN" });
    });
  });

  describe("times and day offset", () => {
    it("BR-01 HH:mm times, 00:00 and 23:59", () => {
      expect(ok({ ...base, dep_time: "00:00", arr_time: "23:59" })).toMatchObject({ dep_time: "00:00", arr_time: "23:59" });
    });
    it("BR-01 bad times -> E-TIME on each field", () => {
      for (const t of ["24:00", "6:05", "06:60", "0605", "06:05:00", "ab:cd"]) {
        expect(fields({ ...base, dep_time: t, arr_time: t }), t).toEqual({ dep_time: "E-TIME", arr_time: "E-TIME" });
      }
      expect(fields({ ...base, dep_time: 605 })).toEqual({ dep_time: "E-TIME" });
    });
    it("§5.4 arr_day_offset -1 and +2 are accepted (numbers and strings)", () => {
      expect(ok({ ...base, dep_time: "23:00", arr_time: "07:00", arr_day_offset: -1 }).arr_day_offset).toBe(-1);
      expect(ok({ ...base, dep_time: "23:00", arr_time: "07:00", arr_day_offset: 2 }).arr_day_offset).toBe(2);
      expect(ok({ ...base, dep_time: "23:00", arr_time: "07:00", arr_day_offset: "1" }).arr_day_offset).toBe(1);
      expect(ok({ ...base, arr_day_offset: "" }).arr_day_offset).toBe(0);
      expect(ok({ ...base, arr_day_offset: null }).arr_day_offset).toBe(0);
    });
    it("§5.4 arr_day_offset -2, +3, 0.5, 'x' -> E-VALID on arr_time", () => {
      for (const o of [-2, 3, 0.5, "x", "1.5", true]) {
        expect(fields({ ...base, dep_time: "23:00", arr_time: "07:00", arr_day_offset: o }), String(o)).toEqual({ arr_time: "E-VALID" });
      }
    });
    it("BR-01 E-TIME on arr_time wins over a bad offset", () => {
      expect(fields({ ...base, arr_time: "25:00", arr_day_offset: 5 })).toEqual({ arr_time: "E-TIME" });
    });
    it("BR-07 arr_time without dep_time is allowed", () => {
      expect(ok({ ...base, arr_time: "08:05" })).toMatchObject({ dep_time: null, arr_time: "08:05" });
    });
  });

  describe("duration", () => {
    it("SR-F-17.4 manual 65 kept", () => {
      expect(ok({ ...base, duration_manual: true, duration_min: 65 })).toMatchObject({ duration_manual: true, duration_min: 65 });
    });
    it("§5.4 manual 1 and 1440 ok; string numbers ok", () => {
      expect(ok({ ...base, duration_manual: true, duration_min: 1 }).duration_min).toBe(1);
      expect(ok({ ...base, duration_manual: true, duration_min: 1440 }).duration_min).toBe(1440);
      expect(ok({ ...base, duration_manual: "true", duration_min: "90" }).duration_min).toBe(90);
    });
    it("SR-F-17.4 manual 1500 / 0 / 1441 / 12.5 / missing -> E-DURATION on duration_min", () => {
      for (const d of [1500, 0, 1441, 12.5, null, "", "abc", -5]) {
        expect(fields({ ...base, duration_manual: true, duration_min: d }), String(d)).toEqual({ duration_min: "E-DURATION" });
      }
    });
    it("BR-07 duration_min dropped when not manual (even if invalid)", () => {
      expect(ok({ ...base, duration_min: 99999 })).toMatchObject({ duration_manual: false, duration_min: null });
      expect(ok({ ...base, duration_manual: false, duration_min: 65 })).toMatchObject({ duration_manual: false, duration_min: null });
    });
    it("BR-07 duration_manual accepts CSV-ish booleans", () => {
      for (const t of [true, 1, "1", "TRUE", "yes"]) expect(ok({ ...base, duration_manual: t, duration_min: 60 }).duration_manual, String(t)).toBe(true);
      for (const f of [false, 0, "0", "false", "no", "", null]) expect(ok({ ...base, duration_manual: f, duration_min: 60 }).duration_manual, String(f)).toBe(false);
    });
    it("BR-07 bad duration_manual -> E-VALID on duration_min", () => {
      expect(fields({ ...base, duration_manual: "maybe" })).toEqual({ duration_min: "E-VALID" });
      expect(fields({ ...base, duration_manual: 2 })).toEqual({ duration_min: "E-VALID" });
    });
  });

  describe("aircraft, registration, seat, class, lengths", () => {
    it("SR-F-24.2 XY12 ok, XY12345 -> E-AIRCRAFT", () => {
      expect(ok({ ...base, aircraft_icao_type: "xy12" }).aircraft_icao_type).toBe("XY12");
      expect(fields({ ...base, aircraft_icao_type: "XY12345" })).toEqual({ aircraft_icao_type: "E-AIRCRAFT" });
    });
    it("BR-01 aircraft type 2 chars ok; 1 char, symbols, non-string -> E-AIRCRAFT", () => {
      expect(ok({ ...base, aircraft_icao_type: "C5" }).aircraft_icao_type).toBe("C5");
      for (const t of ["A", "A-21", "A 21", true]) expect(fields({ ...base, aircraft_icao_type: t }), String(t)).toEqual({ aircraft_icao_type: "E-AIRCRAFT" });
    });
    it("BR-01 registration up to 10 chars, uppercased", () => {
      expect(ok({ ...base, registration: "vn-a899" }).registration).toBe("VN-A899");
      expect(ok({ ...base, registration: "A".repeat(10) }).registration).toBe("AAAAAAAAAA");
      expect(fields({ ...base, registration: "A".repeat(11) })).toEqual({ registration: "E-LENGTH" });
    });
    it("BR-01 seat 23A, 1A, 99K ok; A23, 123A, 23L, 23 -> E-SEAT", () => {
      for (const s of ["23A", "1a", "99K", " 7c "]) expect(ok({ ...base, seat: s }).seat, s).toBe(s.trim().toUpperCase());
      for (const s of ["A23", "123A", "23L", "23", "2 3A", false]) expect(fields({ ...base, seat: s }), String(s)).toEqual({ seat: "E-SEAT" });
    });
    it("BR-01 seat_class enum; case-insensitive; other -> E-VALID", () => {
      for (const c of ["economy", "premium_economy", "business", "first"]) expect(ok({ ...base, seat_class: c }).seat_class).toBe(c);
      expect(ok({ ...base, seat_class: "Business" }).seat_class).toBe("business");
      expect(ok({ ...base, seat_class: "" }).seat_class).toBeNull();
      for (const c of ["eco", "premium economy", 1, {}]) expect(fields({ ...base, seat_class: c }), String(c)).toEqual({ seat_class: "E-VALID" });
    });
    it("BR-01 airline_name 80, aircraft_name 80, note 500 (counted in characters)", () => {
      expect(FIELD_MAX_LENGTH).toEqual({ airline_name: 80, aircraft_name: 80, registration: 10, note: 500 });
      const v = ok({ ...base, airline_name: "ữ".repeat(80), aircraft_name: "b".repeat(80), note: "😀".repeat(500) });
      expect(v.airline_name).toHaveLength(80);
      expect(fields({ ...base, airline_name: "a".repeat(81), aircraft_name: "b".repeat(81), note: "n".repeat(501) })).toEqual({
        airline_name: "E-LENGTH", aircraft_name: "E-LENGTH", note: "E-LENGTH",
      });
    });
    it("BR-01 non-string text fields -> E-VALID; numbers become strings", () => {
      expect(fields({ ...base, note: { a: 1 }, airline_name: [] })).toEqual({ note: "E-VALID", airline_name: "E-VALID" });
      expect(ok({ ...base, note: 42 }).note).toBe("42");
      expect(fields({ ...base, note: Infinity })).toEqual({ note: "E-VALID" });
    });
  });

  describe("lookup_source (SR-F-19)", () => {
    it("SR-F-19.1 aerodatabox, adsbdb, manual kept; default manual", () => {
      expect(ok({ ...base, lookup_source: "aerodatabox" }).lookup_source).toBe("aerodatabox");
      expect(ok({ ...base, lookup_source: "ADSBDB" }).lookup_source).toBe("adsbdb");
      expect(ok({ ...base, lookup_source: "manual" }).lookup_source).toBe("manual");
      expect(ok(base).lookup_source).toBe("manual");
    });
    it("SR-F-19 invalid lookup_source -> manual, not an error", () => {
      expect(ok({ ...base, lookup_source: "google" }).lookup_source).toBe("manual");
      expect(ok({ ...base, lookup_source: 5 }).lookup_source).toBe("manual");
    });
  });

  it("SR-F-15 every error is reported at once", () => {
    expect(
      fields({
        date: "2099-01-01", origin_iata: "XYZ", dest_iata: "", flight_number: "12345", dep_time: "25:00", arr_time: "07:00", arr_day_offset: 9,
        duration_manual: true, duration_min: 0, aircraft_icao_type: "TOOLONG", registration: "X".repeat(11), seat: "A1",
        seat_class: "luxury", airline_name: "a".repeat(81), aircraft_name: "b".repeat(81), note: "n".repeat(501),
      }),
    ).toEqual({
      date: "E-FUTURE", origin_iata: "E-AIRPORT", dest_iata: "E-REQUIRED", flight_number: "E-FN", dep_time: "E-TIME", arr_time: "E-VALID",
      duration_min: "E-DURATION", aircraft_icao_type: "E-AIRCRAFT", registration: "E-LENGTH", seat: "E-SEAT", seat_class: "E-VALID",
      airline_name: "E-LENGTH", aircraft_name: "E-LENGTH", note: "E-LENGTH",
    });
  });

  it("§5.1 demo F1..F8 inputs all validate", () => {
    const demo = [
      { flight_number: "VN253", date: "2026-03-14", origin_iata: "SGN", dest_iata: "HAN", dep_time: "06:00", arr_time: "08:05", aircraft_icao_type: "A321" },
      { flight_number: "VJ122", date: "2026-03-16", origin_iata: "HAN", dest_iata: "SGN", dep_time: "21:10", arr_time: "23:20", aircraft_icao_type: "A320" },
      { flight_number: "VN124", date: "2025-12-20", origin_iata: "SGN", dest_iata: "DAD", dep_time: "07:00", arr_time: "08:20", aircraft_icao_type: "A321" },
      { flight_number: "VN300", date: "2025-07-01", origin_iata: "SGN", dest_iata: "NRT", dep_time: "00:05", arr_time: "07:35", aircraft_icao_type: "B789" },
      { flight_number: "UA1234", date: "2025-05-10", origin_iata: "AUS", dest_iata: "SFO", dep_time: "07:00", arr_time: "09:00", aircraft_icao_type: "B738" },
      { flight_number: "VN98", date: "2025-09-02", origin_iata: "SGN", dest_iata: "SFO", dep_time: "23:30", arr_time: "23:25", aircraft_icao_type: "A359" },
      { date: "2024-08-15", origin_iata: "AUS", dest_iata: "DFW" },
      { flight_number: "VN408", date: "2024-02-10", origin_iata: "SGN", dest_iata: "ICN", dep_time: "23:50", arr_time: "07:00", arr_day_offset: 1, aircraft_icao_type: "B789" },
    ];
    for (const d of demo) expect(validateFlightInput(d, ctx).ok, JSON.stringify(d)).toBe(true);
  });

  it("SR-NF-08 the zod request schema accepts the same body shape", () => {
    expect(flightInputSchema.safeParse({ ...base, distance_km: 1 }).success).toBe(true);
  });
});

describe("helpers", () => {
  it("isValidIsoDate", () => {
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2023-02-29")).toBe(false);
    expect(isValidIsoDate("2023-2-1")).toBe(false);
  });
  it("isValidTime", () => {
    expect(isValidTime("23:59")).toBe(true);
    expect(isValidTime("24:00")).toBe(false);
  });
});
