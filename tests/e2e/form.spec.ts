// Server 3100: manual entry, edit, delete, comboboxes (SRS §5.3.2) and SR-NF-08.1.
import { msg } from "../../lib/messages";
import {
  createFlight,
  drawer,
  expect,
  fieldError,
  getFlight,
  listFlights,
  openAdd,
  openFlightsAndEdit,
  pickAirport,
  row,
  save,
  skipToManual,
  test,
  toast,
  TOMORROW,
} from "./fixtures";

test("SR-F-15.1 kiểm tra từng ô khi lưu", async ({ page, request }) => {
  await page.goto("/");
  await openAdd(page);
  await skipToManual(page);
  await save(page);
  for (const f of ["date", "origin_iata", "dest_iata"]) {
    await expect(fieldError(page, f)).toHaveText(msg("E-REQUIRED"));
  }
  await expect(drawer(page).getByTestId("form-error")).toHaveText(msg("E-VALID"));

  const d = drawer(page);
  await pickAirport(page, "Từ", "SGN");
  await pickAirport(page, "Đến", "SGN");
  await d.getByLabel("Ngày bay", { exact: true }).fill("2026-01-01");
  await d.getByLabel("Ghế", { exact: true }).fill("A23");
  await save(page);
  await expect(fieldError(page, "dest_iata")).toHaveText(msg("E-SAME-AIRPORT"));
  await expect(fieldError(page, "seat")).toHaveText(msg("E-SEAT"));
  // data kept
  await expect(d.getByLabel("Ngày bay", { exact: true })).toHaveValue("2026-01-01");
  await expect(d.getByLabel("Ghế", { exact: true })).toHaveValue("A23");
  await expect(d.getByRole("combobox", { name: "Từ", exact: true })).toHaveValue(/^SGN/);
  expect((await listFlights(request)).total).toBe(8);
});

test("SR-F-15.2 không lưu ngày tương lai", async ({ page, request }) => {
  await page.goto("/");
  await openAdd(page);
  await skipToManual(page);
  const d = drawer(page);
  await expect(d.getByLabel("Ngày bay", { exact: true })).toHaveAttribute("max", "2026-11-16");
  await d.getByLabel("Ngày bay", { exact: true }).fill(TOMORROW);
  await pickAirport(page, "Từ", "SGN");
  await pickAirport(page, "Đến", "HAN");
  await save(page);
  await expect(fieldError(page, "date")).toHaveText(msg("E-FUTURE"));
  expect((await listFlights(request)).total).toBe(8);

  const r = await request.post("/api/flights", { data: { date: TOMORROW, origin_iata: "SGN", dest_iata: "HAN" } });
  expect(r.status()).toBe(400);
  expect((await r.json()).error.fields.date).toBe("E-FUTURE");
});

test("SR-F-17.1 thời gian từ giờ hai múi", async ({ page, request, demo }) => {
  await openFlightsAndEdit(page, demo.F4.id);
  const d = drawer(page);
  await expect(d.getByLabel("Thời gian bay (giờ)")).toHaveValue("5");
  await expect(d.getByLabel("Thời gian bay (phút)")).toHaveValue("30");
  const f4 = await getFlight(request, demo.F4.id);
  expect(f4.duration_min).toBe(330);
  expect(f4.duration_source).toBe("times");
});

test("SR-F-17.2 bay qua đường đổi ngày", async ({ page, request }) => {
  await page.goto("/");
  await openAdd(page);
  await skipToManual(page);
  const d = drawer(page);
  await d.getByLabel("Ngày bay", { exact: true }).fill("2025-09-02");
  await pickAirport(page, "Từ", "SGN");
  await pickAirport(page, "Đến", "SFO");
  await d.getByLabel("Cất cánh", { exact: true }).fill("23:30");
  await d.getByLabel("Hạ cánh", { exact: true }).fill("23:25");
  await expect(d.getByLabel("Ngày hạ cánh")).toHaveValue("0");
  await expect(d.getByTestId("form-summary")).toHaveText("12.599 km · bay 13 giờ 55 phút");
  await save(page);
  const dup = page.getByTestId("dup-dialog");
  if (await dup.isVisible().catch(() => false)) await dup.getByRole("button", { name: "Vẫn lưu" }).click();
  await expect(await toast(page)).toHaveText(msg("I-SAVED", { origin: "SGN", dest: "SFO" }));
  const items = (await listFlights(request, "q=SFO")).items.filter((f) => f.flight_number === null);
  expect(items).toHaveLength(1);
  expect(items[0].duration_min).toBe(835);
  expect(items[0].duration_source).toBe("times");
  await page.goto("/flights");
  await expect(row(page, "SGN → SFO").filter({ hasNotText: "VN98" }).locator('[data-col="duration"]')).toHaveText("13g55");
});

