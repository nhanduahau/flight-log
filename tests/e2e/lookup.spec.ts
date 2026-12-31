// Server 3100 (AERODATABOX_API_KEY=test-key): lookup flow, SRS §5.3.1.
import { msg } from "../../lib/messages";
import type { LookupResponse } from "../../lib/types";
import {
  createFlight,
  drawer,
  expect,
  fieldError,
  listFlights,
  lookup,
  openAdd,
  openFlightsAndEdit,
  pickAirport,
  save,
  skipToManual,
  test,
  toast,
  withDb,
} from "./fixtures";

test("Tra cứu bổ sung điền máy bay mà không thay đổi giờ, ghế và ghi chú đã lưu", async ({ page, request }) => {
  const f = await createFlight(request, {
    flight_number: "VN253", date: "2026-03-14", origin_iata: "SGN", dest_iata: "HAN",
    dep_time: "06:15", seat: "23A", note: "Khởi hành muộn",
  });
  await openFlightsAndEdit(page, f.id);
  const d = drawer(page);
  await d.getByRole("button", { name: "Điền ô trống" }).click();
  await expect(d.getByRole("combobox", { name: "Loại máy bay" })).toHaveValue("A321");
  await expect(d.locator("#fl-aircraft_icao_type-hint")).toHaveText("Airbus A321");
  await expect(d.getByLabel("Số đăng ký")).toHaveValue("VN-A899");
  await expect(d.getByLabel("Cất cánh", { exact: true })).toHaveValue("06:15");
  await expect(d.getByLabel("Hạ cánh", { exact: true })).toHaveValue("08:05");
  await expect(d.getByLabel("Ghế", { exact: true })).toHaveValue("23A");
  await expect(d.getByLabel("Ghi chú")).toHaveValue("Khởi hành muộn");
  await save(page);
  await expect(d).toBeHidden();
  const saved = (await listFlights(request, "q=VN253")).items.find((row) => row.id === f.id);
  expect(saved).toMatchObject({
    registration: "VN-A899", aircraft_icao_type: "A321", aircraft_name: "Airbus A321",
    dep_local: "2026-03-14T06:15", arr_local: "2026-03-14T08:05", seat: "23A", note: "Khởi hành muộn",
  });
});

test("Đổi ngày bay sau khi tra thì bỏ các ô tự điền cũ, giữ ô nhập tay", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "VN253", "2026-03-14");
  const d = drawer(page);
  await expect(d.getByRole("combobox", { name: "Từ", exact: true })).toHaveValue(/^SGN/);
  await d.getByLabel("Ghế", { exact: true }).fill("23A");
  await d.getByLabel("Ngày bay", { exact: true }).fill("2026-03-15");
  await expect(d.getByLabel("Ghế", { exact: true })).toHaveValue("23A");
  await expect(d.getByTestId("lookup-banner")).toBeHidden();
  await expect(d.getByRole("combobox", { name: "Từ", exact: true })).toHaveValue("");
  await expect(d.getByRole("combobox", { name: "Đến", exact: true })).toHaveValue("");
  await expect(d.getByRole("combobox", { name: "Loại máy bay" })).toHaveValue("");
  await expect(d.getByLabel("Cất cánh", { exact: true })).toHaveValue("");
});

test("SR-F-06.1 số hiệu được chuẩn hoá", async ({ page }) => {
  await page.goto("/");
  for (const fn of ["vn 0253", "VN-253"]) {
    await openAdd(page);
    await lookup(page, fn, "2026-03-14");
    await expect(drawer(page).getByTestId("lookup-banner")).toHaveText(msg("I-FOUND", { provider: "AeroDataBox" }));
    await expect(drawer(page).getByLabel("Số hiệu", { exact: true })).toHaveValue("VN253");
    await page.keyboard.press("Escape");
    await expect(drawer(page)).toBeHidden();
  }
});

test("SR-F-06.2 số hiệu sai không gọi nguồn", async ({ page }) => {
  const lookups: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/lookup")) lookups.push(r.url());
  });
  await page.goto("/");
  await openAdd(page);
  for (const fn of ["12345", "V", "VN12345"]) {
    await lookup(page, fn, "2026-03-14");
    await expect(fieldError(page, "fl-lookup-fn")).toHaveText(msg("E-FN"));
    await expect(drawer(page)).toHaveAttribute("data-step", "lookup");
    await expect(drawer(page).getByRole("button", { name: "Tra cứu" })).toBeVisible();
  }
  expect(lookups).toEqual([]);
});

