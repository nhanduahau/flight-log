import { describe, expect, it } from "vitest";
import { distanceKm, greatCircleSegments, haversineKm } from "@/lib/rules/geo";
import { EARTH_RADIUS_KM, GC_POINTS } from "@/lib/rules/constants";
import { ap } from "./airports-fixture";

describe("distanceKm (BR-06, §4.7.3)", () => {
  const cases: [string, string, number][] = [
    ["SGN", "HAN", 1160.2],
    ["JFK", "LHR", 5539.8],
    ["SIN", "JFK", 15340.6],
    ["SGN", "SFO", 12598.5],
    ["SGN", "DAD", 604.6],
    ["SGN", "NRT", 4383.8],
    ["AUS", "SFO", 2416.5],
    ["AUS", "DFW", 305.9],
    ["SGN", "ICN", 3562.7],
    ["HAN", "DAD", 628.4],
  ];
  for (const [a, b, km] of cases) {
    it(`BR-06 ${a}-${b} = ${km} km`, () => {
      expect(distanceKm(ap(a), ap(b))).toBe(km);
      expect(distanceKm(ap(b), ap(a))).toBe(km); // symmetric
    });
  }

  it("§5.1 Bảng 31 F1..F8 total 26192.4 km", () => {
    const legs = [["SGN", "HAN"], ["HAN", "SGN"], ["SGN", "DAD"], ["SGN", "NRT"], ["AUS", "SFO"], ["SGN", "SFO"], ["AUS", "DFW"], ["SGN", "ICN"]];
    const total = legs.reduce((s, [a, b]) => s + distanceKm(ap(a), ap(b)), 0);
    expect(Math.round(total * 10) / 10).toBe(26192.4);
  });

  it("BR-06 haversineKm is not rounded", () => {
    const d = haversineKm(ap("SGN"), ap("HAN"));
    expect(d).not.toBe(Math.round(d * 10) / 10);
    expect(d).toBeCloseTo(1160.2, 0);
  });

  it("BR-06 same point is 0", () => {
    expect(distanceKm(ap("SGN"), ap("SGN"))).toBe(0);
  });

  it("BR-12 R = 6371.0088: a quarter of the equator", () => {
    expect(haversineKm({ lat: 0, lon: 0 }, { lat: 0, lon: 90 })).toBeCloseTo((Math.PI / 2) * EARTH_RADIUS_KM, 6);
  });

  it("BR-06 antipodes give half the circumference", () => {
    expect(haversineKm({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })).toBeCloseTo(Math.PI * EARTH_RADIUS_KM, 6);
  });
});

describe("greatCircleSegments (§4.7.4)", () => {
  it("§4.7.4 SGN-HAN gives 1 segment of 64 points", () => {
    const segs = greatCircleSegments(ap("SGN"), ap("HAN"));
    expect(segs).toHaveLength(1);
    expect(segs[0]).toHaveLength(GC_POINTS);
  });

  it("§4.7.4 endpoints are the airports, as [lat, lon]", () => {
    const a = ap("SGN"), b = ap("HAN");
    const pts = greatCircleSegments(a, b)[0];
    expect(pts[0][0]).toBeCloseTo(a.lat, 9);
    expect(pts[0][1]).toBeCloseTo(a.lon, 9);
    expect(pts[pts.length - 1][0]).toBeCloseTo(b.lat, 9);
    expect(pts[pts.length - 1][1]).toBeCloseTo(b.lon, 9);
  });

  it("SR-F-30.1 SGN-SFO crosses 180° and gives 2 segments, no jump inside a segment", () => {
    const segs = greatCircleSegments(ap("SGN"), ap("SFO"));
    expect(segs).toHaveLength(2);
    expect(segs[0].length + segs[1].length).toBe(GC_POINTS);
    for (const seg of segs) {
      for (let i = 1; i < seg.length; i++) expect(Math.abs(seg[i][1] - seg[i - 1][1])).toBeLessThanOrEqual(180);
    }
    // First segment ends near +180, second starts near -180.
    expect(segs[0][segs[0].length - 1][1]).toBeGreaterThan(150);
    expect(segs[1][0][1]).toBeLessThan(-150);
  });

  it("§4.7.4 the path curves north of the straight line (SGN-SFO peaks above both latitudes)", () => {
    const pts = greatCircleSegments(ap("SGN"), ap("SFO")).flat();
    expect(Math.max(...pts.map((p) => p[0]))).toBeGreaterThan(ap("SFO").lat + 10);
  });

  it("§4.7.4 every point lies on the great circle (distance from a + to b = total)", () => {
    const a = ap("JFK"), b = ap("LHR");
    const total = haversineKm(a, b);
    for (const [lat, lon] of greatCircleSegments(a, b).flat()) {
      expect(haversineKm(a, { lat, lon }) + haversineKm({ lat, lon }, b)).toBeCloseTo(total, 6);
    }
  });

  it("§4.7.4 same point -> []", () => {
    expect(greatCircleSegments(ap("SGN"), ap("SGN"))).toEqual([]);
  });

  it("§4.7.4 antipodal points -> [] (path undefined)", () => {
    expect(greatCircleSegments({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })).toEqual([]);
  });

  it("§4.7.4 custom n, and n < 2 is raised to 2", () => {
    expect(greatCircleSegments(ap("SGN"), ap("HAN"), 10)[0]).toHaveLength(10);
    expect(greatCircleSegments(ap("SGN"), ap("HAN"), 1)[0]).toHaveLength(2);
  });
});
