import { describe, expect, it } from "vitest";
import { composeLocal, computeDuration, estimateDurationMin, isValidDurationMin, splitLocal } from "@/lib/rules/duration";

const VN = "Asia/Ho_Chi_Minh";
const LA = "America/Los_Angeles";
const CHI = "America/Chicago";

function times(dep: string, oz: string, arr: string, dz: string, km = 1000) {
  return computeDuration({ dep_local: dep, arr_local: arr, origin_tz: oz, dest_tz: dz, distance_km: km });
}

describe("computeDuration (BR-07, §4.7.5)", () => {
  it("SR-F-17.2 SGN->SFO 23:30 -> 23:25 same day = 835 min (date line)", () => {
    expect(times("2025-09-02T23:30", VN, "2025-09-02T23:25", LA, 12598.5)).toEqual({ ok: true, minutes: 835, source: "times" });
  });
  it("SR-F-17.1 F4 SGN->NRT 00:05 -> 07:35 = 330", () => {
    expect(times("2025-07-01T00:05", VN, "2025-07-01T07:35", "Asia/Tokyo")).toEqual({ ok: true, minutes: 330, source: "times" });
  });
  it("§5.1 F8 SGN->ICN 23:50 -> next day 07:00 = 310", () => {
    expect(times("2024-02-10T23:50", VN, "2024-02-11T07:00", "Asia/Seoul")).toEqual({ ok: true, minutes: 310, source: "times" });
  });
  it("§5.1 F1 SGN->HAN 06:00 -> 08:05 = 125 (HAN as Asia/Bangkok)", () => {
    expect(times("2026-03-14T06:00", VN, "2026-03-14T08:05", "Asia/Bangkok")).toEqual({ ok: true, minutes: 125, source: "times" });
  });
  it("§5.1 F5 AUS->SFO 07:00 -> 09:00 = 240", () => {
    expect(times("2025-05-10T07:00", CHI, "2025-05-10T09:00", LA)).toMatchObject({ ok: true, minutes: 240 });
  });
  it("§5.4 DST at AUS 2025-03-09: 01:30 CST -> 03:30 CDT is 60 min", () => {
    expect(times("2025-03-09T01:30", CHI, "2025-03-09T03:30", CHI)).toMatchObject({ ok: true, minutes: 60, source: "times" });
  });
  it("§5.4 DST at AUS 2025-03-09: AUS 07:00 -> SFO 09:00 is 240 (CDT -5, PDT -7)", () => {
    expect(times("2025-03-09T07:00", CHI, "2025-03-09T09:00", LA)).toMatchObject({ minutes: 240 });
  });
  it("§5.4 DST at AUS: non-existent 02:30 is shifted by luxon, not by us", () => {
    // 02:30 does not exist on 2025-03-09 in Chicago; luxon reads it as 03:30 CDT.
    expect(times("2025-03-09T02:30", CHI, "2025-03-09T04:30", CHI)).toMatchObject({ minutes: 60 });
  });
  it("§5.4 DST fall back at AUS 2025-11-02: 00:30 CDT -> 01:30 is resolved by luxon", () => {
    const r = times("2025-11-02T00:30", CHI, "2025-11-02T02:30", CHI);
    expect(r).toMatchObject({ ok: true, minutes: 180, source: "times" });
  });
  it("§5.4 arrival -1 day across the date line gives a positive duration", () => {
    // HNL is UTC-10; Tokyo UTC+9. Dep NRT 2025-01-02 21:00 JST = 12:00Z, arr HNL 2025-01-02 09:00 HST = 19:00Z.
    expect(times("2025-01-02T21:00", "Asia/Tokyo", "2025-01-02T09:00", "Pacific/Honolulu")).toMatchObject({ minutes: 420 });
    // LAX -> SYD +2 days: dep 2025-01-01 22:00 PST (06:00Z 01-02) arr 2025-01-03 08:30 AEDT (21:30Z 01-02).
    expect(times("2025-01-01T22:00", LA, "2025-01-03T08:30", "Australia/Sydney")).toMatchObject({ minutes: 930 });
  });
  it("§5.4 boundary 1 and 1440 minutes from times are accepted", () => {
    expect(times("2025-01-01T10:00", VN, "2025-01-01T10:01", VN)).toMatchObject({ ok: true, minutes: 1 });
    expect(times("2025-01-01T10:00", VN, "2025-01-02T10:00", VN)).toMatchObject({ ok: true, minutes: 1440 });
  });
  it("§4.7.5 bước 4 0, negative and > 1440 minutes from times -> E-DURATION on arr_time", () => {
    const err = { ok: false, code: "E-DURATION", field: "arr_time" };
    expect(times("2025-01-01T10:00", VN, "2025-01-01T10:00", VN)).toEqual(err);
    expect(times("2025-01-01T10:00", VN, "2025-01-01T09:00", VN)).toEqual(err);
    expect(times("2025-01-01T10:00", VN, "2025-01-02T10:01", VN)).toEqual(err);
  });
  it("BR-07 seconds-free rounding: result is an integer", () => {
    const r = times("2025-01-01T10:00", "Asia/Kolkata", "2025-01-01T12:00", "Asia/Kathmandu");
    expect(r).toMatchObject({ ok: true, minutes: 105 }); // +05:30 vs +05:45
  });

  it("SR-F-17.4 manual 65 -> manual source, wins over times", () => {
    expect(
      computeDuration({ duration_manual: true, duration_min: 65, dep_local: "2025-01-01T10:00", arr_local: "2025-01-01T12:00", origin_tz: VN, dest_tz: VN, distance_km: 305.9 }),
    ).toEqual({ ok: true, minutes: 65, source: "manual" });
  });
  it("§5.4 manual boundaries 1 and 1440 ok", () => {
    expect(computeDuration({ duration_manual: true, duration_min: 1, distance_km: 1 })).toMatchObject({ ok: true, minutes: 1 });
    expect(computeDuration({ duration_manual: true, duration_min: 1440, distance_km: 1 })).toMatchObject({ ok: true, minutes: 1440 });
  });
  it("SR-F-17.4 manual 25 h (1500) -> E-DURATION on duration_min; also 0 and fractional", () => {
    const err = { ok: false, code: "E-DURATION", field: "duration_min" };
    expect(computeDuration({ duration_manual: true, duration_min: 1500, distance_km: 1 })).toEqual(err);
    expect(computeDuration({ duration_manual: true, duration_min: 1441, distance_km: 1 })).toEqual(err);
    expect(computeDuration({ duration_manual: true, duration_min: 0, distance_km: 1 })).toEqual(err);
    expect(computeDuration({ duration_manual: true, duration_min: 12.5, distance_km: 1 })).toEqual(err);
  });
  it("BR-07 duration_min without the manual flag is ignored", () => {
    expect(computeDuration({ duration_min: 65, distance_km: 305.9 })).toEqual({ ok: true, minutes: 53, source: "estimated" });
  });
  it("BR-07 manual flag without duration_min falls through to times", () => {
    expect(computeDuration({ duration_manual: true, duration_min: null, dep_local: "2025-01-01T10:00", arr_local: "2025-01-01T11:00", origin_tz: VN, dest_tz: VN, distance_km: 1 })).toMatchObject({ source: "times", minutes: 60 });
  });

  it("SR-F-17.3 F7 AUS-DFW 305.9 km estimated = 53", () => {
    expect(computeDuration({ distance_km: 305.9 })).toEqual({ ok: true, minutes: 53, source: "estimated" });
  });
  it("BR-07 partial times (no arr, or no tz) -> estimated", () => {
    expect(computeDuration({ dep_local: "2025-01-01T10:00", arr_local: null, origin_tz: VN, dest_tz: VN, distance_km: 1160.2 })).toMatchObject({ source: "estimated", minutes: 117 });
    expect(computeDuration({ dep_local: "2025-01-01T10:00", arr_local: "2025-01-01T12:00", origin_tz: VN, dest_tz: null, distance_km: 1160.2 })).toMatchObject({ source: "estimated" });
  });
  it("BR-07 unknown time zone -> estimated instead of NaN", () => {
    expect(times("2025-01-01T10:00", "Bad/Zone", "2025-01-01T12:00", VN, 305.9)).toEqual({ ok: true, minutes: 53, source: "estimated" });
  });
  it("BR-07 estimate is clamped to 1440 for extreme distances", () => {
    expect(computeDuration({ distance_km: 20000 })).toEqual({ ok: true, minutes: 1440, source: "estimated" });
  });
});

