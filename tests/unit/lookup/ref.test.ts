import { describe, expect, it } from "vitest";
import { matchAircraftByName } from "@/lib/lookup/ref";
import { AIRCRAFT_TYPES } from "@/lib/setup/aircraft-types";

const code = (m: string) => matchAircraftByName(AIRCRAFT_TYPES, m)?.icao_type ?? null;

describe("aircraftByName", () => {
  it.each([
    ["Airbus A321", "A321"],
    ["airbus a321", "A321"],
    ["Airbus A321-200", "A321"],
    ["Airbus A321 (Sharklets)", "A321"],
    ["Airbus A321neo", "A21N"],
    ["Airbus A321 neo", "A21N"],
    ["Airbus A320-251N", "A20N"],
    ["Airbus A321-271NX", "A21N"],
    ["Airbus A350-941", "A359"],
    ["A350-1041", "A35K"],
    ["Airbus A330-343", "A333"],
    ["Boeing B737-8 MAX", "B38M"],
    ["Boeing 737 MAX8", "B38M"],
    ["Boeing 737-924ER", "B739"],
    ["32Q", "A21N"],
    ["7M8", "B38M"],
    ["739", "B739"],
    ["Boeing 787-9", "B789"],
    ["Boeing 787-9 Dreamliner", "B789"],
    ["Boeing 787-10 Dreamliner", "B78X"],
    ["Boeing 737-800", "B738"],
    ["Boeing 737 MAX 8", "B38M"],
    ["Boeing 777-300ER", "B77W"],
    ["Boeing 777-200LR", "B77L"],
    ["Airbus A350-900", "A359"],
    ["Airbus A350-1000", "A35K"],
    ["A321-231", "A321"],
    ["737-800", "B738"],
    ["A321", "A321"],
    ["ATR 72-600", "AT76"],
  ])("%s -> %s", (model, expected) => {
    expect(code(model)).toBe(expected);
  });

  it.each(["", "   ", "Cessna 172", "Tupolev Tu-154", "787", "Airbus A350"])("no match for %j", (model) => {
    expect(code(model)).toBeNull();
  });
});
