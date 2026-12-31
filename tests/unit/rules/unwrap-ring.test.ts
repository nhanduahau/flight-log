import { describe, expect, it } from "vitest";
import { unwrapRing } from "@/lib/rules/geo";

describe("unwrapRing (offline base map, antimeridian)", () => {
  it("keeps a ring that does not cross ±180", () => {
    const r = [[100, 10], [110, 10], [110, 20], [100, 10]];
    expect(unwrapRing(r)).toEqual(r);
  });
  it("makes a ring crossing +180 -> -180 continuous (Chukotka)", () => {
    const r = [[170, 65], [179.9, 66], [-179.9, 66], [-170, 65], [-179.9, 64], [179.9, 64], [170, 65]];
    const out = unwrapRing(r);
    for (let i = 1; i < out.length; i++) expect(Math.abs(out[i][0] - out[i - 1][0])).toBeLessThan(180);
    expect(out[2][0]).toBeCloseTo(180.1);
    expect(out[3][0]).toBeCloseTo(190);
  });
  it("leaves Antarctica (below -60) alone", () => {
    const r = [[-180, -85], [0, -70], [180, -85], [-180, -90]];
    expect(unwrapRing(r)).toEqual(r);
  });
  it("handles an empty ring", () => {
    expect(unwrapRing([])).toEqual([]);
  });
});
