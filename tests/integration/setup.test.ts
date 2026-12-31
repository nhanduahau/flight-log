// SR-F-01..05 with a temp DB and tests/fixtures/files/airports-small.csv.
import fs from "node:fs";
import Papa from "papaparse";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getSqlite } from "@/lib/db/client";
import { runSetup, SetupError } from "@/lib/setup/run";
import { isEligible } from "@/lib/setup/airports";
import { AIRCRAFT_TYPES } from "@/lib/setup/aircraft-types";
import { isSetup } from "@/lib/services/settings-service";
import { GET as health } from "@/app/api/health/route";
import { GET as listGet, POST as listPost } from "@/app/api/flights/route";
import { DELETE as oneDelete, GET as oneGet, PUT as onePut } from "@/app/api/flights/[id]/route";
import { GET as lookupGet } from "@/app/api/lookup/route";
import { GET as lookupStatusGet } from "@/app/api/lookup/status/route";
import { GET as airportsGet } from "@/app/api/airports/search/route";
import { GET as aircraftGet } from "@/app/api/aircraft-types/search/route";
import { GET as statsGet } from "@/app/api/stats/route";
import { GET as settingsGet, PUT as settingsPut } from "@/app/api/settings/route";
import { GET as exportGet } from "@/app/api/export/route";
import { POST as importPost } from "@/app/api/import/route";
import {
  countFlights,
  countRows,
  ctx,
  type ErrBody,
  FIXTURES,
  read,
  req,
  seedDemo,
  setupTestDb,
  SMALL_AIRPORTS,
  uploadReq,
} from "../helpers";

afterAll(() => closeDb());