describe("estimateDurationMin (BR-07)", () => {
  it("BR-07 round(km/800*60+30)", () => {
    expect(estimateDurationMin(305.9)).toBe(53);
    expect(estimateDurationMin(0)).toBe(30);
    expect(estimateDurationMin(12598.5)).toBe(975);
    expect(estimateDurationMin(20000)).toBe(1530);
  });
});

describe("isValidDurationMin", () => {
  it("BR-01 integer 1..1440 only", () => {
    expect([1, 1440, 600].every(isValidDurationMin)).toBe(true);
    expect([0, 1441, -5, 1.5, NaN, "60", null].some((v) => isValidDurationMin(v))).toBe(false);
  });
});

describe("composeLocal / splitLocal (BR-15)", () => {
  it("BR-15 dep_local = date + T + time", () => {
    expect(composeLocal("2025-09-02", "23:30")).toBe("2025-09-02T23:30");
    expect(composeLocal("2025-09-02", " 06:05 ", 0)).toBe("2025-09-02T06:05");
  });
  it("§5.4 arrival offsets -1 and +2 across month/year/leap day", () => {
    expect(composeLocal("2024-02-10", "07:00", 1)).toBe("2024-02-11T07:00");
    expect(composeLocal("2025-01-01", "09:00", -1)).toBe("2024-12-31T09:00");
    expect(composeLocal("2024-02-28", "08:30", 2)).toBe("2024-03-01T08:30");
    expect(composeLocal("2025-12-31", "08:30", 2)).toBe("2026-01-02T08:30");
    expect(composeLocal("2025-12-31", "08:30", null)).toBe("2025-12-31T08:30");
  });
  it("BR-15 null when time missing or invalid, or offset/date invalid", () => {
    expect(composeLocal("2025-09-02", null)).toBeNull();
    expect(composeLocal("2025-09-02", undefined)).toBeNull();
    expect(composeLocal("2025-09-02", "")).toBeNull();
    expect(composeLocal("2025-09-02", "24:00")).toBeNull();
    expect(composeLocal("2025-09-02", "6:05")).toBeNull();
    expect(composeLocal("2025-09-02", "06:05", 3)).toBeNull();
    expect(composeLocal("2025-09-02", "06:05", -2)).toBeNull();
    expect(composeLocal("2025-09-02", "06:05", 0.5)).toBeNull();
    expect(composeLocal("2025-02-30", "06:05")).toBeNull();
    expect(composeLocal("bad", "06:05")).toBeNull();
  });
  it("BR-15 splitLocal is the inverse of composeLocal", () => {
    for (const off of [-1, 0, 1, 2]) {
      const date = "2025-12-31";
      const dep = composeLocal(date, "23:50");
      const arr = composeLocal(date, "07:00", off);
      expect(splitLocal(date, dep, arr)).toEqual({ dep_time: "23:50", arr_time: "07:00", arr_day_offset: off });
    }
  });
  it("BR-15 splitLocal with nulls", () => {
    expect(splitLocal("2025-01-01", null, null)).toEqual({ dep_time: null, arr_time: null, arr_day_offset: 0 });
    expect(splitLocal("2025-01-01", "2025-01-01T10:00", null)).toEqual({ dep_time: "10:00", arr_time: null, arr_day_offset: 0 });
    expect(splitLocal("2025-01-01", null, "2025-01-02T10:00")).toEqual({ dep_time: null, arr_time: "10:00", arr_day_offset: 1 });
  });
  it("BR-15 splitLocal tolerates malformed values", () => {
    expect(splitLocal("bad", "short", "xxxx-yy-zzT10:00")).toEqual({ dep_time: null, arr_time: "10:00", arr_day_offset: 0 });
  });
});
