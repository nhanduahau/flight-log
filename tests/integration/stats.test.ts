// SR-F-29..41 via GET /api/stats with F1..F8 (Bảng 31).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb } from "@/lib/db/client";
import type { StatsResponse } from "@/lib/types";
import { GET as statsGet } from "@/app/api/stats/route";
import { type ErrBody, read, req, seedDemo, setupTestDb } from "../helpers";

let ids: Record<string, string>;
let all: StatsResponse;
const stats = async (qs = "") => read<StatsResponse & ErrBody>(statsGet(req(`/api/stats${qs}`)));

beforeAll(async () => {
  await setupTestDb();
  ids = seedDemo();
  const r = await stats();
  expect(r.status).toBe(200);
  all = r.body;
});
afterAll(() => closeDb());

describe("SR-F-34 số tổng", () => {
  it("SR-F-34.1 tổng của F1..F8", () => {
    expect(all.year).toBeNull();
    expect(all.years).toEqual(["2026", "2025", "2024"]);
    expect(all.totals).toEqual({ flights: 8, distance_km: 26192.4, duration_min: 2103, airports: 8, countries: 4, airlines: 3 });
  });
});

describe("SR-F-35 so sánh", () => {
  it("SR-F-35.1 vòng trái đất và mặt trăng", () => {
    expect(all.comparisons).toEqual({ earth_laps: 0.6536, moon_ratio: 0.0681 });
  });
});

describe("SR-F-36 theo loại máy bay", () => {
  it("SR-F-36.1 thứ tự và km", () => {
    expect(all.by_aircraft.map((r) => [r.icao_type, r.count, r.distance_km])).toEqual([
      ["B789", 2, 7946.5],
      ["A321", 2, 1764.8],
      ["A359", 1, 12598.5],
      ["B738", 1, 2416.5],
      ["A320", 1, 1160.2],
      [null, 1, 305.9],
    ]);
    expect(all.by_aircraft[0]).toEqual({ icao_type: "B789", name: "Boeing 787-9", family: "Boeing 787", count: 2, distance_km: 7946.5 });
    expect(all.by_aircraft[5]).toMatchObject({ icao_type: null, name: null, family: null });
  });

  it("SR-F-36.2 gộp theo họ", () => {
    expect(all.by_family.map((r) => [r.family, r.count])).toEqual([
      ["Airbus A320 family", 3],
      ["Boeing 787", 2],
      ["Airbus A350", 1],
      ["Boeing 737", 1],
      [null, 1],
    ]);
    expect(all.by_family[0]).toEqual({ family: "Airbus A320 family", count: 3, distance_km: 2925 });
  });
});

describe("SR-F-37 theo hãng", () => {
  it("SR-F-37.1 Vietnam Airlines, United, Vietjet, Chưa rõ", () => {
    expect(all.by_airline.map((r) => [r.name, r.count, r.distance_km])).toEqual([
      ["Vietnam Airlines", 5, 22309.8],
      ["United", 1, 2416.5],
      ["Vietjet", 1, 1160.2],
      [null, 1, 305.9],
    ]);
  });
});