describe("SR-F-01 setup tạo cơ sở dữ liệu", () => {
  beforeEach(async () => {
    await setupTestDb({ setup: false });
  });

  it("SR-F-01.1 setup tạo đủ bảng", async () => {
    const r = await runSetup({ source: SMALL_AIRPORTS });
    expect(r.airports).toBeGreaterThan(0);
    const tables = (getSqlite().prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map(
      (t) => t.name,
    );
    for (const t of ["flights", "airports", "aircraft_types", "lookup_cache", "settings"]) expect(tables).toContain(t);
    expect(isSetup()).toBe(true);
  });

  it("SR-F-01.2 setup chạy lại không mất chuyến bay", async () => {
    await runSetup({ source: SMALL_AIRPORTS });
    seedDemo();
    await runSetup({ source: SMALL_AIRPORTS });
    expect(countFlights()).toBe(8);
    const s = await read<{ totals: { distance_km: number } }>(statsGet(req("/api/stats")));
    expect(s.body.totals.distance_km).toBe(26192.4);
  });
});

describe("SR-F-02 nạp sân bay", () => {
  beforeEach(async () => {
    await setupTestDb({ setup: false });
  });

  it("SR-F-02.1 lọc BR-08 và múi giờ", async () => {
    await runSetup({ source: SMALL_AIRPORTS });
    const parsed = Papa.parse<Record<string, string>>(fs.readFileSync(SMALL_AIRPORTS, "utf8"), {
      header: true,
      skipEmptyLines: true,
    });
    const eligible = new Set(
      parsed.data
        .filter((r) => isEligible(r as never))
        .filter((r) => Number.isFinite(Number(r.latitude_deg)) && Number.isFinite(Number(r.longitude_deg)))
        .map((r) => r.iata_code),
    );
    expect(countRows("airports")).toBe(eligible.size);
    const tz = (iata: string) => (getSqlite().prepare("SELECT tz FROM airports WHERE iata = ?").get(iata) as { tz: string }).tz;
    expect(tz("SGN")).toBe("Asia/Ho_Chi_Minh");
    expect(tz("SFO")).toBe("America/Los_Angeles");
    expect(tz("NRT")).toBe("Asia/Tokyo");
  });

  it("SR-F-02.2 file sân bay thiếu cột iata_code (I5)", async () => {
    const p = runSetup({ source: `${FIXTURES}/airports-missing-column.csv` });
    await expect(p).rejects.toBeInstanceOf(SetupError);
    await expect(runSetup({ source: `${FIXTURES}/airports-missing-column.csv` })).rejects.toThrow(/iata_code/);
    expect(isSetup()).toBe(false);
  });
});

describe("SR-F-03 loại máy bay", () => {
  it("SR-F-03.1 nạp đủ Phụ lục C", async () => {
    await setupTestDb();
    expect(countRows("aircraft_types")).toBe(AIRCRAFT_TYPES.length);
    const a321 = getSqlite().prepare("SELECT * FROM aircraft_types WHERE icao_type = 'A321'").get() as {
      name: string;
      family: string;
    };
    expect(a321.name).toBe("Airbus A321");
    expect(a321.family).toBe("Airbus A320 family");
  });
});

describe("SR-F-04 setup idempotent", () => {
  beforeEach(async () => {
    await setupTestDb({ setup: false });
  });

  it("SR-F-04.1 chạy setup hai lần không trùng", async () => {
    const a = await runSetup({ source: SMALL_AIRPORTS });
    const n1 = [countRows("airports"), countRows("aircraft_types")];
    const b = await runSetup({ source: SMALL_AIRPORTS });
    const n2 = [countRows("airports"), countRows("aircraft_types")];
    expect(n2).toEqual(n1);
    expect(b.airports).toBe(a.airports);
  });

  it("SR-F-04.2 tải lỗi không đổi bảng sân bay, giữ chuyến bay", async () => {
    await runSetup({ source: SMALL_AIRPORTS });
    seedDemo();
    const before = countRows("airports");
    const url = "http://127.0.0.1:9/x.csv";
    await expect(runSetup({ source: url })).rejects.toThrow(url);
    expect(countRows("airports")).toBe(before);
    expect(countFlights()).toBe(8);
  });
});

describe("SR-F-05 chưa setup", () => {
  it("SR-F-05.1 mọi API trả 503 E-SETUP, health vẫn 200", async () => {
    const file = await setupTestDb({ setup: false });
    const h = await read<{ setup: boolean; setup_version: string | null }>(health(req("/api/health")));
    expect(h.status).toBe(200);
    expect(h.body).toEqual({ setup: false, setup_version: null, airports: 0, aircraft_types: 0 });
    expect(fs.existsSync(file)).toBe(false);

    const id = "00000000-0000-4000-8000-000000000000";
    const calls: Promise<Response>[] = [
      listGet(req("/api/flights")),
      listPost(req("/api/flights", { json: {} })),
      oneGet(req(`/api/flights/${id}`), ctx(id)),
      onePut(req(`/api/flights/${id}`, { method: "PUT", json: {} }), ctx(id)),
      oneDelete(req(`/api/flights/${id}`, { method: "DELETE" }), ctx(id)),
      lookupGet(req("/api/lookup?flightNumber=VN253&date=2026-03-14")),
      lookupStatusGet(req("/api/lookup/status")),
      airportsGet(req("/api/airports/search?q=han")),
      aircraftGet(req("/api/aircraft-types/search?q=a32")),
      statsGet(req("/api/stats")),
      settingsGet(req("/api/settings")),
      settingsPut(req("/api/settings", { method: "PUT", json: { unit: "mi" } })),
      exportGet(req("/api/export?format=json")),
      importPost(uploadReq("/api/import", "a.csv", "date,origin_iata,dest_iata\n")),
    ];
    for (const c of calls) {
      const r = await read<ErrBody>(c);
      expect(r.status).toBe(503);
      expect(r.body.error.code).toBe("E-SETUP");
      expect(r.body.error.message).toBe("Chưa cài đặt dữ liệu. Chạy npm run setup rồi tải lại trang.");
    }
    // isSetup() must not create the DB file.
    expect(fs.existsSync(file)).toBe(false);
  });

  it("SR-F-05.1 file DB có nhưng chưa có bảng thì vẫn là chưa setup", async () => {
    await setupTestDb({ setup: false });
    getSqlite(); // creates an empty file
    expect(isSetup()).toBe(false);
    const r = await read<ErrBody>(listGet(req("/api/flights")));
    expect(r.status).toBe(503);
  });

  it("health sau setup", async () => {
    await setupTestDb();
    const h = await read<{ setup: boolean; setup_version: string; airports: number; aircraft_types: number }>(
      health(req("/api/health")),
    );
    expect(h.status).toBe(200);
    expect(h.body.setup).toBe(true);
    expect(h.body.setup_version).toBe("1");
    expect(h.body.airports).toBe(countRows("airports"));
    expect(h.body.aircraft_types).toBe(AIRCRAFT_TYPES.length);
  });
});
