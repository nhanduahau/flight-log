// SR-F-15..22, SR-F-24.2, SR-NF-08.1 through the /api/flights route handlers.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/lib/db/client";
import { DEMO_FLIGHTS } from "@/lib/setup/demo-flights";
import type { FlightInput, FlightView, StatsResponse } from "@/lib/types";
import { GET as listGet, POST as listPost } from "@/app/api/flights/route";
import { DELETE as oneDelete, GET as oneGet, PUT as onePut } from "@/app/api/flights/[id]/route";
import { GET as statsGet } from "@/app/api/stats/route";
import { countFlights, ctx, type ErrBody, read, req, seedDemo, setupTestDb, TOMORROW } from "../helpers";

let ids: Record<string, string>;

function demo(ref: string): FlightInput {
  const { ref: _r, ...input } = DEMO_FLIGHTS.find((f) => f.ref === ref)!;
  void _r;
  return input;
}

const post = (body: unknown, qs = "") => read<FlightView & ErrBody>(listPost(req(`/api/flights${qs}`, { json: body })));
const put = (id: string, body: unknown) =>
  read<FlightView & ErrBody>(onePut(req(`/api/flights/${id}`, { method: "PUT", json: body }), ctx(id)));
const getOne = (id: string) => read<FlightView & ErrBody>(oneGet(req(`/api/flights/${id}`), ctx(id)));
const totalKm = async () => (await read<StatsResponse>(statsGet(req("/api/stats")))).body.totals.distance_km;

afterAll(() => closeDb());

beforeEach(async () => {
  await setupTestDb();
  ids = seedDemo();
});

describe("SR-F-15 kiểm tra từng ô", () => {
  it("SR-F-15.1 form trống và sân bay trùng, ghế sai", async () => {
    const a = await post({});
    expect(a.status).toBe(400);
    expect(a.body.error.code).toBe("E-VALID");
    expect(a.body.error.message).toBe("Kiểm tra lại các ô được đánh dấu.");
    expect(a.body.error.fields).toMatchObject({ date: "E-REQUIRED", origin_iata: "E-REQUIRED", dest_iata: "E-REQUIRED" });

    const b = await post({ date: "2026-01-01", origin_iata: "SGN", dest_iata: "SGN", seat: "A23" });
    expect(b.status).toBe(400);
    expect(b.body.error.fields).toMatchObject({ dest_iata: "E-SAME-AIRPORT", seat: "E-SEAT" });
    expect(countFlights()).toBe(8);
  });

  it("SR-F-15.2 không lưu ngày tương lai", async () => {
    const r = await post({ date: TOMORROW, origin_iata: "SGN", dest_iata: "HAN" });
    expect(r.status).toBe(400);
    expect(r.body.error.fields?.date).toBe("E-FUTURE");
    expect(countFlights()).toBe(8);
  });

  it("sân bay không có trong danh sách", async () => {
    const r = await post({ date: "2023-01-01", origin_iata: "SGN", dest_iata: "XYZ" });
    expect(r.status).toBe(400);
    expect(r.body.error.fields?.dest_iata).toBe("E-AIRPORT");
  });

  it("JSON sai trả 400 E-VALID", async () => {
    const r = await read<ErrBody>(listPost(req("/api/flights", { body: "{not json", headers: { "content-type": "application/json" } })));
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("E-VALID");
  });
});

describe("SR-F-16 server tự tính quãng đường", () => {
  it("SR-F-16.1 bỏ qua distance_km của client", async () => {
    const r = await post({ date: "2023-01-01", origin_iata: "SGN", dest_iata: "HAN", distance_km: 1 });
    expect(r.status).toBe(201);
    expect(r.body.distance_km).toBe(1160.2);
    expect(r.body.origin_city).toBe("Ho Chi Minh City");
    expect(r.body.dest_tz).toBeTruthy();
  });
});

