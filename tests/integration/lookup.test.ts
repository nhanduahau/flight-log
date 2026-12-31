// §5.3.1 SR-F-06..SR-F-14 and SR-NF-14.1 against a real temp SQLite and the X1..X6 fixtures (no network).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getSqlite } from "@/lib/db/client";
import { lookupFlight, lookupStatus } from "@/lib/lookup";
import { writeFound } from "@/lib/lookup/cache";
import type { LookupResponse } from "@/lib/types";
import { runSetup } from "@/lib/setup/run";
import { captureConsole } from "../unit/lookup/helpers";

const FIXTURES = "tests/fixtures/lookup";
const KEY = "test-key";
let tmp: string;
let cap: ReturnType<typeof captureConsole>;

const fixtureBody = (source: string, key: string) =>
  JSON.parse(fs.readFileSync(path.join(FIXTURES, source, `${key}.json`), "utf8")).body;

function withKey(on: boolean) {
  process.env.AERODATABOX_API_KEY = on ? KEY : "";
}

async function found(fn: string, date: string): Promise<LookupResponse> {
  const r = await lookupFlight(fn, date);
  if (!r.ok) throw new Error(`unexpected ${r.code}`);
  return r.response;
}

type Row = { key: string; status: string; payload: string | null; fetched_at: string; expires_at: string | null };
const rows = (): Row[] => getSqlite().prepare("SELECT * FROM lookup_cache ORDER BY key").all() as Row[];
const calls = () => cap.sourceCalls().map((c) => JSON.parse(c.text.slice(c.text.indexOf("{"))) as { source: string; path: string; status: number | string; ms: number });
const paths = () => calls().map((c) => `${c.source} ${c.path}`);

beforeAll(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fl-lookup-"));
  process.env.DB_PATH = path.join(tmp, "lookup.db");
  closeDb();
  await runSetup({ source: "tests/fixtures/files/airports-small.csv" });
  process.env.FLIGHTLOG_TODAY = "2026-11-16";
});

afterAll(() => {
  closeDb();
  fs.rmSync(tmp, { recursive: true, force: true });
});

beforeEach(() => {
  getSqlite().exec("DELETE FROM lookup_cache");
  process.env.LOOKUP_FIXTURES_DIR = FIXTURES;
  delete process.env.FLIGHTLOG_LOG;
  withKey(true);
  cap = captureConsole();
});

afterEach(() => cap.restore());

describe("SR-F-06 chuẩn hoá số hiệu", () => {
  it("SR-F-06.1 số hiệu được chuẩn hoá", async () => {
    const a = await found("vn 0253", "2026-03-14");
    expect(a.status).toBe("found");
    expect(a.results[0].flight_number).toBe("VN253");
    getSqlite().exec("DELETE FROM lookup_cache");
    const b = await found("VN-253", "2026-03-14");
    expect(b).toEqual(a);
    expect(paths()).toEqual(["aerodatabox /flights/number/VN253/2026-03-14", "aerodatabox /flights/number/VN253/2026-03-14"]);
  });

  it("SR-F-06.2 số hiệu sai không gọi nguồn", async () => {
    for (const fn of ["12345", "V", "VN12345"]) {
      expect(await lookupFlight(fn, "2026-03-14")).toEqual({ ok: false, code: "E-FN", fields: { flight_number: "E-FN" } });
    }
    expect(cap.sourceCalls()).toHaveLength(0);
    expect(rows()).toHaveLength(0);
  });

  it("ngày sai cũng không gọi nguồn", async () => {
    expect(await lookupFlight("VN253", "2026-11-17")).toEqual({ ok: false, code: "E-VALID", fields: { date: "E-FUTURE" } });
    expect(cap.sourceCalls()).toHaveLength(0);
  });
});

