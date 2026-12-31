import { describe, expect, it } from "vitest";
import { checkLookupDate } from "@/lib/lookup/service";
import { lookupFlight, lookupStatus } from "@/lib/lookup";

const TODAY = "2026-11-16";

describe("checkLookupDate (BR-01 date part)", () => {
  it.each([
    ["2026-03-14", null],
    ["1950-01-01", null],
    [TODAY, null],
    ["", "E-REQUIRED"],
    ["   ", "E-REQUIRED"],
    [null, "E-REQUIRED"],
    ["14/03/2026", "E-DATE"],
    ["2026-02-30", "E-DATE"],
    ["2026-13-01", "E-DATE"],
    ["1949-12-31", "E-DATE"],
    ["2026-11-17", "E-FUTURE"],
  ])("%j -> %j", (d, expected) => {
    expect(checkLookupDate(d, TODAY)).toBe(expected);
  });
});

describe("lookupFlight input errors (no DB, no source call)", () => {
  it("bad number -> E-FN", async () => {
    expect(await lookupFlight("12345", "2026-03-14", { today: TODAY })).toEqual({ ok: false, code: "E-FN", fields: { flight_number: "E-FN" } });
  });
  it("bad number and bad date -> E-FN with both fields", async () => {
    expect(await lookupFlight("V", "2027-01-01", { today: TODAY })).toEqual({
      ok: false,
      code: "E-FN",
      fields: { flight_number: "E-FN", date: "E-FUTURE" },
    });
  });
  it("missing number -> E-VALID / E-REQUIRED", async () => {
    expect(await lookupFlight("  ", "2026-03-14", { today: TODAY })).toEqual({
      ok: false,
      code: "E-VALID",
      fields: { flight_number: "E-REQUIRED" },
    });
  });
  it("bad date -> E-VALID with fields.date", async () => {
    expect(await lookupFlight("VN253", "2026-02-30", { today: TODAY })).toEqual({ ok: false, code: "E-VALID", fields: { date: "E-DATE" } });
    expect(await lookupFlight("VN253", "", { today: TODAY })).toEqual({ ok: false, code: "E-VALID", fields: { date: "E-REQUIRED" } });
  });
});

describe("lookupStatus", () => {
  it("never returns the key", () => {
    process.env.AERODATABOX_API_KEY = "test-key";
    expect(lookupStatus()).toEqual({ adsbdb: "ready", aerodatabox: "configured" });
    process.env.AERODATABOX_API_KEY = "";
    expect(lookupStatus()).toEqual({ adsbdb: "ready", aerodatabox: "missing" });
  });
});
