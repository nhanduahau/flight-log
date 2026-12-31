import { describe, expect, it } from "vitest";
import { dayOffset, FILLABLE_FIELDS, mapLeg, mapLegs, resolveAirport } from "@/lib/lookup/mapper";
import { withTicketAircraft } from "@/lib/lookup/service";
import type { ProviderLeg } from "@/lib/lookup/types";
import { MAX_LEGS } from "@/lib/rules/constants";
import { fakeRef } from "./helpers";

function leg(over: Partial<ProviderLeg> = {}): ProviderLeg {
  return {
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
    ...over,
  };
}

describe("mapLeg", () => {
  it("only supplements a ticket with aircraft from a single matching dated flight", () => {
    const ticket = mapLeg(fakeRef, leg({ aircraft_model: null, registration: null }));
    const dated = mapLeg(fakeRef, leg({ dep_local: "2026-03-14T06:05" }));
    const enriched = withTicketAircraft(ticket, [dated]);
    expect(enriched).toMatchObject({ dep_time: "06:00", aircraft_icao_type: "A321", registration: "VN-A899" });
    expect(enriched.filled_fields).toContain("aircraft_icao_type");
    expect(withTicketAircraft(ticket, [{ ...dated, origin: dated.dest, dest: dated.origin }])).toEqual(ticket);
    expect(withTicketAircraft(ticket, [dated, { ...dated, registration: "VN-A888" }])).toEqual(ticket);
    expect(withTicketAircraft(ticket, [{ ...dated, flight_number: "VN252" }])).toEqual(ticket);
    expect(withTicketAircraft(enriched, [{ ...dated, aircraft_icao_type: "B789" }])).toEqual(enriched);
  });
  it("maps X1 to the §4.8 shape with every field filled", () => {
    expect(mapLeg(fakeRef, leg())).toEqual({
      flight_number: "VN253",
      airline_name: "Vietnam Airlines",
      airline_iata: "VN",
      airline_icao: "HVN",
      origin: { iata: "SGN", name: "Tan Son Nhat International Airport", city: "Ho Chi Minh City", lat: 10.8188, lon: 106.652 },
      dest: { iata: "HAN", name: "Noi Bai International Airport", city: "Hanoi (Soc Son)", lat: 21.221201, lon: 105.806999 },
      dep_time: "06:00",
      arr_time: "08:05",
      arr_day_offset: 0,
      aircraft_icao_type: "A321",
      aircraft_name: "Airbus A321",
      registration: "VN-A899",
      filled_fields: [...FILLABLE_FIELDS],
    });
  });

  it("SR-F-12 unknown airport is null and not in filled_fields", () => {
    const m = mapLeg(fakeRef, leg({ origin: { iata: "ZZZ", icao: "ZZZZ" } }));
    expect(m.origin).toBeNull();
    expect(m.dest?.iata).toBe("HAN");
    expect(m.filled_fields).not.toContain("origin_iata");
    expect(m.filled_fields).toContain("dest_iata");
  });

  it("resolves ICAO-only airports, and falls back to ICAO when IATA is unknown", () => {
    expect(resolveAirport(fakeRef, { iata: null, icao: "vvts" })?.iata).toBe("SGN");
    expect(resolveAirport(fakeRef, { iata: "QQQ", icao: "VVNB" })?.iata).toBe("HAN");
    expect(resolveAirport(fakeRef, { iata: null, icao: null })).toBeNull();
  });

  it("adsbdb style leg: no times, no aircraft", () => {
    const m = mapLeg(fakeRef, leg({ dep_local: null, arr_local: null, aircraft_model: null, registration: null }));
    expect(m.dep_time).toBeNull();
    expect(m.arr_time).toBeNull();
    expect(m.arr_day_offset).toBeNull();
    expect(m.aircraft_icao_type).toBeNull();
    expect(m.aircraft_name).toBeNull();
    expect(m.filled_fields).toEqual(["flight_number", "airline_name", "origin_iata", "dest_iata"]);
  });

  it("uses a source ICAO code first, and keeps the model when no type matches", () => {
    expect(mapLeg(fakeRef, leg({ aircraft_icao_type: "b789", aircraft_model: "whatever" }))).toMatchObject({
      aircraft_icao_type: "B789",
      aircraft_name: "Boeing 787-9",
    });
    expect(mapLeg(fakeRef, leg({ aircraft_icao_type: "C172", aircraft_model: "Cessna 172" }))).toMatchObject({
      aircraft_icao_type: "C172",
      aircraft_name: "Cessna 172",
    });
    const unknown = mapLeg(fakeRef, leg({ aircraft_model: "Tupolev Tu-154" }));
    expect(unknown.aircraft_icao_type).toBeNull();
    expect(unknown.aircraft_name).toBe("Tupolev Tu-154");
    expect(unknown.filled_fields).not.toContain("aircraft_icao_type");
    expect(mapLeg(fakeRef, leg({ aircraft_icao_type: "TOOLONG1" })).aircraft_icao_type).toBe("A321");
  });

  it("drops values that would fail BR-01 and trims the rest", () => {
    const m = mapLeg(fakeRef, leg({ registration: "  vn-a899 ", airline_name: "x".repeat(100) }));
    expect(m.registration).toBe("VN-A899");
    expect(m.airline_name).toHaveLength(80);
    expect(mapLeg(fakeRef, leg({ registration: "ABCDEFGHIJK" })).registration).toBeNull();
    expect(mapLeg(fakeRef, leg({ airline_name: "  " })).filled_fields).not.toContain("airline_name");
  });

  it("day offset across midnight and time zones", () => {
    expect(dayOffset("2024-02-10T23:50", "2024-02-11T07:00")).toBe(1);
    expect(dayOffset("2025-09-02T23:30", "2025-09-02T23:25")).toBe(0);
    expect(dayOffset("2026-01-01T01:00", "2025-12-31T20:00")).toBe(-1);
    expect(dayOffset("2026-03-14T06:00", null)).toBeNull();
    const m = mapLeg(fakeRef, leg({ dep_local: "2026-03-14T23:50", arr_local: "2026-03-15T07:00" }));
    expect(m.arr_day_offset).toBe(1);
    expect(mapLeg(fakeRef, leg({ arr_local: null })).arr_day_offset).toBeNull();
  });
});

describe("mapLegs", () => {
  it("SR-F-11 sorts by departure time, nulls last, keeps MAX_LEGS", () => {
    const legs = [
      leg({ dep_local: null, registration: "N1" }),
      leg({ dep_local: "2026-03-10T09:30", registration: "B" }),
      leg({ dep_local: "2026-03-10T07:00", registration: "A" }),
      leg({ dep_local: "2026-03-10T12:00", registration: "C" }),
      leg({ dep_local: "2026-03-10T13:00", registration: "D" }),
      leg({ dep_local: "2026-03-10T14:00", registration: "E" }),
      leg({ dep_local: "2026-03-10T15:00", registration: "F" }),
    ];
    const out = mapLegs(fakeRef, legs);
    expect(out).toHaveLength(MAX_LEGS);
    expect(out.map((l) => l.registration)).toEqual(["A", "B", "C", "D", "E"]);
    expect(mapLegs(fakeRef, [leg({ dep_local: null, registration: "N1" }), leg({ registration: "X" })]).map((l) => l.registration)).toEqual([
      "X",
      "N1",
    ]);
  });
});