test("SR-F-07.1 có key thì dùng AeroDataBox", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "VN253", "2026-03-14");
  const d = drawer(page);
  await expect(d.getByTestId("lookup-banner")).toContainText("AeroDataBox");
  await expect(d.getByTestId("lookup-banner")).toHaveText(msg("I-FOUND", { provider: "AeroDataBox" }));
  await expect(d.getByRole("combobox", { name: "Từ", exact: true })).toHaveValue(/^SGN/);
  await expect(d.getByRole("combobox", { name: "Đến", exact: true })).toHaveValue(/^HAN/);
  await expect(d.getByLabel("Cất cánh", { exact: true })).toHaveValue("06:00");
  await expect(d.getByLabel("Hạ cánh", { exact: true })).toHaveValue("08:05");
  await expect(d.getByRole("combobox", { name: "Loại máy bay" })).toHaveValue("A321");
  await expect(d.getByLabel("Số đăng ký")).toHaveValue("VN-A899");
  await expect(d.getByTestId("form-summary")).toHaveText("1.160 km · bay 2 giờ 05 phút");
  // departure time zone hint
  await expect(d.getByText("giờ SGN, UTC+7")).toBeVisible();
});

test("SR-F-10.1 không tìm thấy vẫn nhập tay được", async ({ page, request }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "ZZ999", "2026-01-05");
  const d = drawer(page);
  await expect(d.getByTestId("lookup-banner")).toHaveText(msg("I-NOTFOUND"));
  await expect(d.getByLabel("Số hiệu", { exact: true })).toHaveValue("ZZ999");
  await expect(d.getByLabel("Ngày bay", { exact: true })).toHaveValue("2026-01-05");
  await pickAirport(page, "Từ", "SGN");
  await pickAirport(page, "Đến", "HAN");
  await save(page);
  await expect(await toast(page)).toHaveText(msg("I-SAVED", { origin: "SGN", dest: "HAN" }));
  const list = await listFlights(request, "q=ZZ999");
  expect(list.items).toHaveLength(1);
  expect(list.items[0].lookup_source).toBe("manual");
});

test("SR-F-10.2 mất mạng báo khác và không ghi cache", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "VN777", "2026-01-05");
  await expect(drawer(page).getByTestId("lookup-banner")).toHaveText(msg("I-UNAVAILABLE"), { timeout: 25_000 });
  const n = await withDb(".tmp/e2e-key.db", (db) =>
    (db.prepare("SELECT COUNT(*) AS n FROM lookup_cache WHERE key LIKE '%VN777%'").get() as { n: number }).n,
  );
  expect(n).toBe(0);
});

test("SR-F-11.1 nhiều chặng thì cho chọn", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "QH201", "2026-03-10");
  const d = drawer(page);
  await expect(d.getByTestId("leg-picker")).toContainText(msg("I-MULTI", { n: 2 }));
  const cards = d.getByTestId("leg-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("HAN → DAD, 07:00");
  await expect(cards.nth(1)).toContainText("DAD → SGN, 09:30");
  await cards.nth(1).click();
  await expect(d).toHaveAttribute("data-step", "form");
  await expect(d.getByRole("combobox", { name: "Từ", exact: true })).toHaveValue(/^DAD/);
  await expect(d.getByRole("combobox", { name: "Đến", exact: true })).toHaveValue(/^SGN/);
  await expect(d.getByLabel("Cất cánh", { exact: true })).toHaveValue("09:30");
  await expect(d.getByLabel("Hạ cánh", { exact: true })).toHaveValue("10:50");
});

test("SR-F-12.1 sân bay ngoài danh sách để trống", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "VN999", "2026-02-01");
  const d = drawer(page);
  await expect(d).toHaveAttribute("data-step", "form");
  await expect(d.getByRole("combobox", { name: "Từ", exact: true })).toHaveValue("");
  await expect(d.getByRole("combobox", { name: "Đến", exact: true })).toHaveValue(/^HAN/);
  await expect(d.getByRole("combobox", { name: "Loại máy bay" })).toHaveValue("A321");
  await expect(d.locator("[data-error-for]")).toHaveCount(0);
  await expect(d.getByRole("alert")).toHaveCount(0);
});

