import { describe, expect, it } from "vitest";
import {
  comparisons, formatDate, formatDecimal, formatDistance, formatDistanceValue, formatDurationLong, formatDurationShort,
  formatEarthLaps, formatInt, formatMoonRatio, formatTime, formatTotalDuration, formatTotalHours, kmToUnit,
} from "@/lib/rules/format";

describe("numbers vi-VN (BR-13)", () => {
  it("BR-13 Node Intl vi-VN groups with '.'", () => {
    expect(new Intl.NumberFormat("vi-VN").format(26192)).toBe("26.192");
  });
  it("BR-13 formatInt rounds and groups", () => {
    expect(formatInt(26192)).toBe("26.192");
    expect(formatInt(26192.4)).toBe("26.192");
    expect(formatInt(12598.5)).toBe("12.599");
    expect(formatInt(999)).toBe("999");
    expect(formatInt(1234567)).toBe("1.234.567");
    expect(formatInt(0)).toBe("0");
    expect(formatInt(-0.4)).toBe("0"); // never "-0"
  });
  it("BR-13 formatDecimal uses ',' for decimals", () => {
    expect(formatDecimal(0.6536, 2)).toBe("0,65");
    expect(formatDecimal(1160.25, 1)).toBe("1.160,3");
    expect(formatDecimal(2, 2)).toBe("2,00");
  });
});

describe("distance (BR-13, SR-F-47)", () => {
  it("§5.1 Bảng 31 26192.4 km -> '26.192 km'", () => {
    expect(formatDistance(26192.4, "km")).toBe("26.192 km");
  });
  it("SR-F-47.1 26192.4 km -> '16.275 mi'", () => {
    expect(formatDistance(26192.4, "mi")).toBe("16.275 mi");
  });
  it("SR-F-42.1 F6 12598.5 -> '12.599'", () => {
    expect(formatDistanceValue(12598.5, "km")).toBe("12.599");
  });
  it("SR-F-40.1 records: 12.599 km and 306 km; average 3.274 km", () => {
    expect(formatDistance(12598.5, "km")).toBe("12.599 km");
    expect(formatDistance(305.9, "km")).toBe("306 km");
    expect(formatDistance(26192.4 / 8, "km")).toBe("3.274 km");
  });
  it("SR-F-39.1 by year km", () => {
    expect([3868.6, 20003.4, 2320.4].map((k) => formatDistanceValue(k, "km"))).toEqual(["3.869", "20.003", "2.320"]);
  });
  it("BR-12 kmToUnit uses 1 mi = 1.609344 km", () => {
    expect(kmToUnit(1.609344, "mi")).toBeCloseTo(1, 12);
    expect(kmToUnit(100, "km")).toBe(100);
  });
});

describe("durations (BR-13)", () => {
  it("BR-13 formatDurationLong 125 -> '2 giờ 05 phút'", () => {
    expect(formatDurationLong(125)).toBe("2 giờ 05 phút");
  });
  it("SR-F-17.2 835 -> '13 giờ 55 phút'", () => {
    expect(formatDurationLong(835)).toBe("13 giờ 55 phút");
  });
  it("BR-13 53 -> '53 phút', estimated '~53 phút'", () => {
    expect(formatDurationLong(53)).toBe("53 phút");
    expect(formatDurationLong(53, true)).toBe("~53 phút");
    expect(formatDurationLong(53, false)).toBe("53 phút");
  });
  it("SR-F-17.1 330 -> '5 giờ 30 phút'; whole hours keep '00'", () => {
    expect(formatDurationLong(330)).toBe("5 giờ 30 phút");
    expect(formatDurationLong(60)).toBe("1 giờ 00 phút");
    expect(formatDurationLong(1440)).toBe("24 giờ 00 phút");
  });
  it("SR-F-40.1 average 262.9 min rounds to '4 giờ 23 phút'", () => {
    expect(formatDurationLong(262.9)).toBe("4 giờ 23 phút");
    expect(formatDurationLong(2103 / 8)).toBe("4 giờ 23 phút");
  });
  it("BR-13 0 and negative input -> '0 phút'", () => {
    expect(formatDurationLong(0)).toBe("0 phút");
    expect(formatDurationLong(-3)).toBe("0 phút");
  });
  it("SR-F-42.1 formatDurationShort 125 -> '2g05', 835 -> '13g55'", () => {
    expect(formatDurationShort(125)).toBe("2g05");
    expect(formatDurationShort(835)).toBe("13g55");
  });
  it("SR-F-17.3 formatDurationShort(53, true) -> '~0g53'", () => {
    expect(formatDurationShort(53, true)).toBe("~0g53");
    expect(formatDurationShort(53)).toBe("0g53");
    expect(formatDurationShort(262.9)).toBe("4g23");
  });
});

