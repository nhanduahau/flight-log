// Server 3100: Cài đặt M07 (SR-F-43..45, SR-F-48 with key).
import fs from "node:fs";
import { msg } from "../../lib/messages";
import { FLIGHT_COLUMNS } from "../../lib/types";
import { expect, fixtureFile, listFlights, test } from "./fixtures";

test("SR-F-43.1 xuất JSON", async ({ page }) => {
  await page.goto("/settings");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Xuất JSON" }).click()]);
  // FLIGHTLOG_TODAY=2026-11-16 drives todayLocal() on the server
  expect(dl.suggestedFilename()).toBe("flightlog-20261116.json");
  const body = JSON.parse(fs.readFileSync((await dl.path())!, "utf8"));
  expect(body.version).toBe(1);
  expect(typeof body.exported_at).toBe("string");
  expect(body.flights).toHaveLength(8);
  expect(body.exported_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
  for (const f of body.flights) for (const c of FLIGHT_COLUMNS) expect(f).toHaveProperty(c);
});

test("SR-F-44.1 xuất CSV", async ({ page, request, demo }) => {
  const f3 = demo.F3;
  const put = await request.put(`/api/flights/${f3.id}`, {
    data: {
      flight_number: f3.flight_number,
      airline_name: f3.airline_name,
      date: f3.date,
      origin_iata: f3.origin_iata,
      dest_iata: f3.dest_iata,
      dep_time: "07:00",
      arr_time: "08:20",
      arr_day_offset: 0,
      aircraft_icao_type: f3.aircraft_icao_type,
      lookup_source: f3.lookup_source,
      note: "=SUM(1)",
    },
  });
  expect(put.status()).toBe(200);
  await page.goto("/settings");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Xuất CSV" }).click()]);
  expect(dl.suggestedFilename()).toBe("flightlog-20261116.csv");
  const buf = fs.readFileSync((await dl.path())!);
  expect([...buf.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const text = buf.toString("utf8").replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  expect(lines).toHaveLength(9);
  expect(text).toContain("Vietnam Airlines");
  expect(text).toContain("'=SUM(1)");
  expect(text).not.toMatch(/(^|,)=SUM\(1\)/m);
});

test("SR-F-45.1 nhập file có dòng trùng và dòng lỗi", async ({ page, request }) => {
  await page.goto("/settings");
  await page.getByLabel("Chọn file .json hoặc .csv").setInputFiles(fixtureFile("import-mixed.csv"));
  await page.getByRole("button", { name: "Nhập file" }).click();
  await expect(page.getByTestId("import-summary")).toHaveText(msg("I-IMPORT", { added: 2, skipped: 1, errors: 2 }));
  const errs = page.getByTestId("import-error");
  await expect(errs).toHaveCount(2);
  await expect(errs.nth(0)).toContainText("Dòng 4");
  await expect(errs.nth(0)).toHaveAttribute("data-code", "E-AIRPORT");
  await expect(errs.nth(1)).toContainText("Dòng 5");
  await expect(errs.nth(1)).toHaveAttribute("data-code", "E-FUTURE");
  const list = await listFlights(request);
  expect(list.total).toBe(10);
  const row2 = list.items.find((f) => f.date === "2023-07-01" && f.origin_iata === "DAD");
  expect(row2?.duration_source).toBe("estimated");
});

test("SR-F-45.2 sai loại file", async ({ page, request }) => {
  await page.goto("/settings");
  await page.getByLabel("Chọn file .json hoặc .csv").setInputFiles(fixtureFile("notes.txt"));
  await page.getByRole("button", { name: "Nhập file" }).click();
  await expect(page.getByTestId("import-error-message")).toHaveText(msg("E-FILE-TYPE"));
  expect((await listFlights(request)).total).toBe(8);
});

test("SR-F-48.1 trạng thái nguồn (có key)", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByTestId("status-adsbdb")).toHaveText("adsbdb: sẵn sàng");
  await expect(page.getByTestId("status-aerodatabox")).toHaveText("AeroDataBox: đã có key");
  await expect(page.getByTestId("key-missing")).toHaveCount(0);
});