describe("SR-F-17 thời gian bay", () => {
  it("SR-F-17.1 F4 từ giờ hai múi", async () => {
    const r = await getOne(ids.F4);
    expect(r.status).toBe(200);
    expect(r.body.duration_min).toBe(330);
    expect(r.body.duration_source).toBe("times");
    expect(r.body.dep_local).toBe("2025-07-01T00:05");
    expect(r.body.arr_local).toBe("2025-07-01T07:35");
  });

  it("SR-F-17.2 bay qua đường đổi ngày", async () => {
    const r = await post({ ...demo("F6"), lookup_source: "manual" }, "?allowDuplicate=true");
    expect(r.status).toBe(201);
    expect(r.body.duration_min).toBe(835);
    expect(r.body.duration_source).toBe("times");
  });

  it("SR-F-17.3 F7 không có giờ thì ước lượng", async () => {
    const r = await getOne(ids.F7);
    expect(r.body.duration_min).toBe(53);
    expect(r.body.duration_source).toBe("estimated");
    expect(r.body.distance_km).toBe(305.9);
  });

  it("SR-F-17.4 người dùng nhập thời gian", async () => {
    const a = await put(ids.F7, { ...demo("F7"), duration_min: 65, duration_manual: true });
    expect(a.status).toBe(200);
    expect(a.body.duration_min).toBe(65);
    expect(a.body.duration_source).toBe("manual");
    const b = await put(ids.F7, { ...demo("F7"), duration_min: 25 * 60, duration_manual: true });
    expect(b.status).toBe(400);
    expect(b.body.error.fields?.duration_min).toBe("E-DURATION");
    expect((await getOne(ids.F7)).body.duration_min).toBe(65);
  });

  it("SR-F-17.4 giờ hạ cánh làm thời gian quá 24 giờ báo E-DURATION ở arr_time", async () => {
    const r = await post({ date: "2023-01-01", origin_iata: "SGN", dest_iata: "HAN", dep_time: "06:00", arr_time: "08:00", arr_day_offset: 2 });
    expect(r.status).toBe(400);
    expect(r.body.error.fields?.arr_time).toBe("E-DURATION");
  });
});

describe("SR-F-18 trùng số hiệu và ngày", () => {
  it("SR-F-18.1 E-DUP rồi allowDuplicate", async () => {
    const body = { flight_number: "VN253", date: "2026-03-14", origin_iata: "SGN", dest_iata: "HAN" };
    const a = await post(body);
    expect(a.status).toBe(409);
    expect(a.body.error.code).toBe("E-DUP");
    expect(a.body.error.message).toBe("Đã có chuyến VN253 ngày 14/03/2026. Vẫn lưu?");
    expect(countFlights()).toBe(8);
    const b = await post(body, "?allowDuplicate=true");
    expect(b.status).toBe(201);
    expect(countFlights()).toBe(9);
  });

  it("không có số hiệu thì không kiểm trùng", async () => {
    const r = await post({ date: "2024-08-15", origin_iata: "AUS", dest_iata: "DFW" });
    expect(r.status).toBe(201);
  });
});

describe("SR-F-19 ghi nguồn điền", () => {
  it("SR-F-19.1 lookup_source aerodatabox, adsbdb, manual", async () => {
    const base = { date: "2026-03-15", origin_iata: "SGN", dest_iata: "HAN" };
    const a = await post({ ...base, flight_number: "VN253", lookup_source: "aerodatabox" });
    const b = await post({ ...base, flight_number: "VN254", lookup_source: "adsbdb" });
    const c = await post({ ...base });
    expect([a.status, b.status, c.status]).toEqual([201, 201, 201]);
    expect(a.body.lookup_source).toBe("aerodatabox");
    expect(b.body.lookup_source).toBe("adsbdb");
    expect(c.body.lookup_source).toBe("manual");
    expect(a.body.flight_number).toBe("VN253");
    expect(a.body.airline_iata).toBe("VN");
  });
});

