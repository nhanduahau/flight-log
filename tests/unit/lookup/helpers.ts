// Shared test helpers for lookup tests (no network).
import { vi } from "vitest";
import { AIRCRAFT_TYPES } from "@/lib/setup/aircraft-types";
import { matchAircraftByName } from "@/lib/lookup/ref";
import type { RefData } from "@/lib/lookup/types";
import type { Airport, FlightNumberParts } from "@/lib/types";

function ap(iata: string, icao: string, name: string, city: string, lat: number, lon: number): Airport {
  return { iata, icao, name, city, country_iso: "VN", lat, lon, size: "large", tz: "Asia/Ho_Chi_Minh", name_search: name.toLowerCase() };
}

export const AIRPORTS: Airport[] = [
  ap("SGN", "VVTS", "Tan Son Nhat International Airport", "Ho Chi Minh City", 10.8188, 106.652),
  ap("HAN", "VVNB", "Noi Bai International Airport", "Hanoi (Soc Son)", 21.221201, 105.806999),
  ap("DAD", "VVDN", "Da Nang International Airport", "Da Nang", 16.0439, 108.198997),
];

export const fakeRef: RefData = {
  airportByIata: (c) => AIRPORTS.find((a) => a.iata === c) ?? null,
  airportByIcao: (c) => AIRPORTS.find((a) => a.icao === c) ?? null,
  aircraftByType: (c) => AIRCRAFT_TYPES.find((t) => t.icao_type === c) ?? null,
  aircraftByName: (m) => matchAircraftByName(AIRCRAFT_TYPES, m),
};

export function parts(code: string, number: string, kind: "iata" | "icao" = "iata", suffix = ""): FlightNumberParts {
  return { code, kind, number, suffix, normalized: code + number + suffix };
}

/** Spies on console.log / warn / error and collects every line written by lib/log. */
export function captureConsole() {
  const lines: { level: "log" | "warn" | "error"; text: string }[] = [];
  const spies = (["log", "warn", "error"] as const).map((level) =>
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      lines.push({ level, text: args.map(String).join(" ") });
    }),
  );
  return {
    lines,
    sourceCalls: () => lines.filter((l) => l.text.includes("source call")),
    clear: () => lines.splice(0, lines.length),
    restore: () => spies.forEach((s) => s.mockRestore()),
  };
}
