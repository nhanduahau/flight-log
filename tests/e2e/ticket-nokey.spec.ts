import { test, expect, openAdd, drawer, lookup, save, listFlights } from "./fixtures";

test("Vé UA292 đúng ngày điền đúng tuyến, giờ, máy bay và lưu được khi không có key", async ({ page, request }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "ua 0292", "2025-04-03");
  const d = drawer(page);
  await expect(d.getByTestId("lookup-banner")).toContainText("vé");
  await expect(d.getByRole("combobox", { name: "Từ", exact: true })).toHaveValue(/^AUS/);
  await expect(d.getByRole("combobox", { name: "Đến", exact: true })).toHaveValue(/^SFO/);
  await expect(d.getByLabel("Cất cánh", { exact: true })).toHaveValue("19:44");
  await expect(d.getByLabel("Hạ cánh", { exact: true })).toHaveValue("21:42");
  await expect(d.getByRole("combobox", { name: "Loại máy bay" })).toHaveValue("B38M");
  await expect(d.locator("#fl-aircraft_icao_type-hint")).toHaveText("Boeing 737 MAX 8");
  await expect(d.getByLabel("Số đăng ký")).toHaveValue("N17349");
  await save(page);
  await expect(d).toBeHidden();
  const { items } = await listFlights(request, "q=UA292");
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    lookup_source: "ticket", aircraft_icao_type: "B38M", aircraft_name: "Boeing 737 MAX 8",
    registration: "N17349", origin_iata: "AUS", dest_iata: "SFO", duration_min: 238,
  });
});
