import { describe, expect, it } from "vitest";
import { dedupeKey } from "@/lib/rules/dedupe";

const base = { flight_number: "VN253", date: "2026-03-14", origin_iata: "SGN", dest_iata: "HAN", dep_local: "2026-03-14T06:00" };

describe("dedupeKey (BR-14, §4.7.7)", () => {
  it("BR-14 with flight_number: fn|date|origin|dest (dep_local ignored)", () => {
    expect(dedupeKey(base)).toBe("VN253|2026-03-14|SGN|HAN");
    expect(dedupeKey({ ...base, dep_local: null })).toBe(dedupeKey(base));
    expect(dedupeKey({ ...base, dep_local: "2026-03-14T09:00" })).toBe(dedupeKey(base));
  });
  it("BR-14 different route or date is not a duplicate", () => {
    expect(dedupeKey({ ...base, dest_iata: "DAD" })).not.toBe(dedupeKey(base));
    expect(dedupeKey({ ...base, origin_iata: "HAN", dest_iata: "SGN" })).not.toBe(dedupeKey(base));
    expect(dedupeKey({ ...base, date: "2026-03-15" })).not.toBe(dedupeKey(base));
  });
  it("BR-14 without flight_number: date|origin|dest|dep_local", () => {
    expect(dedupeKey({ ...base, flight_number: null })).toBe("2026-03-14|SGN|HAN|2026-03-14T06:00");
  });
  it("BR-14 two empty dep_local count as equal", () => {
    const a = dedupeKey({ ...base, flight_number: null, dep_local: null });
    expect(a).toBe("2026-03-14|SGN|HAN|");
    expect(dedupeKey({ ...base, flight_number: "", dep_local: "" })).toBe(a);
  });
  it("BR-14 without flight_number, different dep_local is not a duplicate", () => {
    expect(dedupeKey({ ...base, flight_number: null })).not.toBe(dedupeKey({ ...base, flight_number: null, dep_local: "2026-03-14T07:00" }));
  });
  it("BR-14 a numbered and an unnumbered flight never collide", () => {
    expect(dedupeKey(base)).not.toBe(dedupeKey({ ...base, flight_number: null }));
  });
});