describe("SR-F-07 thứ tự nguồn", () => {
  it("SR-F-07.1 BR-04 có key thì dùng AeroDataBox", async () => {
    const r = await found("VN253", "2026-03-14");
    expect(r).toEqual({
      status: "found",
      provider: "aerodatabox",
      from_cache: false,
      results: [
        {
          flight_number: "VN253",
          airline_name: "Vietnam Airlines",
          airline_iata: "VN",
          airline_icao: "HVN",
          origin: { iata: "SGN", name: "Tan Son Nhat International Airport", city: "Ho Chi Minh City", lat: 10.8188, lon: 106.652 },
          dest: { iata: "HAN", name: "Noi Bai International Airport", city: "Hanoi (Soc Son)", lat: 21.221201, lon: 105.806999 },
          dep_time: "06:00",
          arr_time: "08:05",
          arr_day_offset: 0,
          aircraft_icao_type: "A321",
          aircraft_name: "Airbus A321",
          registration: "VN-A899",
          filled_fields: ["flight_number", "airline_name", "origin_iata", "dest_iata", "dep_time", "arr_time", "aircraft_icao_type", "registration"],
        },
      ],
    });
    expect(paths()).toEqual(["aerodatabox /flights/number/VN253/2026-03-14"]); // adsbdb not called
    const [row] = rows();
    expect(row.key).toBe("aerodatabox:VN253:2026-03-14");
    expect(row.status).toBe("found");
    expect(row.expires_at).toBeNull();
    expect(JSON.parse(row.payload!)).toEqual(fixtureBody("aerodatabox", "VN253_2026-03-14"));
  });

  it("SR-F-07.2 không key thì dùng adsbdb", async () => {
    withKey(false);
    const r = await found("VN253", "2026-03-14");
    expect(r.status).toBe("found");
    expect(r.provider).toBe("adsbdb");
    expect(r.results).toHaveLength(1);
    const leg = r.results[0];
    expect(leg.origin?.iata).toBe("SGN");
    expect(leg.dest?.iata).toBe("HAN");
    expect(leg.dep_time).toBeNull();
    expect(leg.arr_time).toBeNull();
    expect(leg.arr_day_offset).toBeNull();
    expect(paths()).toEqual(["adsbdb /v0/airline/VN", "adsbdb /v0/callsign/HVN253"]);
    expect(rows().map((x) => x.key)).toEqual(["adsbdb:VN253:2026-03-14"]);
    const payload = JSON.parse(rows()[0].payload!);
    expect(payload.callsign).toBe("HVN253");
    expect(payload.flightroute.origin.iata_code).toBe("SGN");
  });

  it("có key nhưng AeroDataBox không thấy thì sang adsbdb", async () => {
    const r = await found("ZZ999", "2026-01-05");
    expect(r.status).toBe("not_found");
    expect(paths()).toEqual(["aerodatabox /flights/number/ZZ999/2026-01-05", "adsbdb /v0/airline/ZZ"]);
  });
});

