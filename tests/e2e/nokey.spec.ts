// Server 3101 (no AERODATABOX_API_KEY): adsbdb only.
import { msg } from "../../lib/messages";
import { drawer, expect, listFlights, lookup, openAdd, save, test, toast } from "./fixtures";

test("SR-F-07.2 không key thì dùng adsbdb", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "VN253", "2026-03-14");
  const d = drawer(page);
  await expect(d).toHaveAttribute("data-step", "legs");
  await expect(d.getByTestId("leg-picker")).toContainText("adsbdb");
  await expect(d.getByTestId("leg-card")).toContainText("SGN → HAN");
  await d.getByRole("button", { name: /Đúng tuyến này/ }).click();
  await expect(d.getByTestId("lookup-banner")).toHaveText(msg("I-ADSBDB"));
  await expect(d.getByRole("combobox", { name: "Từ", exact: true })).toHaveValue(/^SGN/);
  await expect(d.getByRole("combobox", { name: "Đến", exact: true })).toHaveValue(/^HAN/);
  await expect(d.getByLabel("Cất cánh", { exact: true })).toHaveValue("");
  await expect(d.getByLabel("Hạ cánh", { exact: true })).toHaveValue("");
});

test("Bỏ tuyến gợi ý không đúng ngày thì không tự điền sân bay hoặc máy bay", async ({ page }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "VN253", "2026-03-15");
  const d = drawer(page);
  await expect(d.getByTestId("leg-card")).toBeVisible();
  await d.getByRole("button", { name: "Bỏ qua, nhập tay" }).click();
  await expect(d.getByLabel("Số hiệu", { exact: true })).toHaveValue("VN253");
  await expect(d.getByLabel("Ngày bay", { exact: true })).toHaveValue("2026-03-15");
  for (const name of ["Từ", "Đến", "Loại máy bay"]) {
    await expect(d.getByRole("combobox", { name, exact: true })).toHaveValue("");
  }
});

test("SR-F-19.1 ghi nguồn điền (adsbdb)", async ({ page, request }) => {
  await page.goto("/");
  await openAdd(page);
  await lookup(page, "VN253", "2026-03-15");
  await drawer(page).getByRole("button", { name: /Đúng tuyến này/ }).click();
  await expect(drawer(page).getByTestId("lookup-banner")).toHaveText(msg("I-ADSBDB"));
  await save(page);
  await expect(await toast(page)).toHaveText(msg("I-SAVED", { origin: "SGN", dest: "HAN" }));
  const items = (await listFlights(request, "q=VN253")).items.filter((f) => f.date === "2026-03-15");
  expect(items).toHaveLength(1);
  expect(items[0].lookup_source).toBe("adsbdb");
});

test("SR-F-48.1 trạng thái nguồn (không key)", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByTestId("status-adsbdb")).toHaveText("adsbdb: sẵn sàng");
  await expect(page.getByTestId("status-aerodatabox")).toContainText("AeroDataBox: chưa có key");
  await expect(page.getByTestId("key-missing")).toHaveText(msg("I-KEY-MISSING"));
});