test("SR-F-17.3 không có giờ thì ước lượng", async ({ page, request, demo }) => {
  const f7 = await getFlight(request, demo.F7.id);
  expect(f7.duration_min).toBe(53);
  expect(f7.duration_source).toBe("estimated");
  await page.goto("/flights");
  const cell = page.locator(`[data-testid="flight-row"][data-id="${demo.F7.id}"] [data-col="duration"]`);
  await expect(cell).toContainText("~0g53");
  await expect(cell.locator("[data-estimated]")).toHaveAttribute("title", msg("I-ESTIMATED"));
  await page.locator(`[data-testid="flight-row"][data-id="${demo.F7.id}"]`).click();
  await expect(drawer(page).getByTestId("form-summary")).toHaveText("306 km · ~53 phút (ước lượng từ quãng đường)");
});

test("SR-F-17.4 người dùng nhập thời gian", async ({ page, request, demo }) => {
  await openFlightsAndEdit(page, demo.F7.id);
  let d = drawer(page);
  await d.getByLabel("Thời gian bay (giờ)").fill("1");
  await d.getByLabel("Thời gian bay (phút)").fill("05");
  await save(page);
  await expect(await toast(page)).toHaveText(msg("I-UPDATED", { origin: "AUS", dest: "DFW" }));
  const f7 = await getFlight(request, demo.F7.id);
  expect(f7.duration_min).toBe(65);
  expect(f7.duration_source).toBe("manual");
  const cell = page.locator(`[data-testid="flight-row"][data-id="${demo.F7.id}"] [data-col="duration"]`);
  await expect(cell).toHaveText("1g05");

  await page.locator(`[data-testid="flight-row"][data-id="${demo.F7.id}"]`).click();
  d = drawer(page);
  await expect(d.getByLabel("Thời gian bay (giờ)")).toHaveValue("1");
  await d.getByLabel("Thời gian bay (giờ)").fill("25");
  await d.getByLabel("Thời gian bay (phút)").fill("0");
  await save(page);
  await expect(fieldError(page, "duration_min")).toHaveText(msg("E-DURATION"));
  expect((await getFlight(request, demo.F7.id)).duration_min).toBe(65);
});

test("SR-F-18.1 hỏi khi trùng số hiệu và ngày", async ({ page, request }) => {
  await page.goto("/");
  await openAdd(page);
  const d = drawer(page);
  await d.getByLabel("Số hiệu", { exact: true }).fill("VN253");
  await d.getByLabel("Ngày bay", { exact: true }).fill("2026-03-14");
  await skipToManual(page);
  await pickAirport(page, "Từ", "SGN");
  await pickAirport(page, "Đến", "HAN");
  await save(page);
  const dlg = page.getByTestId("dup-dialog");
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText(msg("E-DUP", { flight_number: "VN253", date: "14/03/2026" }));
  await dlg.getByRole("button", { name: "Huỷ" }).click();
  await expect(dlg).toBeHidden();
  expect((await listFlights(request)).total).toBe(8);
  await expect(d.getByLabel("Số hiệu", { exact: true })).toHaveValue("VN253");
  await expect(d.getByRole("combobox", { name: "Đến", exact: true })).toHaveValue(/^HAN/);
  await save(page);
  await dlg.getByRole("button", { name: "Vẫn lưu" }).click();
  await expect(await toast(page)).toHaveText(msg("I-SAVED", { origin: "SGN", dest: "HAN" }));
  expect((await listFlights(request)).total).toBe(9);
});

test("SR-F-21.1 sửa sân bay thì tính lại", async ({ page, request, demo }) => {
  await openFlightsAndEdit(page, demo.F2.id);
  await pickAirport(page, "Đến", "DAD");
  await save(page);
  await expect(await toast(page)).toHaveText(msg("I-UPDATED", { origin: "HAN", dest: "DAD" }));
  const f2 = await getFlight(request, demo.F2.id);
  expect(f2.dest_iata).toBe("DAD");
  expect(f2.distance_km).toBeCloseTo(628.4, 0);
  expect(f2.duration_min).toBe(130);
  await page.goto("/");
  await expect(page.getByTestId("stat-distance-value")).toHaveText("25.661 km");
});

test("SR-F-22.1 xoá sau khi xác nhận", async ({ page, request, demo }) => {
  await openFlightsAndEdit(page, demo.F3.id);
  await drawer(page).getByRole("button", { name: "Xoá chuyến bay" }).click();
  const dlg = page.getByTestId("delete-dialog");
  await expect(dlg).toContainText(
    msg("D-DELETE", { flight_number: "VN124", origin: "SGN", dest: "DAD", date: "20/12/2025" }),
  );
  await dlg.getByRole("button", { name: "Xoá", exact: true }).click();
  await expect(await toast(page)).toHaveText(msg("I-DELETED", { origin: "SGN", dest: "DAD" }));
  await expect(drawer(page)).toBeHidden();
  await expect(page.getByTestId("flight-count")).toHaveText("7 chuyến");
  expect((await listFlights(request)).total).toBe(7);
  await page.goto("/");
  await expect(page.getByTestId("stat-distance-value")).toHaveText("25.588 km");
});

