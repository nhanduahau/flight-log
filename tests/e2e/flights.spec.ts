// Server 3100: list page M03 (SR-F-25..28, SR-F-42).
import { msg } from "../../lib/messages";
import { createFlight, expect, row, test } from "./fixtures";

test("SR-F-25.1 sắp xếp danh sách", async ({ page, demo }) => {
  await page.goto("/flights");
  const ids = page.getByTestId("flight-row");
  await expect(ids).toHaveCount(8);
  const order = (refs: string[]) => refs.map((r) => demo[r].id);
  await expect
    .poll(() => ids.evaluateAll((els) => els.map((e) => e.getAttribute("data-id"))))
    .toEqual(order(["F2", "F1", "F3", "F6", "F4", "F5", "F7", "F8"]));
  await page.getByTestId("sort-distance").click();
  await expect.poll(() => ids.first().getAttribute("data-id")).toBe(demo.F6.id);
  await expect(ids.last()).toHaveAttribute("data-id", demo.F7.id);
});

test("SR-F-26.1 tìm trong danh sách", async ({ page }) => {
  await page.goto("/flights");
  await expect(page.getByTestId("flight-row")).toHaveCount(8);
  const box = page.getByLabel("Tìm chuyến bay");
  const cases: [string, number, string[]][] = [
    ["vietnam", 5, []],
    ["SFO", 2, ["UA1234", "VN98"]],
    ["b789", 2, ["VN300", "VN408"]],
    ["hanoi", 2, ["VN253", "VJ122"]],
    ["VIETJET", 1, ["VJ122"]],
  ];
  for (const [q, n, fns] of cases) {
    await box.fill(q);
    await expect(page.getByTestId("flight-count"), q).toHaveText(`${n} chuyến`);
    await expect(page.getByTestId("flight-row")).toHaveCount(n);
    for (const fn of fns) await expect(row(page, fn)).toHaveCount(1);
  }
  await box.fill("xyz");
  await expect(page.getByTestId("flights-empty")).toHaveText(msg("N-NOMATCH"));
  await expect(page.getByTestId("flight-row")).toHaveCount(0);
});

test("SR-F-27.1 kết hợp bộ lọc", async ({ page, demo }) => {
  await page.goto("/flights");
  await expect(page.getByTestId("flight-row")).toHaveCount(8);
  await page.getByTestId("year-filter").selectOption("2025");
  await page.getByLabel("Loại máy bay").selectOption("B789");
  await expect(page.getByTestId("flight-row")).toHaveCount(1);
  await expect(page.getByTestId("flight-row")).toHaveAttribute("data-id", demo.F4.id);

  await page.goto("/flights?route=SGN-HAN");
  await expect(page.getByTestId("flight-row")).toHaveCount(2);
  await expect(row(page, "VN253")).toHaveCount(1);
  await expect(row(page, "VJ122")).toHaveCount(1);
  await expect(page.getByTestId("route-chip")).toHaveText("Tuyến HAN ⇄ SGN ✕");
  await page.getByTestId("route-chip").click();
  await expect(page).toHaveURL(/\/flights$/);
  await expect(page.getByTestId("flight-row")).toHaveCount(8);
});

test("SR-F-28.1 tải theo đợt", async ({ page, request }) => {
  test.setTimeout(120_000);
  for (let i = 0; i < 120; i++) {
    const d = new Date(Date.UTC(2010, 0, 1) + i * 86400000).toISOString().slice(0, 10);
    await createFlight(request, { date: d, origin_iata: i % 2 ? "SGN" : "HAN", dest_iata: i % 2 ? "HAN" : "DAD" });
  }
  await page.goto("/flights");
  const rows = page.getByTestId("flight-row");
  await expect(page.getByTestId("flight-count")).toHaveText("128 chuyến");
  await expect(rows).toHaveCount(50);
  await rows.last().scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 5000);
  await expect(rows).toHaveCount(100);
  const ids = await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
  expect(new Set(ids).size).toBe(100);
  // the button works too
  await page.getByTestId("load-more").click();
  await expect(rows).toHaveCount(128);
});

test("SR-F-42.1 định dạng trong danh sách", async ({ page, demo }) => {
  await page.goto("/flights");
  const r = (ref: string) => page.locator(`[data-testid="flight-row"][data-id="${demo[ref].id}"]`);
  await expect(r("F6").locator('[data-col="date"]')).toHaveText("02/09/2025");
  await expect(r("F6").locator('[data-col="distance"]')).toContainText("12.599");
  await expect(r("F6").locator('[data-col="duration"]')).toHaveText("13g55");
  await expect(r("F1").locator('[data-col="duration"]')).toHaveText("2g05");
  await expect(r("F7").locator('[data-col="duration"]')).toContainText("~0g53");
});
