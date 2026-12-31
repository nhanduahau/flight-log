// SR-F-23..28: airport and aircraft search, flight list sort/search/filter/paging.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/lib/db/client";
import { seedBench } from "@/lib/services/seed-service";
import type { AircraftType, Airport, FlightListResponse } from "@/lib/types";
import { GET as listGet } from "@/app/api/flights/route";
import { GET as airportsGet } from "@/app/api/airports/search/route";
import { GET as aircraftGet } from "@/app/api/aircraft-types/search/route";
import { type ErrBody, read, req, seedDemo, setupTestDb } from "../helpers";

let ids: Record<string, string>;
const refOf = (id: string) => Object.entries(ids).find(([, v]) => v === id)?.[0] ?? id;
const list = (qs: string) => read<FlightListResponse & ErrBody>(listGet(req(`/api/flights${qs}`)));
const airports = async (q: string) =>
  (await read<{ items: Airport[] }>(airportsGet(req(`/api/airports/search?q=${encodeURIComponent(q)}`)))).body.items;
const aircraft = async (q: string) =>
  (await read<{ items: AircraftType[] }>(aircraftGet(req(`/api/aircraft-types/search?q=${encodeURIComponent(q)}`)))).body.items;

afterAll(() => closeDb());

describe("SR-F-23 tìm sân bay", () => {
  beforeEach(async () => {
    await setupTestDb();
  });

  it("SR-F-23.1 han, vvts, ho chi, a", async () => {
    const han = await airports("han");
    expect(han[0].iata).toBe("HAN");
    expect((await airports("vvts"))[0].iata).toBe("SGN");
    expect((await airports("ho chi")).map((a) => a.iata)).toContain("SGN");
    const a = await airports("a");
    expect(a).toHaveLength(8);
    for (const x of han) {
      expect(x.iata).toMatch(/^[A-Z]{3}$/);
      expect(x.name).toBeTruthy();
      expect(x).toHaveProperty("city");
      expect(x).toHaveProperty("country_iso");
      expect(x.tz).toBeTruthy();
    }
    expect((await airports("SGN"))[0].iata).toBe("SGN");
  });

  it("từ khoá rỗng trả mảng rỗng, ký tự đặc biệt không lỗi", async () => {
    expect(await airports("")).toEqual([]);
    expect(await airports("   ")).toEqual([]);
    const r = await read<{ items: Airport[] }>(airportsGet(req(`/api/airports/search?q=${encodeURIComponent("%_' --")}`)));
    expect(r.status).toBe(200);
  });

  it("từ khoá quá dài trả 400 E-VALID", async () => {
    const r = await read<ErrBody>(airportsGet(req(`/api/airports/search?q=${"a".repeat(101)}`)));
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe("E-VALID");
  });
});

describe("SR-F-24 gợi ý loại máy bay", () => {
  beforeEach(async () => {
    await setupTestDb();
  });

  it("SR-F-24.1 a32 và 787", async () => {
    const a = (await aircraft("a32")).map((t) => t.icao_type);
    for (const c of ["A320", "A321", "A20N", "A21N"]) expect(a).toContain(c);
    expect(a.length).toBeLessThanOrEqual(8);
    expect(a.slice(0, 2)).toEqual(["A320", "A321"]);
    const b = (await aircraft("787")).map((t) => t.icao_type);
    for (const c of ["B788", "B789", "B78X"]) expect(b).toContain(c);
    expect(b.length).toBeLessThanOrEqual(8);
    expect((await aircraft("B789"))[0].icao_type).toBe("B789");
    expect(await aircraft("")).toEqual([]);
  });
});