test("SR-F-13.1 đánh dấu ô tự điền", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  const resp = page.waitForResponse((r) => r.url().includes("/api/lookup?"));
  await lookup(page, "VN253", "2026-03-14");
  const body = (await (await resp).json()) as LookupResponse;
  expect(body.status).toBe("found");
  expect(body.results).toHaveLength(1);
  // The 13 form fields (Bảng 12) that the response marks as filled.
  const FORM = new Set([
    "flight_number", "airline_name", "date", "origin_iata", "dest_iata", "dep_time", "arr_time",
    "duration_min", "aircraft_icao_type", "registration", "seat", "seat_class", "note",
  ]);
  const alias: Record<string, string> = { arr_day_offset: "arr_time", aircraft_name: "aircraft_icao_type" };
  const expected = [...new Set(body.results[0].filled_fields.map((f) => alias[f] ?? f).filter((f) => FORM.has(f)))].sort();
  expect(expected.length).toBeGreaterThan(0);
  expect(expected).toContain("aircraft_icao_type");
  expect(expected).not.toContain("seat");

  const d = drawer(page);
  await expect(d).toHaveAttribute("data-step", "form");
  await expect(d.getByTestId("lookup-banner")).toHaveText(msg("I-FOUND", { provider: "AeroDataBox" }));
  const dotted = () => d.locator("[data-autofill]").evaluateAll((els) => els.map((e) => e.getAttribute("data-autofill")!).sort());
  await expect.poll(dotted).toEqual(expected);
  for (const f of expected) {
    const dot = d.locator(`[data-field="${f}"] [data-autofill]`);
    await expect(dot, f).toHaveAttribute("title", msg("I-AUTOFILL"));
    await expect(dot, f).toHaveAttribute("aria-label", msg("I-AUTOFILL"));
    await expect(dot, f).toHaveCSS("background-color", "rgb(76, 201, 240)"); // cyan #4CC9F0
  }
  // Moving through Từ / Đến without editing keeps their dots.
  await d.getByRole("combobox", { name: "Từ", exact: true }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect.poll(dotted).toEqual(expected);
  // Ghế: no dot, before and after typing
  await expect(d.locator('[data-field="seat"] [data-autofill]')).toHaveCount(0);
  await d.getByLabel("Ghế", { exact: true }).fill("23A");
  await expect(d.locator('[data-field="seat"] [data-autofill]')).toHaveCount(0);
  // Máy bay: dot gone after the user edits it, the others stay
  await d.getByRole("combobox", { name: "Loại máy bay" }).fill("A320");
  await expect(d.locator('[data-field="aircraft_icao_type"] [data-autofill]')).toHaveCount(0);
  await expect.poll(dotted).toEqual(expected.filter((f) => f !== "aircraft_icao_type"));
});

test("SR-F-19.1 ghi nguồn điền (aerodatabox, manual)", async ({ page, request }) => {
  await page.goto("/");
  // via X1 (duplicate of F1, so confirm "Vẫn lưu")
  await openAdd(page);
  await lookup(page, "VN253", "2026-03-14");
  await expect(drawer(page)).toHaveAttribute("data-step", "form");
  await save(page);
  await page.getByTestId("dup-dialog").getByRole("button", { name: "Vẫn lưu" }).click();
  await expect(await toast(page)).toHaveText(msg("I-SAVED", { origin: "SGN", dest: "HAN" }));
  // via "Bỏ qua, nhập tay"
  await openAdd(page);
  await drawer(page).getByLabel("Số hiệu", { exact: true }).fill("VN215");
  await drawer(page).getByLabel("Ngày bay", { exact: true }).fill("2023-06-01");
  await skipToManual(page);
  await pickAirport(page, "Từ", "SGN");
  await pickAirport(page, "Đến", "HAN");
  await save(page);
  await expect(drawer(page)).toBeHidden();

  const x1 = (await listFlights(request, "q=VN253")).items;
  expect(x1).toHaveLength(2);
  expect(x1.map((f) => f.lookup_source)).toEqual(["aerodatabox", "aerodatabox"]);
  const manual = (await listFlights(request, "q=VN215")).items;
  expect(manual).toHaveLength(1);
  expect(manual[0].lookup_source).toBe("manual");
});