describe("SR-F-20 thời điểm tạo và sửa", () => {
  it("SR-F-20.1 created_at giữ nguyên, updated_at mới hơn", async () => {
    const before = (await getOne(ids.F3)).body;
    expect(before.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    await new Promise((r) => setTimeout(r, 5));
    const after = await put(ids.F3, { ...demo("F3"), note: "Ghế cửa sổ" });
    expect(after.status).toBe(200);
    expect(after.body.note).toBe("Ghế cửa sổ");
    expect(after.body.created_at).toBe(before.created_at);
    expect(after.body.updated_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(after.body.updated_at > before.updated_at).toBe(true);
    expect(after.body.lookup_source).toBe("aerodatabox");
  });
});

describe("SR-F-21 sửa thì tính lại", () => {
  it("SR-F-21.1 F2 đổi đến DAD", async () => {
    const r = await put(ids.F2, { ...demo("F2"), dest_iata: "DAD", distance_km: 1 });
    expect(r.status).toBe(200);
    expect(r.body.distance_km).toBe(628.4);
    expect(r.body.duration_min).toBe(130);
    expect(r.body.dest_iata).toBe("DAD");
    expect(Math.round(await totalKm())).toBe(25661);
  });

  it("PUT id không có trả 404", async () => {
    const id = "00000000-0000-4000-8000-000000000000";
    const r = await put(id, demo("F2"));
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe("E-NOTFOUND");
  });

  it("PUT sai dữ liệu trả 400 và không đổi dòng", async () => {
    const r = await put(ids.F2, { ...demo("F2"), dest_iata: "HAN" });
    expect(r.status).toBe(400);
    expect(r.body.error.fields?.dest_iata).toBe("E-SAME-AIRPORT");
    expect((await getOne(ids.F2)).body.dest_iata).toBe("SGN");
  });
});

describe("SR-F-22 xoá", () => {
  it("SR-F-22.1 xoá F3", async () => {
    const r = await oneDelete(req(`/api/flights/${ids.F3}`, { method: "DELETE" }), ctx(ids.F3));
    expect(r.status).toBe(204);
    expect(await r.text()).toBe("");
    expect(countFlights()).toBe(7);
    expect(Math.round(await totalKm())).toBe(25588);
    expect((await getOne(ids.F3)).status).toBe(404);
  });

  it("SR-F-22.2 không xoá thì vẫn 8 chuyến", async () => {
    const r = await read<{ total: number }>(listGet(req("/api/flights")));
    expect(r.body.total).toBe(8);
  });

  it("SR-F-22.3 xoá id không có", async () => {
    const id = "00000000-0000-4000-8000-000000000000";
    const r = await read<ErrBody>(oneDelete(req(`/api/flights/${id}`, { method: "DELETE" }), ctx(id)));
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe("E-NOTFOUND");
    expect(r.body.error.message).toBe("Không tìm thấy chuyến bay này. Có thể nó đã bị xoá.");
    expect(countFlights()).toBe(8);
  });
});

describe("SR-F-24 mã máy bay ngoài danh sách", () => {
  it("SR-F-24.2 XY12 lưu được, XY12345 báo E-AIRCRAFT, Thống kê có XY12", async () => {
    const a = await post({ date: "2023-01-01", origin_iata: "SGN", dest_iata: "HAN", aircraft_icao_type: "XY12" });
    expect(a.status).toBe(201);
    expect(a.body.aircraft_icao_type).toBe("XY12");
    expect(a.body.aircraft_name).toBeNull();
    const b = await post({ date: "2023-01-01", origin_iata: "SGN", dest_iata: "HAN", aircraft_icao_type: "XY12345" });
    expect(b.status).toBe(400);
    expect(b.body.error.fields?.aircraft_icao_type).toBe("E-AIRCRAFT");
    const s = await read<StatsResponse>(statsGet(req("/api/stats")));
    const row = s.body.by_aircraft.find((x) => x.icao_type === "XY12");
    expect(row).toMatchObject({ icao_type: "XY12", name: null, family: null, count: 1 });
  });

  it("tên máy bay lấy từ aircraft_types", async () => {
    expect((await getOne(ids.F1)).body.aircraft_name).toBe("Airbus A321");
  });
});

describe("SR-NF-08 đầu vào độc hại", () => {
  it("SR-NF-08.1 SQL injection trong q", async () => {
    const r = await read<{ items: unknown[]; total: number }>(listGet(req(`/api/flights?q=${encodeURIComponent("' OR 1=1 --")}`)));
    expect(r.status).toBe(200);
    expect(r.body.items).toHaveLength(0);
    expect(r.body.total).toBe(0);
    expect(countFlights()).toBe(8);
  });

  it("SR-NF-08.1 body 7 MB trả 413", async () => {
    const big = JSON.stringify({ date: "2023-01-01", origin_iata: "SGN", dest_iata: "HAN", note: "x".repeat(7 * 1024 * 1024) });
    const a = await read<ErrBody>(listPost(req("/api/flights", { body: big, headers: { "content-type": "application/json" } })));
    expect(a.status).toBe(413);
    expect(a.body.error.code).toBe("E-FILE-SIZE");
    const b = await read<ErrBody>(
      listPost(
        req("/api/flights", {
          body: big,
          headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(big)) },
        }),
      ),
    );
    expect(b.status).toBe(413);
    expect(countFlights()).toBe(8);
  });

  it("SR-NF-08.1 ghi chú XSS được lưu nguyên dạng chữ", async () => {
    const note = "<img src=x onerror=alert(1)>";
    const r = await post({ date: "2023-01-01", origin_iata: "SGN", dest_iata: "HAN", note });
    expect(r.status).toBe(201);
    expect((await getOne(r.body.id)).body.note).toBe(note);
  });
});
