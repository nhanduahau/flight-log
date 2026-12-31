import { describe, expect, it } from "vitest";
import { normalizeFlightNumber, toCallsign } from "@/lib/rules/flight-number";

describe("normalizeFlightNumber (BR-02, §4.7.1)", () => {
  it("BR-02 vn 0253 -> VN253", () => {
    expect(normalizeFlightNumber("vn 0253")).toEqual({ code: "VN", kind: "iata", number: "253", suffix: "", normalized: "VN253" });
  });
  it("BR-02 VN-253 and VN253 -> VN253", () => {
    expect(normalizeFlightNumber("VN-253")?.normalized).toBe("VN253");
    expect(normalizeFlightNumber("VN253")?.normalized).toBe("VN253");
  });
  it("§4.7.1 bước 5 vn-0253 -> full parts", () => {
    expect(normalizeFlightNumber("vn-0253")).toEqual({ code: "VN", kind: "iata", number: "253", suffix: "", normalized: "VN253" });
  });
  it("BR-02 strips tabs, many spaces and dashes", () => {
    expect(normalizeFlightNumber("  v n\t-  2 5 3 ")?.normalized).toBe("VN253");
  });
  it("BR-02 VJ122 parses as 2-char IATA VJ / 122", () => {
    expect(normalizeFlightNumber("VJ122")).toMatchObject({ code: "VJ", kind: "iata", number: "122" });
  });
  it("BR-02 UA1234 -> UA / 1234 (4 digits)", () => {
    expect(normalizeFlightNumber("UA1234")).toMatchObject({ code: "UA", kind: "iata", number: "1234", normalized: "UA1234" });
  });
  it("BR-02 VN1234 stays IATA VN / 1234", () => {
    expect(normalizeFlightNumber("VN1234")).toMatchObject({ code: "VN", kind: "iata", number: "1234" });
  });
  it("BR-02 1-digit number VN1", () => {
    expect(normalizeFlightNumber("vn1")).toMatchObject({ code: "VN", number: "1", normalized: "VN1" });
  });
  it("BR-02 leading zeros 0001 -> 1", () => {
    expect(normalizeFlightNumber("VN0001")?.normalized).toBe("VN1");
  });
  it("BR-02 HVN253 is ICAO HVN / 253", () => {
    expect(normalizeFlightNumber("HVN253")).toEqual({ code: "HVN", kind: "icao", number: "253", suffix: "", normalized: "HVN253" });
  });
  it("BR-02 AAL100 is ICAO AAL / 100", () => {
    expect(normalizeFlightNumber("aal 0100")).toMatchObject({ code: "AAL", kind: "icao", number: "100", normalized: "AAL100" });
  });
  it("BR-02 ICAO with 4 digits and suffix", () => {
    expect(normalizeFlightNumber("UAL1234A")).toMatchObject({ code: "UAL", kind: "icao", number: "1234", suffix: "A" });
  });
  it("BR-02 suffix letter kept: vn253a -> VN253A", () => {
    expect(normalizeFlightNumber("vn253a")).toEqual({ code: "VN", kind: "iata", number: "253", suffix: "A", normalized: "VN253A" });
  });
  it("BR-02 alphanumeric 2-char codes with a letter: 5J560, U2123", () => {
    expect(normalizeFlightNumber("5J560")).toMatchObject({ code: "5J", kind: "iata", number: "560" });
    expect(normalizeFlightNumber("U2123")).toMatchObject({ code: "U2", kind: "iata", number: "123" });
  });
  it("SR-F-06.2 12345 is invalid (all-digit airline code)", () => {
    expect(normalizeFlightNumber("12345")).toBeNull();
  });
  it("SR-F-06.2 V is invalid", () => {
    expect(normalizeFlightNumber("V")).toBeNull();
  });
  it("SR-F-06.2 VN12345 is invalid (5 digits)", () => {
    expect(normalizeFlightNumber("VN12345")).toBeNull();
  });
  it("§5.4 VN0 is invalid (number empty after stripping zeros)", () => {
    expect(normalizeFlightNumber("VN0")).toBeNull();
    expect(normalizeFlightNumber("VN0000")).toBeNull();
    expect(normalizeFlightNumber("HVN000")).toBeNull();
  });
  it("BR-02 other invalid shapes", () => {
    for (const s of ["", "   ", "VN", "VN253AB", "VN.253", "VN_253", "ABCD123", "1AB123", "12A", "VN 25 3 #", "ĐN253"]) {
      expect(normalizeFlightNumber(s), s).toBeNull();
    }
  });
  it("BR-02 non-string input -> null", () => {
    expect(normalizeFlightNumber(253 as unknown as string)).toBeNull();
  });
});

describe("toCallsign (BR-03)", () => {
  it("BR-03 HVN + 253 -> HVN253", () => {
    const p = normalizeFlightNumber("VN253")!;
    expect(toCallsign("HVN", p)).toBe("HVN253");
  });
  it("BR-03 keeps suffix and uppercases the ICAO code", () => {
    const p = normalizeFlightNumber("vn 0253a")!;
    expect(toCallsign(" hvn ", p)).toBe("HVN253A");
  });
});