describe("SR-F-38 sân bay và tuyến", () => {
  it("SR-F-38.1 / SR-F-29.1 sân bay ghé", () => {
    expect(all.by_airport).toHaveLength(8);
    expect(all.by_airport[0]).toEqual({
      iata: "SGN",
      name: "Tan Son Nhat International Airport",
      city: "Ho Chi Minh City",
      country_iso: "VN",
      lat: 10.8188,
      lon: 106.652,
      visits: 6,
    });
    // Bảng 31 lists HAN as the only 2-visit airport, but F5+F7 both touch AUS and F5+F6 both touch SFO
    // (6+2+6 = 14 visits for 8 flights is impossible; the data gives 16). We assert the data.
    expect(all.by_airport.slice(1).map((a) => [a.iata, a.visits])).toEqual([
      ["AUS", 2],
      ["HAN", 2],
      ["SFO", 2],
      ["DAD", 1],
      ["DFW", 1],
      ["ICN", 1],
      ["NRT", 1],
    ]);
    expect(all.by_airport.reduce((n, a) => n + a.visits, 0)).toBe(16);
  });

  it("SR-F-38.1 / SR-F-30.1 tuyến gộp hai chiều", () => {
    expect(all.by_route).toHaveLength(7);
    expect(all.by_route[0]).toEqual({
      a: "HAN",
      b: "SGN",
      count: 2,
      distance_km: 1160.2,
      a_lat: 21.221201,
      a_lon: 105.806999,
      b_lat: 10.8188,
      b_lon: 106.652,
    });
    for (const r of all.by_route) expect(r.a < r.b).toBe(true);
    expect(all.by_route.slice(1).every((r) => r.count === 1)).toBe(true);
    const keys = all.by_route.map((r) => `${r.a}-${r.b}`).sort();
    expect(keys).toEqual(["AUS-DFW", "AUS-SFO", "DAD-SGN", "HAN-SGN", "ICN-SGN", "NRT-SGN", "SFO-SGN"]);
  });
});

describe("SR-F-39 theo năm", () => {
  it("SR-F-39.1 năm tăng dần", () => {
    expect(all.by_year).toEqual([
      { year: "2024", flights: 2, distance_km: 3868.6 },
      { year: "2025", flights: 4, distance_km: 20003.4 },
      { year: "2026", flights: 2, distance_km: 2320.4 },
    ]);
  });
});

describe("SR-F-40 kỷ lục", () => {
  it("SR-F-40.1 dài nhất, ngắn nhất, trung bình", () => {
    expect(all.records.longest).toEqual({
      id: ids.F6,
      flight_number: "VN98",
      date: "2025-09-02",
      origin_iata: "SGN",
      dest_iata: "SFO",
      distance_km: 12598.5,
      duration_min: 835,
      duration_source: "times",
    });
    expect(all.records.shortest).toMatchObject({
      id: ids.F7,
      flight_number: null,
      origin_iata: "AUS",
      dest_iata: "DFW",
      distance_km: 305.9,
      duration_min: 53,
      duration_source: "estimated",
    });
    expect(all.records.avg_distance_km).toBe(3274.05);
    expect(all.records.avg_duration_min).toBe(262.9);
    expect(all.records.estimated_count).toBe(1);
  });
});

describe("SR-F-41 lọc năm", () => {
  it("SR-F-41.1 năm 2025", async () => {
    const r = await stats("?year=2025");
    expect(r.status).toBe(200);
    const s = r.body;
    expect(s.year).toBe("2025");
    expect(s.years).toEqual(["2026", "2025", "2024"]);
    expect(s.totals).toEqual({ flights: 4, distance_km: 20003.4, duration_min: 1485, airports: 5, countries: 3, airlines: 2 });
    expect(s.by_airport).toHaveLength(5);
    expect(s.by_year).toEqual([{ year: "2025", flights: 4, distance_km: 20003.4 }]);
    expect(s.records.longest?.id).toBe(ids.F6);
    expect(s.records.shortest?.id).toBe(ids.F3);
    expect(s.records.estimated_count).toBe(0);
  });

  it("SR-F-41.2 năm không có chuyến", async () => {
    const s = (await stats("?year=2019")).body;
    expect(s.year).toBe("2019");
    expect(s.years).toEqual(["2026", "2025", "2024"]);
    expect(s.totals).toEqual({ flights: 0, distance_km: 0, duration_min: 0, airports: 0, countries: 0, airlines: 0 });
    expect(s.comparisons).toEqual({ earth_laps: 0, moon_ratio: 0 });
    for (const k of ["by_aircraft", "by_family", "by_airline", "by_airport", "by_route", "by_year"] as const) expect(s[k]).toEqual([]);
    expect(s.records).toEqual({ longest: null, shortest: null, avg_distance_km: 0, avg_duration_min: 0, estimated_count: 0 });
  });

  it("năm sai dạng trả 400 E-VALID", async () => {
    const r = await stats("?year=abcd");
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("E-VALID");
  });
});