describe("totals (BR-13, §4.7.8)", () => {
  it("SR-F-34.1 2103 -> '1 ngày 11 giờ 3 phút' / '35 giờ 3 phút'", () => {
    expect(formatTotalDuration(2103)).toBe("1 ngày 11 giờ 3 phút");
    expect(formatTotalHours(2103)).toBe("35 giờ 3 phút");
  });
  it("SR-F-41.1 1485 -> '1 ngày 45 phút' / '24 giờ 45 phút'", () => {
    expect(formatTotalDuration(1485)).toBe("1 ngày 45 phút");
    expect(formatTotalHours(1485)).toBe("24 giờ 45 phút");
  });
  it("§5.4 0 -> '0 phút' / '0 giờ 0 phút'", () => {
    expect(formatTotalDuration(0)).toBe("0 phút");
    expect(formatTotalHours(0)).toBe("0 giờ 0 phút");
  });
  it("§4.7.8 drops zero parts", () => {
    expect(formatTotalDuration(60)).toBe("1 giờ");
    expect(formatTotalDuration(1440)).toBe("1 ngày");
    expect(formatTotalDuration(1441)).toBe("1 ngày 1 phút");
    expect(formatTotalDuration(45)).toBe("45 phút");
    expect(formatTotalHours(45)).toBe("0 giờ 45 phút");
  });
  it("§4.7.8 large totals group digits", () => {
    expect(formatTotalDuration(1440 * 1500)).toBe("1.500 ngày");
    expect(formatTotalHours(60 * 1234 + 5)).toBe("1.234 giờ 5 phút");
  });
});

describe("comparisons (BR-12, SR-F-35)", () => {
  it("SR-F-35.1 26192.4 km -> 0,65 vòng and 6,8%", () => {
    const c = comparisons(26192.4);
    expect(c.earth_laps).toBe(26192.4 / 40075);
    expect(c.moon_ratio).toBe(26192.4 / 384400);
    expect(formatEarthLaps(c.earth_laps)).toBe("0,65 vòng");
    expect(formatMoonRatio(c.moon_ratio)).toBe("6,8%");
  });
  it("BR-13 formatEarthLaps(0.6536) -> '0,65 vòng'", () => {
    expect(formatEarthLaps(0.6536)).toBe("0,65 vòng");
    expect(formatEarthLaps(0)).toBe("0,00 vòng");
  });
  it("BR-13 formatMoonRatio 0.0681 -> '6,8%'", () => {
    expect(formatMoonRatio(0.0681)).toBe("6,8%");
  });
  it("§5.4 formatMoonRatio 0.999 -> '99,9%' and 1.0 -> '1,00 lần'", () => {
    expect(formatMoonRatio(0.999)).toBe("99,9%");
    expect(formatMoonRatio(1)).toBe("1,00 lần");
  });
  it("BR-13 formatMoonRatio 1.2449 -> '1,24 lần', 0 -> '0,0%'", () => {
    expect(formatMoonRatio(1.2449)).toBe("1,24 lần");
    expect(formatMoonRatio(0)).toBe("0,0%");
  });
  it("BR-12 comparisons of 0 are 0", () => {
    expect(comparisons(0)).toEqual({ earth_laps: 0, moon_ratio: 0 });
  });
});

describe("date and time (BR-13)", () => {
  it("SR-F-42.1 formatDate 2025-09-02 -> 02/09/2025", () => {
    expect(formatDate("2025-09-02")).toBe("02/09/2025");
    expect(formatDate("2025-12-20T07:00")).toBe("20/12/2025");
  });
  it("BR-13 formatDate leaves unknown input as is", () => {
    expect(formatDate("02/09/2025")).toBe("02/09/2025");
    expect(formatDate("")).toBe("");
  });
  it("BR-13 formatTime 2025-09-02T23:30 -> 23:30, null -> ''", () => {
    expect(formatTime("2025-09-02T23:30")).toBe("23:30");
    expect(formatTime("06:05")).toBe("06:05");
    expect(formatTime(null)).toBe("");
    expect(formatTime("")).toBe("");
    expect(formatTime("garbage")).toBe("");
  });
});

import { describe as d2, it as i2, expect as e2 } from "vitest";
import { formatMoonRatio as fmr } from "@/lib/rules/format";
d2("BR-13 moon ratio rounding edge (review fix)", () => {
  i2("0.99996 rounds to 100% so it switches to lần", () => {
    e2(fmr(0.99996)).toBe("1,00 lần");
    e2(fmr(0.9994)).toBe("99,9%");
  });
});
