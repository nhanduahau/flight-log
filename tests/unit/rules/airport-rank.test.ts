import { describe, expect, it } from "vitest";
import { airportRank, rankAirports, type RankCandidate } from "@/lib/rules/airport-rank";
import { SEARCH_LIMIT } from "@/lib/rules/constants";
import { ap, fixtureAirports } from "./airports-fixture";

const all = () => [...fixtureAirports().values()];

describe("airportRank (BR-09, §4.7.6)", () => {
  it("§4.7.6 sgn -> SGN rank 1", () => {
    expect(airportRank("sgn", ap("SGN"))).toBe(1);
    expect(airportRank("  SGN ", ap("SGN"))).toBe(1);
  });
  it("§4.7.6 vvts -> SGN rank 2", () => {
    expect(airportRank("vvts", ap("SGN"))).toBe(2);
  });
  it("BR-09 iata prefix -> rank 3", () => {
    expect(airportRank("sg", ap("SGN"))).toBe(3);
  });
  it("§4.7.6 ho chi -> SGN rank 4 (city starts with)", () => {
    expect(airportRank("ho chi", ap("SGN"))).toBe(4);
  });
  it("BR-09 name or city contains -> rank 5", () => {
    expect(airportRank("tan son", ap("SGN"))).toBe(5);
    expect(airportRank("minh", ap("SGN"))).toBe(5);
  });
  it("BR-09 accents and case folded: 'Hồ Chí' and 'NỘI BÀI'", () => {
    expect(airportRank("Hồ Chí", ap("SGN"))).toBe(4);
    expect(airportRank("NỘI BÀI", ap("HAN"))).toBe(5);
    const dn: RankCandidate = { iata: "DAD", icao: "VVDN", name: "Sân bay Đà Nẵng", city: "Đà Nẵng", size: "large" };
    expect(airportRank("da nang", dn)).toBe(4);
    expect(airportRank("đà n", dn)).toBe(4);
    expect(airportRank("đà", dn)).toBe(3); // "da" is also a prefix of DAD
  });
  it("BR-09 no match -> null; empty query -> null", () => {
    expect(airportRank("zzzz", ap("SGN"))).toBeNull();
    expect(airportRank("", ap("SGN"))).toBeNull();
    expect(airportRank("   ", ap("SGN"))).toBeNull();
  });
  it("BR-09 null icao and null city are handled", () => {
    const x: RankCandidate = { iata: "XXA", icao: null, name: "Some Field", city: null, size: "small" };
    expect(airportRank("field", x)).toBe(5);
    expect(airportRank("xxa", x)).toBe(1);
    expect(airportRank("abcd", x)).toBeNull();
  });
});

describe("rankAirports (BR-09, SR-F-23)", () => {
  it("SR-F-23.1 han -> HAN first, before names containing 'han'", () => {
    const res = rankAirports("han", all());
    expect(res[0].iata).toBe("HAN");
    expect(res.length).toBeGreaterThan(1);
    expect(res.slice(1).every((r) => airportRank("han", r)! > 1)).toBe(true);
  });
  it("SR-F-23.1 vvts -> SGN first", () => {
    expect(rankAirports("vvts", all())[0].iata).toBe("SGN");
  });
  it("SR-F-23.1 ho chi -> includes SGN", () => {
    expect(rankAirports("ho chi", all()).map((r) => r.iata)).toContain("SGN");
  });
  it("SR-F-23.1 'a' -> exactly 8 rows", () => {
    expect(rankAirports("a", all())).toHaveLength(SEARCH_LIMIT);
  });
  it("BR-09 results are sorted by rank then size then name", () => {
    const res = rankAirports("san", all(), 50);
    const key = (r: RankCandidate) => [airportRank("san", r)!, { large: 0, medium: 1, small: 2 }[r.size]] as const;
    for (let i = 1; i < res.length; i++) {
      const [ra, sa] = key(res[i - 1]);
      const [rb, sb] = key(res[i]);
      expect(ra < rb || (ra === rb && sa <= sb)).toBe(true);
    }
  });
  it("BR-09 tie-break: large before medium before small, then name A-Z", () => {
    const rows: RankCandidate[] = [
      { iata: "AAC", icao: null, name: "Zeta Small", city: "Town", size: "small" },
      { iata: "AAB", icao: null, name: "Beta Medium", city: "Town", size: "medium" },
      { iata: "AAA", icao: null, name: "Alpha Medium", city: "Town", size: "medium" },
      { iata: "AAD", icao: null, name: "Omega Large", city: "Town", size: "large" },
      { iata: "QQQ", icao: null, name: "Elsewhere", city: "Nowhere", size: "large" },
    ];
    expect(rankAirports("town", rows).map((r) => r.iata)).toEqual(["AAD", "AAA", "AAB", "AAC"]);
  });
  it("BR-09 name compare ignores accents/case, then raw name, then iata", () => {
    const rows: RankCandidate[] = [
      { iata: "BBB", icao: null, name: "alpha", city: "X", size: "large" },
      { iata: "CCC", icao: null, name: "Älpha", city: "X", size: "large" },
      { iata: "AAA", icao: null, name: "alpha", city: "X", size: "large" },
      { iata: "DDD", icao: null, name: "Bravo", city: "X", size: "large" },
    ];
    expect(rankAirports("x", rows).map((r) => r.iata)).toEqual(["AAA", "BBB", "CCC", "DDD"]);
  });
  it("BR-09 rank beats size: a small exact match is before a large contains match", () => {
    const rows: RankCandidate[] = [
      { iata: "BIG", icao: null, name: "Hanover Big", city: "Hanover", size: "large" },
      { iata: "HAN", icao: null, name: "Tiny", city: "T", size: "small" },
    ];
    expect(rankAirports("han", rows).map((r) => r.iata)).toEqual(["HAN", "BIG"]);
  });
  it("BR-09 custom limit, zero and negative limit, no input mutation", () => {
    const rows = all();
    const before = rows.map((r) => r.iata);
    expect(rankAirports("a", rows, 3)).toHaveLength(3);
    expect(rankAirports("a", rows, 0)).toEqual([]);
    expect(rankAirports("a", rows, -1)).toEqual([]);
    expect(rows.map((r) => r.iata)).toEqual(before);
  });
  it("BR-09 unknown size value sorts last; empty query returns []", () => {
    const rows = [
      { iata: "AAA", icao: null, name: "A", city: "Y", size: "weird" as unknown as "small" },
      { iata: "BBB", icao: null, name: "B", city: "Y", size: "small" as const },
    ];
    expect(rankAirports("y", rows).map((r) => r.iata)).toEqual(["BBB", "AAA"]);
    expect(rankAirports("", rows)).toEqual([]);
  });
});
