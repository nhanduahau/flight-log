// SR-F-43..46, SR-NF-15 via /api/export and /api/import (Bảng 14, Bảng 33).
import Papa from "papaparse";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getSqlite } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { importFlights } from "@/lib/services/import-export-service";
import { FLIGHT_COLUMNS, type Flight, type FlightView, type ImportResult, type StatsResponse } from "@/lib/types";
import { DEMO_FLIGHTS } from "@/lib/setup/demo-flights";
import { GET as exportGet } from "@/app/api/export/route";
import { POST as importPost } from "@/app/api/import/route";
import { PUT as onePut } from "@/app/api/flights/[id]/route";
import { GET as statsGet } from "@/app/api/stats/route";
import { countFlights, ctx, type ErrBody, fixture, read, req, seedDemo, setupTestDb, uploadReq } from "../helpers";

let ids: Record<string, string>;
const upload = (name: string, content: string | Buffer) => read<ImportResult & ErrBody>(importPost(uploadReq("/api/import", name, content)));
const stats = async () => (await read<StatsResponse>(statsGet(req("/api/stats")))).body;

afterAll(() => closeDb());

beforeEach(async () => {
  await setupTestDb();
  ids = seedDemo();
});

describe("SR-F-43 xuất JSON", () => {
  it("SR-F-43.1 file JSON có version, exported_at, 8 chuyến đủ field", async () => {
    const res = await exportGet(req("/api/export?format=json"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="flightlog-20261116.json"');
    expect(res.headers.get("content-type")).toContain("application/json");
    const body = JSON.parse(await res.text()) as { version: number; exported_at: string; flights: Flight[] };
    expect(body.version).toBe(1);
    expect(body.exported_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(body.flights).toHaveLength(8);
    for (const f of body.flights) expect(Object.keys(f)).toEqual(FLIGHT_COLUMNS);
    expect(body.flights.map((f) => f.id).sort()).toEqual(Object.values(ids).sort());
  });

  it("mặc định là JSON, format sai trả 400", async () => {
    const a = await exportGet(req("/api/export"));
    expect(a.headers.get("content-disposition")).toContain(".json");
    const b = await read<ErrBody>(exportGet(req("/api/export?format=xml")));
    expect(b.status).toBe(400);
    expect(b.body.error.code).toBe("E-VALID");
  });
});

describe("SR-F-44 xuất CSV", () => {
  it("SR-F-44.1 BOM, 9 dòng, ô công thức có dấu '", async () => {
    const { ref: _r, ...f3 } = DEMO_FLIGHTS.find((f) => f.ref === "F3")!;
    void _r;
    const u = await read<FlightView>(onePut(req(`/api/flights/${ids.F3}`, { method: "PUT", json: { ...f3, note: "=SUM(1)" } }), ctx(ids.F3)));
    expect(u.status).toBe(200);
    const res = await exportGet(req("/api/export?format=csv"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="flightlog-20261116.csv"');
    expect(res.headers.get("content-type")).toContain("text/csv");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes).replace(/^\uFEFF/, "");
    const lines = text.split("\r\n").filter((l) => l !== "");
    expect(lines).toHaveLength(9);
    expect(lines[0]).toBe(FLIGHT_COLUMNS.join(","));
    const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
    const row = parsed.data.find((r) => r.id === ids.F3)!;
    expect(row.note).toBe("'=SUM(1)");
    expect(parsed.data.find((r) => r.id === ids.F1)!.airline_name).toBe("Vietnam Airlines");
  });

  it("RFC 4180: dấu phẩy, ngoặc kép và tiếng Việt", async () => {
    const { ref: _r, ...f1 } = DEMO_FLIGHTS.find((f) => f.ref === "F1")!;
    void _r;
    await onePut(req(`/api/flights/${ids.F1}`, { method: "PUT", json: { ...f1, note: 'Ghế "đẹp", cửa sổ' } }), ctx(ids.F1));
    const text = (await (await exportGet(req("/api/export?format=csv"))).text()).replace(/^\uFEFF/, "");
    expect(text).toContain('"Ghế ""đẹp"", cửa sổ"');
  });
});

describe("SR-F-45 nhập file", () => {
  it("SR-F-45.1 I2 import-mixed.csv: thêm 2, bỏ 1, lỗi dòng 4 và 5", async () => {
    const r = await upload("import-mixed.csv", fixture("import-mixed.csv"));
    expect(r.status).toBe(200);
    expect(r.body.added).toBe(2);
    expect(r.body.skipped).toBe(1);
    expect(r.body.errors.map((e) => [e.row, e.code])).toEqual([
      [4, "E-AIRPORT"],
      [5, "E-FUTURE"],
    ]);
    expect(r.body.errors[0]).toEqual({
      row: 4,
      code: "E-AIRPORT",
      field: "dest_iata",
      message: "Dòng 4: sân bay XYZ không có trong danh sách.",
    });
    expect(r.body.errors[1].field).toBe("date");
    expect(r.body.errors[1].message).toMatch(/^Dòng 5: /);
    expect(countFlights()).toBe(10);
    const row2 = getSqlite().prepare("SELECT * FROM flights WHERE date = '2023-07-01'").get() as Flight;
    expect(row2.duration_source).toBe("estimated");
    expect(row2.flight_number).toBeNull();
    expect(row2.lookup_source).toBe("manual");
    const row1 = getSqlite().prepare("SELECT * FROM flights WHERE flight_number = 'VN215'").get() as Flight;
    expect(row1.distance_km).toBe(1160.2);
    expect(row1.duration_min).toBe(125);
    expect(row1.duration_source).toBe("times");
  });

  it("SR-F-45.1 nhập lại cùng file thì bỏ qua cả hai dòng đã thêm", async () => {
    await upload("import-mixed.csv", fixture("import-mixed.csv"));
    const r = await upload("import-mixed.csv", fixture("import-mixed.csv"));
    expect(r.body.added).toBe(0);
    expect(r.body.skipped).toBe(3);
    expect(countFlights()).toBe(10);
  });

  it("SR-F-45.1 trùng với dòng phía trước trong cùng file", async () => {
    const csv = "date,origin_iata,dest_iata,dep_local\n2023-01-01,SGN,HAN,\n2023-01-01,SGN,HAN,\n2023-01-01,SGN,HAN,2023-01-01T06:00\n";
    const r = await upload("dupes.csv", csv);
    expect(r.body).toEqual({ added: 2, skipped: 1, errors: [] });
  });

  it("SR-F-45.2 I4 notes.txt trả E-FILE-TYPE", async () => {
    const r = await upload("notes.txt", fixture("notes.txt"));
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("E-FILE-TYPE");
    expect(r.body.error.message).toBe("Chỉ nhận file .json hoặc .csv.");
    expect(countFlights()).toBe(8);
  });

  it("CSV thiếu cột bắt buộc trả E-FILE-FORMAT kèm tên cột", async () => {
    const r = await upload("x.csv", "flight_number,date\nVN1,2023-01-01\n");
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("E-FILE-FORMAT");
    expect(r.body.error.message).toBe("File thiếu cột bắt buộc: origin_iata, dest_iata.");
  });

  it("JSON sai cấu trúc trả E-FILE-FORMAT; mảng trơn được nhận", async () => {
    const a = await upload("x.json", '{"items": []}');
    expect(a.status).toBe(400);
    expect(a.body.error.code).toBe("E-FILE-FORMAT");
    const b = await upload("x.json", "{oops");
    expect(b.body.error.code).toBe("E-FILE-FORMAT");
    const c = await upload("x.json", JSON.stringify([{ date: "2023-01-01", origin_iata: "SGN", dest_iata: "HAN" }, 5]));
    expect(c.status).toBe(200);
    expect(c.body.added).toBe(1);
    expect(c.body.errors).toEqual([expect.objectContaining({ row: 2, code: "E-VALID" })]);
  });

  it("thiếu field file trả 400", async () => {
    const fd = new FormData();
    fd.append("other", "x");
    const r = await read<ErrBody>(importPost(new Request("http://localhost/api/import", { method: "POST", body: fd })));
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("E-VALID");
  });

  it("I1 xuất JSON rồi nhập lại vào bộ F1..F8: bỏ qua 8", async () => {
    const json = await (await exportGet(req("/api/export?format=json"))).text();
    const r = await upload("flightlog-test.json", json);
    expect(r.body).toEqual({ added: 0, skipped: 8, errors: [] });
  });

  it("duration_min chỉ giữ khi duration_source = manual; ' trước công thức được bỏ", async () => {
    const csv = [
      "date,origin_iata,dest_iata,duration_min,duration_source,note,distance_km",
      "2023-01-01,SGN,HAN,99,manual,'=SUM(1),1",
      "2023-01-02,SGN,HAN,99,times,'-ok,1",
    ].join("\r\n");
    const r = await upload("x.csv", csv);
    expect(r.body.added).toBe(2);
    const rows = getSqlite().prepare("SELECT * FROM flights WHERE date IN ('2023-01-01','2023-01-02') ORDER BY date").all() as Flight[];
    expect(rows[0]).toMatchObject({ duration_min: 99, duration_source: "manual", note: "=SUM(1)", distance_km: 1160.2 });
    expect(rows[1]).toMatchObject({ duration_source: "estimated", note: "-ok" });
  });
});

describe("SR-F-46 giới hạn file và transaction", () => {
  it("SR-F-46.1 I3 file trên 5 MB trả E-FILE-SIZE, không lưu gì", async () => {
    const header = "date,origin_iata,dest_iata,note\n";
    const line = `2023-01-01,SGN,HAN,${"x".repeat(490)}\n`;
    const big = header + line.repeat(Math.ceil((5.5 * 1024 * 1024) / line.length));
    expect(Buffer.byteLength(big)).toBeGreaterThan(5 * 1024 * 1024);
    const r = await upload("big.csv", big);
    expect(r.status).toBe(413);
    expect(r.body.error.code).toBe("E-FILE-SIZE");
    expect(r.body.error.message).toBe("File quá lớn. Tối đa 5 MB và 10.000 dòng.");
    expect(countFlights()).toBe(8);
  });

  it("SR-F-46.1 quá 10.000 dòng trả E-FILE-SIZE", async () => {
    const csv = "date,origin_iata,dest_iata\n" + "2023-01-01,SGN,HAN\n".repeat(10001);
    const r = await upload("rows.csv", csv);
    expect(r.status).toBe(413);
    expect(countFlights()).toBe(8);
  });

  it("SR-F-46.1 lỗi ghi ở dòng thứ 2 thì không dòng nào được lưu", () => {
    const csv = "date,origin_iata,dest_iata\n2023-01-01,SGN,HAN\n2023-01-02,SGN,HAN\n2023-01-03,SGN,HAN\n";
    let calls = 0;
    expect(() =>
      importFlights("x.csv", Buffer.from(csv), {
        beforeInsert: (i) => {
          calls++;
          if (i === 1) throw new Error("disk full");
        },
      }),
    ).toThrow(AppError);
    try {
      importFlights("x.csv", Buffer.from(csv), { beforeInsert: (i) => { if (i === 1) throw new Error("disk full"); } });
    } catch (e) {
      expect((e as AppError).code).toBe("E-SERVER");
    }
    expect(calls).toBe(2);
    expect(countFlights()).toBe(8);
  });
});

describe("SR-NF-15 sao lưu và khôi phục", () => {
  it("SR-NF-15.1 xuất JSON, nhập vào DB trống cho cùng số liệu", async () => {
    const before = await stats();
    const json = await (await exportGet(req("/api/export?format=json"))).text();
    await setupTestDb();
    expect(countFlights()).toBe(0);
    const r = await upload("flightlog-20261116.json", json);
    expect(r.body).toEqual({ added: 8, skipped: 0, errors: [] });
    const after = await stats();
    expect(after.totals).toEqual(before.totals);
    expect(after.by_year).toEqual(before.by_year);
    expect(after.by_aircraft.map((x) => [x.icao_type, x.count, x.distance_km])).toEqual(
      before.by_aircraft.map((x) => [x.icao_type, x.count, x.distance_km]),
    );
    expect(after.records.avg_duration_min).toBe(before.records.avg_duration_min);
    expect(after.records.estimated_count).toBe(1);
  });

  it("SR-NF-15.1 xuất CSV rồi nhập vào DB trống cũng cho cùng tổng", async () => {
    const before = await stats();
    const csv = await (await exportGet(req("/api/export?format=csv"))).text();
    await setupTestDb();
    const r = await upload("flightlog-20261116.csv", csv);
    expect(r.body.added).toBe(8);
    expect((await stats()).totals).toEqual(before.totals);
  });
});

describe("review fixes: import", () => {
  it("SR-NF-15 JSON import keeps a leading apostrophe (no CSV unescape)", async () => {
    const { importFlights } = await import("@/lib/services/import-export-service");
    const body = JSON.stringify({ flights: [{ date: "2017-01-02", origin_iata: "SGN", dest_iata: "HAN", note: "'=x", airline_name: "'+Air" }] });
    const r = importFlights("a.json", Buffer.from(body));
    expect(r.added).toBe(1);
    const { getSqlite } = await import("@/lib/db/client");
    const row = getSqlite().prepare("SELECT note, airline_name FROM flights WHERE date = '2017-01-02'").get() as { note: string; airline_name: string };
    expect(row).toEqual({ note: "'=x", airline_name: "'+Air" });
  });

  it("SR-F-45 wrong-type times in JSON are reported, not dropped", async () => {
    const { importFlights } = await import("@/lib/services/import-export-service");
    const body = JSON.stringify([{ date: "2017-01-03", origin_iata: "SGN", dest_iata: "HAN", dep_local: 5, arr_local: {} }]);
    const r = importFlights("b.json", Buffer.from(body));
    expect(r.added).toBe(0);
    expect(r.errors).toHaveLength(1); // reported (E-VALID from the request schema), not silently saved
  });

  it("SR-NF-08 import without Content-Length still rejects bodies over 6 MB", async () => {
    const { POST } = await import("@/app/api/import/route");
    const fd = new FormData();
    fd.set("pad", "x".repeat(7 * 1024 * 1024));
    fd.set("file", new File(["date,origin_iata,dest_iata\n2017-01-04,SGN,HAN\n"], "c.csv"));
    const encoded = new Response(fd);
    const stream = encoded.body!;
    const req = new Request("http://localhost/api/import", {
      method: "POST",
      body: stream,
      headers: { "content-type": encoded.headers.get("content-type")! },
      // @ts-expect-error Node fetch needs duplex for streamed bodies
      duplex: "half",
    });
    const res = await POST(req);
    expect(res.status).toBe(413);
  });
});
