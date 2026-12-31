// SR-F-47, SR-F-48 and the /api/lookup route contract (status codes only; lookup behaviour is tested by the lookup agent).
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getSqlite } from "@/lib/db/client";
import type { SettingsResponse, StatsResponse } from "@/lib/types";
import { GET as settingsGet, PUT as settingsPut } from "@/app/api/settings/route";
import { GET as lookupGet } from "@/app/api/lookup/route";
import { GET as lookupStatusGet } from "@/app/api/lookup/status/route";
import { GET as statsGet } from "@/app/api/stats/route";
import { type ErrBody, read, req, seedDemo, setupTestDb } from "../helpers";

let ids: Record<string, string>;
const savedKey = process.env.AERODATABOX_API_KEY;
// Never touch the network: providers read fixtures only (Bảng 32).
process.env.LOOKUP_FIXTURES_DIR = "tests/fixtures/lookup";

afterAll(() => closeDb());

beforeEach(async () => {
  await setupTestDb();
  ids = seedDemo();
  delete process.env.AERODATABOX_API_KEY;
});

afterEach(() => {
  if (savedKey === undefined) delete process.env.AERODATABOX_API_KEY;
  else process.env.AERODATABOX_API_KEY = savedKey;
});

describe("SR-F-47 đơn vị", () => {
  it("SR-F-47.1 đổi sang mile không đổi dữ liệu", async () => {
    expect((await read<SettingsResponse>(settingsGet(req("/api/settings")))).body).toEqual({ unit: "km" });
    const r = await read<SettingsResponse>(settingsPut(req("/api/settings", { method: "PUT", json: { unit: "mi" } })));
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ unit: "mi" });
    expect((await read<SettingsResponse>(settingsGet(req("/api/settings")))).body).toEqual({ unit: "mi" });
    const f1 = getSqlite().prepare("SELECT distance_km FROM flights WHERE id = ?").get(ids.F1) as { distance_km: number };
    expect(f1.distance_km).toBe(1160.2);
    const s = await read<StatsResponse>(statsGet(req("/api/stats")));
    expect(s.body.totals.distance_km).toBe(26192.4);
  });

  it("đơn vị sai trả 400 E-VALID", async () => {
    const r = await read<ErrBody>(settingsPut(req("/api/settings", { method: "PUT", json: { unit: "nm" } })));
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("E-VALID");
    expect(r.body.error.fields).toEqual({ unit: "E-VALID" });
  });
});

describe("SR-F-48 trạng thái nguồn", () => {
  it("SR-F-48.1 không key rồi có key", async () => {
    const a = await read<{ adsbdb: string; aerodatabox: string }>(lookupStatusGet(req("/api/lookup/status")));
    expect(a.status).toBe(200);
    expect(a.body).toEqual({ adsbdb: "ready", aerodatabox: "missing" });
    process.env.AERODATABOX_API_KEY = "test-key";
    const res = await lookupStatusGet(req("/api/lookup/status"));
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ adsbdb: "ready", aerodatabox: "configured" });
    expect(text).not.toContain("test-key");
  });
});

describe("SR-F-06 route /api/lookup", () => {
  it("số hiệu sai trả 400 E-FN", async () => {
    for (const fn of ["12345", "V", "VN12345"]) {
      const r = await read<ErrBody>(lookupGet(req(`/api/lookup?flightNumber=${fn}&date=2026-03-14`)));
      expect(r.status, fn).toBe(400);
      expect(r.body.error.code).toBe("E-FN");
      expect(r.body.error.fields?.flight_number).toBe("E-FN");
      expect(r.body.error.message).toBe("Số hiệu không hợp lệ. Ví dụ đúng: VN253, VJ122, UA1234.");
    }
    const long = await read<ErrBody>(lookupGet(req(`/api/lookup?flightNumber=${"V".repeat(30)}&date=2026-03-14`)));
    expect(long.status).toBe(400);
    expect(long.body.error.code).toBe("E-FN");
  });

  it("ngày thiếu hoặc sai trả 400 E-VALID với fields.date", async () => {
    for (const qs of ["flightNumber=VN253", "flightNumber=VN253&date=14/03/2026", "flightNumber=VN253&date=2026-11-17"]) {
      const r = await read<ErrBody>(lookupGet(req(`/api/lookup?${qs}`)));
      expect(r.status, qs).toBe(400);
      expect(r.body.error.code).toBe("E-VALID");
      expect(r.body.error.fields?.date).toBeTruthy();
    }
  });
});