describe("SR-F-08 cache", () => {
  it("a new key permits a dated search after either an undated hit or an undated miss", async () => {
    withKey(false);
    expect((await found("VN253", "2026-03-14")).provider).toBe("adsbdb");
    expect((await found("VN600", "2026-01-05")).status).toBe("not_found");
    withKey(true);
    cap.clear();
    expect((await found("VN253", "2026-03-14")).provider).toBe("aerodatabox");
    expect((await found("VN600", "2026-01-05")).provider).toBe("aerodatabox");
    expect(paths()).toEqual(["aerodatabox /flights/number/VN253/2026-03-14", "aerodatabox /flights/number/VN600/2026-01-05"]);
  });

  it("expires callsign-only results and drops old permanent route cache entries", async () => {
    withKey(false);
    await found("VN253", "2026-03-14");
    const [row] = rows();
    expect(row.expires_at).not.toBeNull();
    expect(Date.parse(row.expires_at!) - Date.parse(row.fetched_at)).toBe(86_400_000);
    getSqlite().exec("UPDATE lookup_cache SET expires_at = NULL");
    expect((await found("VN253", "2026-03-14")).from_cache).toBe(false);
  });

  it("retrieves missing aircraft by exact registration once and keeps the result in the dated cache", async () => {
    const first = await found("VN602", "2026-01-05");
    expect(first.results[0]).toMatchObject({
      registration: "VN-A321", aircraft_icao_type: "A321", aircraft_name: "Airbus A321",
    });
    expect((await found("VN602", "2026-01-05"))).toEqual({ ...first, from_cache: true });
    expect(paths()).toEqual(["aerodatabox /flights/number/VN602/2026-01-05", "adsbdb /v0/aircraft/VN-A321"]);
  });

  it("SR-F-08.1 BR-05 lần tra thứ hai dùng cache", async () => {
    const first = await found("VN253", "2026-03-14");
    expect(first.from_cache).toBe(false);
    cap.clear();
    const second = await found("VN253", "2026-03-14");
    expect(second).toEqual({ ...first, from_cache: true });
    expect(cap.sourceCalls()).toHaveLength(0);

    const empty = fs.mkdtempSync(path.join(os.tmpdir(), "fl-nofix-"));
    try {
      process.env.LOOKUP_FIXTURES_DIR = empty;
      const third = await found("VN253", "2026-03-14");
      expect(third).toEqual({ ...first, from_cache: true });
      expect(cap.sourceCalls()).toHaveLength(0);
    } finally {
      fs.rmSync(empty, { recursive: true, force: true });
    }
  });

  it("cache found ưu tiên AeroDataBox hơn adsbdb", async () => {
    withKey(false);
    expect((await found("VN253", "2026-03-14")).provider).toBe("adsbdb");
    const again = await found("VN253", "2026-03-14");
    expect(again.provider).toBe("adsbdb");
    expect(again.from_cache).toBe(true);
    writeFound("aerodatabox", "VN253", "2026-03-14", fixtureBody("aerodatabox", "VN253_2026-03-14"), new Date());
    cap.clear();
    const r = await found("VN253", "2026-03-14");
    expect(r.provider).toBe("aerodatabox");
    expect(r.from_cache).toBe(true);
    expect(r.results[0].dep_time).toBe("06:00");
    expect(cap.sourceCalls()).toHaveLength(0);
  });

  it("SR-F-08.2 BR-05 kết quả không thấy hết hạn sau 24 giờ", async () => {
    const t0 = new Date("2026-11-16T03:00:00.000Z");
    const r1 = await lookupFlight("ZZ999", "2026-01-05", { now: () => t0 });
    expect(r1.ok && r1.response).toEqual({ status: "not_found", provider: null, from_cache: false, results: [] });
    expect(cap.sourceCalls()).toHaveLength(2);
    expect(rows()).toEqual([
      {
        key: "all:ZZ999:2026-01-05",
        status: "not_found",
        payload: null,
        fetched_at: "2026-11-16T03:00:00.000Z",
        expires_at: "2026-11-17T03:00:00.000Z",
      },
    ]);

    cap.clear();
    const r2 = await lookupFlight("ZZ999", "2026-01-05", { now: () => new Date("2026-11-17T02:59:59.000Z") });
    expect(r2.ok && r2.response).toEqual({ status: "not_found", provider: null, from_cache: true, results: [] });
    expect(cap.sourceCalls()).toHaveLength(0);

    getSqlite().prepare("UPDATE lookup_cache SET expires_at = ? WHERE key = ?").run("2026-01-01T00:00:00.000Z", "all:ZZ999:2026-01-05");
    const r3 = await found("ZZ999", "2026-01-05");
    expect(r3).toEqual({ status: "not_found", provider: null, from_cache: false, results: [] });
    expect(paths()).toEqual(["aerodatabox /flights/number/ZZ999/2026-01-05", "adsbdb /v0/airline/ZZ"]);
    const [row] = rows();
    expect(row.key).toBe("all:ZZ999:2026-01-05");
    expect(row.expires_at! > new Date().toISOString()).toBe(true);
  });

  it("dòng hết hạn bị xoá ở lần tra kế tiếp (now + 25 giờ)", async () => {
    const t0 = new Date("2026-11-16T03:00:00.000Z");
    await lookupFlight("ZZ999", "2026-01-05", { now: () => t0 });
    cap.clear();
    const later = new Date(t0.getTime() + 25 * 3_600_000);
    const r = await lookupFlight("ZZ999", "2026-01-05", { now: () => later });
    expect(r.ok && r.response.from_cache).toBe(false);
    expect(cap.sourceCalls()).toHaveLength(2);
    expect(rows()[0].expires_at).toBe(new Date(later.getTime() + 24 * 3_600_000).toISOString());
  });

  it("payload cache hỏng thì tra lại nguồn", async () => {
    getSqlite()
      .prepare("INSERT INTO lookup_cache (key, status, payload, fetched_at, expires_at) VALUES (?, 'found', ?, ?, NULL)")
      .run("aerodatabox:VN253:2026-03-14", "{broken", new Date().toISOString());
    const r = await found("VN253", "2026-03-14");
    expect(r.status).toBe("found");
    expect(r.from_cache).toBe(false);
    expect(cap.sourceCalls()).toHaveLength(1);
  });
});