test("SR-F-22.2 huỷ xoá", async ({ page, request, demo }) => {
  await openFlightsAndEdit(page, demo.F3.id);
  await drawer(page).getByRole("button", { name: "Xoá chuyến bay" }).click();
  await page.getByTestId("delete-dialog").getByRole("button", { name: "Huỷ" }).click();
  await expect(page.getByTestId("delete-dialog")).toBeHidden();
  expect((await listFlights(request)).total).toBe(8);
});

test("SR-F-23.1 tìm sân bay", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  await skipToManual(page);
  const input = drawer(page).getByRole("combobox", { name: "Từ", exact: true });
  const list = page.getByRole("listbox", { name: "Gợi ý Từ" });
  const options = list.getByRole("option");
  const expectRows = async () => {
    const n = await options.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      const o = options.nth(i);
      // bold IATA code, name, city and country on every row
      await expect(o.locator("b[data-testid=opt-code]")).toHaveText(/^[A-Z]{3}$/);
      expect(await o.locator("b[data-testid=opt-code]").evaluate((el) => Number(getComputedStyle(el).fontWeight))).toBeGreaterThanOrEqual(600);
      await expect(o.getByTestId("opt-name")).toHaveText(/\S/);
      await expect(o.getByTestId("opt-city")).toHaveText(/\S/);
      await expect(o.getByTestId("opt-country")).toHaveText(/^[A-Z]{2}$/);
    }
  };
  await input.fill("han");
  await expect(options.first()).toHaveAttribute("data-value", "HAN");
  await expectRows();
  await input.fill("vvts");
  await expect(options.first()).toHaveAttribute("data-value", "SGN");
  await expectRows();
  await input.fill("ho chi");
  await expect(list.locator('[data-value="SGN"]')).toBeVisible();
  await expectRows();
  await input.fill("a");
  await expect(options).toHaveCount(8);
  await expectRows();
});

test("SR-F-24.1 gợi ý loại máy bay", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  await skipToManual(page);
  const input = drawer(page).getByRole("combobox", { name: "Loại máy bay" });
  const list = page.getByRole("listbox", { name: "Gợi ý Loại máy bay" });
  await input.fill("a32");
  for (const c of ["A320", "A321", "A20N", "A21N"]) await expect(list.locator(`[data-value="${c}"]`)).toBeVisible();
  expect(await list.getByRole("option").count()).toBeLessThanOrEqual(8);
  await input.fill("787");
  for (const c of ["B788", "B789", "B78X"]) await expect(list.locator(`[data-value="${c}"]`)).toBeVisible();
  expect(await list.getByRole("option").count()).toBeLessThanOrEqual(8);
});

test("SR-F-24.2 mã ngoài danh sách", async ({ page, request }) => {
  await page.goto("/");
  await openAdd(page);
  await skipToManual(page);
  const d = drawer(page);
  await d.getByLabel("Ngày bay", { exact: true }).fill("2023-03-01");
  await pickAirport(page, "Từ", "SGN");
  await pickAirport(page, "Đến", "HAN");
  const ac = d.getByRole("combobox", { name: "Loại máy bay" });
  await ac.fill("XY12345");
  await save(page);
  await expect(fieldError(page, "aircraft_icao_type")).toHaveText(msg("E-AIRCRAFT"));
  await ac.fill("XY12");
  await save(page);
  await expect(await toast(page)).toHaveText(msg("I-SAVED", { origin: "SGN", dest: "HAN" }));
  const saved = (await listFlights(request, "aircraft=XY12")).items;
  expect(saved).toHaveLength(1);
  await page.goto("/stats");
  const r = page.getByTestId("card-aircraft").locator('[data-testid="bar-row"][data-key="XY12"]');
  await expect(r).toBeVisible();
  await expect(r.getByTestId("bar-label")).toHaveText("");
});

test("SR-NF-08.1 đầu vào độc hại", async ({ page, request }) => {
  const inj = await request.get(`/api/flights?q=${encodeURIComponent("' OR 1=1 --")}`);
  expect(inj.status()).toBe(200);
  expect((await inj.json()).items).toHaveLength(0);

  const note = "<img src=x onerror=alert(1)>";
  const f = await createFlight(request, { date: "2023-02-01", origin_iata: "SGN", dest_iata: "HAN", note });
  let dialogs = 0;
  page.on("dialog", (dlg) => {
    dialogs++;
    void dlg.dismiss();
  });
  await openFlightsAndEdit(page, f.id);
  await expect(drawer(page).getByLabel("Ghi chú")).toHaveValue(note);
  expect(await page.locator('img[src="x"]').count()).toBe(0);
  expect(dialogs).toBe(0);
});