describe("SR-F-25..27 danh sách", () => {
  beforeEach(async () => {
    await setupTestDb();
    ids = seedDemo();
  });

  it("SR-F-25.1 sắp mặc định và theo km", async () => {
    const a = await list("");
    expect(a.status).toBe(200);
    expect(a.body.items.map((f) => refOf(f.id))).toEqual(["F2", "F1", "F3", "F6", "F4", "F5", "F7", "F8"]);
    expect(a.body.total).toBe(8);
    expect(a.body.next_cursor).toBeNull();
    const b = await list("?sort=distance&order=desc");
    const refs = b.body.items.map((f) => refOf(f.id));
    expect(refs[0]).toBe("F6");
    expect(refs[refs.length - 1]).toBe("F7");
    const c = await list("?sort=date&order=asc");
    expect(c.body.items.map((f) => refOf(f.id))).toEqual(["F8", "F7", "F5", "F4", "F6", "F3", "F1", "F2"]);
    const d = await list("?sort=duration&order=asc");
    expect(refOf(d.body.items[0].id)).toBe("F7");
    const e = await list("?sort=flight_number&order=asc");
    expect(refOf(e.body.items[e.body.items.length - 1].id)).toBe("F7");
  });

  it("SR-F-25.1 FlightView có thông tin sân bay", async () => {
    const a = await list("?route=SGN-SFO");
    expect(a.body.items[0]).toMatchObject({
      origin_iata: "SGN",
      origin_city: "Ho Chi Minh City",
      origin_country: "VN",
      origin_tz: "Asia/Ho_Chi_Minh",
      dest_iata: "SFO",
      dest_country: "US",
      dest_tz: "America/Los_Angeles",
    });
  });

  it("SR-F-26.1 tìm không phân biệt hoa thường và dấu", async () => {
    const n = async (q: string) => (await list(`?q=${encodeURIComponent(q)}`)).body;
    expect((await n("vietnam")).total).toBe(5);
    const sfo = await n("SFO");
    expect(sfo.items.map((f) => refOf(f.id)).sort()).toEqual(["F5", "F6"]);
    const b789 = await n("b789");
    expect(b789.items.map((f) => refOf(f.id)).sort()).toEqual(["F4", "F8"]);
    const hanoi = await n("hanoi");
    expect(hanoi.items.map((f) => refOf(f.id)).sort()).toEqual(["F1", "F2"]);
    const vj = await n("VIETJET");
    expect(vj.items.map((f) => refOf(f.id))).toEqual(["F2"]);
    expect((await n("xyz")).total).toBe(0);
    expect((await n("Đà Nẵng")).total).toBe((await n("da nang")).total);
    expect((await n("vn253")).total).toBe(1);
  });

  it("SR-F-27.1 kết hợp bộ lọc", async () => {
    const a = await list("?year=2025&aircraft=B789");
    expect(a.body.items.map((f) => refOf(f.id))).toEqual(["F4"]);
    expect(a.body.total).toBe(1);
    const b = await list("?route=SGN-HAN");
    expect(b.body.items.map((f) => refOf(f.id)).sort()).toEqual(["F1", "F2"]);
    const c = await list("?route=han-sgn&q=vietjet");
    expect(c.body.items.map((f) => refOf(f.id))).toEqual(["F2"]);
    const d = await list("?aircraft=b789");
    expect(d.body.total).toBe(2);
    const e = await list("?year=2024");
    expect(e.body.items.map((f) => refOf(f.id))).toEqual(["F7", "F8"]);
  });

  it("tham số sai trả 400 E-VALID", async () => {
    for (const qs of ["?year=25", "?sort=price", "?order=up", "?limit=0", "?limit=500", "?cursor=abc", "?route=HANSGN"]) {
      const r = await list(qs);
      expect(r.status, qs).toBe(400);
      expect(r.body.error.code).toBe("E-VALID");
    }
  });
});

describe("SR-F-28 tải theo đợt", () => {
  it("SR-F-28.1 BR-11 120 chuyến bench, 3 đợt không lặp", async () => {
    await setupTestDb();
    expect(seedBench(120)).toBe(120);
    const seen = new Set<string>();
    let cursor: string | null = "";
    const sizes: number[] = [];
    let pages = 0;
    while (cursor !== null && pages < 10) {
      const r = await list(`?limit=50${cursor ? `&cursor=${cursor}` : ""}`);
      expect(r.status).toBe(200);
      expect(r.body.total).toBe(120);
      sizes.push(r.body.items.length);
      for (const f of r.body.items) {
        expect(seen.has(f.id)).toBe(false);
        seen.add(f.id);
      }
      cursor = r.body.next_cursor;
      pages++;
    }
    expect(sizes).toEqual([50, 50, 20]);
    expect(seen.size).toBe(120);
    // default page size is PAGE_SIZE (50)
    expect((await list("")).body.items).toHaveLength(50);
  });

  it("seed bench có seed cố định", async () => {
    await setupTestDb();
    seedBench(30);
    const a = (await list("?limit=200&sort=date&order=asc")).body.items.map((f) => `${f.date}${f.origin_iata}${f.dest_iata}`);
    await setupTestDb();
    seedBench(30);
    const b = (await list("?limit=200&sort=date&order=asc")).body.items.map((f) => `${f.date}${f.origin_iata}${f.dest_iata}`);
    expect(a).toEqual(b);
  });
});