describe("SR-F-09 / SR-F-10 lỗi nguồn", () => {
  it("SR-F-09.1 nguồn treo không treo app", async () => {
    const t0 = Date.now();
    const r = await found("VN777", "2026-01-05");
    expect(Date.now() - t0).toBeLessThan(20_000);
    expect(Date.now() - t0).toBeLessThan(2_000); // fixture timeouts resolve at once
    expect(r).toEqual({ status: "unavailable", provider: null, from_cache: false, results: [] });
    const warns = cap.lines.filter((l) => l.level === "warn");
    expect(warns).toHaveLength(2);
    expect(warns[0].text).toContain("aerodatabox");
    expect(warns[0].text).toContain("timeout");
    expect(warns[1].text).toContain("adsbdb");
    expect(warns[1].text).toContain("timeout");
    expect(paths()).toEqual([
      "aerodatabox /flights/number/VN777/2026-01-05",
      "adsbdb /v0/airline/VN",
      "adsbdb /v0/callsign/HVN777",
    ]);
  });

  it("SR-F-10.1 không tìm thấy vẫn trả kết quả rỗng", async () => {
    const r = await found("ZZ999", "2026-01-05");
    expect(r).toEqual({ status: "not_found", provider: null, from_cache: false, results: [] });
    withKey(false);
    getSqlite().exec("DELETE FROM lookup_cache");
    expect(await found("ZZ999", "2026-01-05")).toEqual({ status: "not_found", provider: null, from_cache: false, results: [] });
  });

  it("SR-F-10.2 mất mạng báo khác và không ghi cache", async () => {
    const r = await found("VN777", "2026-01-05");
    expect(r.status).toBe("unavailable");
    const n = getSqlite().prepare("SELECT COUNT(*) AS n FROM lookup_cache WHERE key LIKE '%VN777%'").get() as { n: number };
    expect(n.n).toBe(0);
  });

  it("401 là key sai: unavailable, log warn, không cache", async () => {
    const r = await found("VN401", "2026-01-05");
    expect(r.status).toBe("unavailable");
    expect(cap.lines.some((l) => l.level === "warn" && l.text.includes("key sai"))).toBe(true);
    expect(rows()).toHaveLength(0);
  });

  it("adsbdb 429 không key: unavailable", async () => {
    withKey(false);
    expect((await found("QZ1", "2026-01-05")).status).toBe("unavailable");
    expect(rows()).toHaveLength(0);
  });

  it("AeroDataBox lỗi nhưng adsbdb thấy: found qua adsbdb", async () => {
    const r = await found("VN321", "2026-01-05"); // no aerodatabox fixture -> 404, adsbdb has a route
    expect(r.provider).toBe("adsbdb");
    expect(r.results[0]).toMatchObject({ aircraft_icao_type: "A321", aircraft_name: "Airbus A321", registration: "VN-A321" });
  });
});

