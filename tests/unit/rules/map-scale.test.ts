import { describe, expect, it } from "vitest";
import { dotRadius, lineWeight } from "@/lib/rules/map-scale";
import { MAP_DOT_COLOR, MAP_LINE_COLOR, MAP_LINE_OPACITY } from "@/lib/rules/constants";

describe("BR-10 map scale", () => {
  it("SR-F-29.1 SGN 6, HAN 2, others 1 -> radius 10, 5.2, 4", () => {
    expect(dotRadius(6, 1, 6)).toBe(10);
    expect(dotRadius(2, 1, 6)).toBeCloseTo(5.2, 10);
    expect(dotRadius(1, 1, 6)).toBe(4);
  });
  it("BR-10 all airports equal -> 7 px", () => {
    expect(dotRadius(3, 3, 3)).toBe(7);
  });
  it("SR-F-30.1 routes 2 and 1 -> weight 4 and 1", () => {
    expect(lineWeight(2, 1, 2)).toBe(4);
    expect(lineWeight(1, 1, 2)).toBe(1);
    expect(lineWeight(3, 1, 5)).toBe(2.5);
  });
  it("BR-10 all routes equal -> 2 px", () => {
    expect(lineWeight(1, 1, 1)).toBe(2);
  });
  it("BR-10 colours and opacity", () => {
    expect([MAP_LINE_COLOR, MAP_LINE_OPACITY, MAP_DOT_COLOR]).toEqual(["#F5B841", 0.7, "#4CC9F0"]);
  });
});