describe("SR-F-11..SR-F-13 kết quả", () => {
  it("SR-F-11.1 nhiều chặng thì cho chọn", async () => {
    const r = await found("QH201", "2026-03-10");
    expect(r.status).toBe("found");
    expect(r.results.map((l) => [l.origin?.iata, l.dest?.iata, l.dep_time, l.arr_time])).toEqual([
      ["HAN", "DAD", "07:00", "08:20"],
      ["DAD", "SGN", "09:30", "10:50"],
    ]);
  });

  it("tối đa 5 chặng", async () => {
    const r = await found("VN606", "2026-01-05");
    expect(r.results.map((l) => l.dep_time)).toEqual(["06:00", "08:00", "10:00", "12:00", "14:00"]);
  });

  it("SR-F-12.1 sân bay ngoài danh sách để trống", async () => {
    const r = await found("VN999", "2026-02-01");
    expect(r.status).toBe("found");
    const leg = r.results[0];
    expect(leg.origin).toBeNull();
    expect(leg.dest?.iata).toBe("HAN");
    expect(leg.aircraft_icao_type).toBe("A321");
    expect(leg.filled_fields).not.toContain("origin_iata");
  });

  it("sân bay chỉ có ICAO được đối chiếu qua airports.icao", async () => {
    const leg = (await found("VN600", "2026-01-05")).results[0];
    expect(leg.origin?.iata).toBe("SGN");
    expect(leg.dest?.iata).toBe("HAN");
    expect(leg.arr_time).toBe("08:05");
    expect(leg.filled_fields).toEqual(["flight_number", "airline_name", "origin_iata", "dest_iata", "dep_time", "arr_time"]);
  });

  it("SR-F-13.1 filled_fields", async () => {
    const x1 = (await found("VN253", "2026-03-14")).results[0];
    expect(x1.filled_fields).toEqual(["flight_number", "airline_name", "origin_iata", "dest_iata", "dep_time", "arr_time", "aircraft_icao_type", "registration"]);
    expect(x1.filled_fields).not.toContain("seat");
    withKey(false);
    getSqlite().exec("DELETE FROM lookup_cache");
    const x3 = (await found("VN253", "2026-03-14")).results[0];
    expect(x3.filled_fields).toEqual(["flight_number", "airline_name", "origin_iata", "dest_iata"]);
    withKey(true);
    const x6 = (await found("VN999", "2026-02-01")).results[0];
    expect(x6.filled_fields).toEqual(["flight_number", "airline_name", "dest_iata", "dep_time", "arr_time", "aircraft_icao_type", "registration"]);
  });
});

describe("SR-F-14 / SR-NF-14 key và log", () => {
  it("SR-F-14.1 key không lộ ra response hay log", async () => {
    const status = lookupStatus();
    expect(status).toEqual({ adsbdb: "ready", aerodatabox: "configured" });
    const responses = [status, await lookupFlight("VN253", "2026-03-14"), await lookupFlight("VN777", "2026-01-05")];
    expect(JSON.stringify(responses)).not.toContain(KEY);
    expect(cap.lines.map((l) => l.text).join("\n")).not.toContain(KEY);
    expect(JSON.stringify(rows())).not.toContain(KEY);
    withKey(false);
    expect(lookupStatus()).toEqual({ adsbdb: "ready", aerodatabox: "missing" });
  });

  it("SR-NF-14.1 mỗi lần gọi nguồn có 1 dòng log, không payload", async () => {
    await lookupFlight("VN253", "2026-03-14");
    await lookupFlight("VN777", "2026-01-05");
    const c = calls();
    expect(c.map((x) => [x.source, x.status])).toEqual([
      ["aerodatabox", 200],
      ["aerodatabox", "timeout"],
      ["adsbdb", 200],
      ["adsbdb", "timeout"],
    ]);
    for (const x of c) expect(typeof x.ms).toBe("number");
    const all = cap.lines.map((l) => l.text).join("\n");
    expect(all).not.toContain(KEY);
    for (const bit of ["VN-A899", "Vietnam Airlines", "Airbus A321", "VIET NAM AIRLINES"]) expect(all).not.toContain(bit);
  });
});
