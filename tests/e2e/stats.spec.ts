// Server 3100: Thống kê M06 (SR-F-36..40).
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function openStats(page: Page) {
  await page.goto("/stats");
  await expect(page.getByTestId("stats-page")).toHaveAttribute("data-loaded", "1");
}

async function rows(card: Locator): Promise<{ key: string; value: string; extra: string }[]> {
  return card.getByTestId("bar-row").evaluateAll((els) =>
    els.map((e) => ({
      key: e.getAttribute("data-key") ?? "",
      label: e.querySelector('[data-testid="bar-label"]')?.textContent ?? "",
      code: e.querySelector('[data-testid="bar-code"]')?.textContent ?? "",
      value: e.querySelector('[data-testid="bar-value"]')?.textContent ?? "",
      extra: e.querySelector('[data-testid="bar-extra"]')?.textContent ?? "",
    })),
  );
}

test("SR-F-36.1 theo loại máy bay", async ({ page }) => {
  await openStats(page);
  const card = page.getByTestId("card-aircraft");
  await expect(card.getByTestId("bar-row")).toHaveCount(6);
  const r = await rows(card);
  expect(r.map((x) => [x.key, x.value, x.extra])).toEqual([
    ["B789", "2 lần", "7.947 km"],
    ["A321", "2 lần", "1.765 km"],
    ["A359", "1 lần", "12.599 km"],
    ["B738", "1 lần", "2.417 km"],
    ["A320", "1 lần", "1.160 km"],
    ["__none", "1 lần", "306 km"],
  ]);
  await expect(card.getByTestId("bar-row").last().getByTestId("bar-label")).toHaveText("Chưa rõ");
  // equivalent table for screen readers
  await expect(card.locator("table tbody tr")).toHaveCount(6);
});

test("SR-F-36.2 gộp theo họ", async ({ page }) => {
  await openStats(page);
  const card = page.getByTestId("card-aircraft");
  await card.getByRole("switch", { name: "Gộp theo họ" }).check();
  await expect(card.getByTestId("bar-row")).toHaveCount(5);
  const labels = await card.getByTestId("bar-label").allTextContents();
  const values = await card.getByTestId("bar-value").allTextContents();
  expect(labels).toEqual(["Airbus A320 family", "Boeing 787", "Airbus A350", "Boeing 737", "Chưa rõ"]);
  expect(values).toEqual(["3 lần", "2 lần", "1 lần", "1 lần", "1 lần"]);
});

test("SR-F-37.1 theo hãng", async ({ page }) => {
  await openStats(page);
  const card = page.getByTestId("card-airline");
  await expect(card.getByTestId("bar-label")).toHaveText(["Vietnam Airlines", "United", "Vietjet", "Chưa rõ"]);
  await expect(card.getByTestId("bar-value")).toHaveText(["5 lần", "1 lần", "1 lần", "1 lần"]);
  await expect(card.getByTestId("bar-extra").first()).toHaveText("22.310 km");
});

test("SR-F-38.1 sân bay và tuyến hàng đầu", async ({ page }) => {
  await openStats(page);
  const ap = await rows(page.getByTestId("card-airports"));
  expect(ap).toHaveLength(8);
  expect(ap[0].key).toBe("SGN");
  expect(ap[0].value).toBe("6 lượt");
  expect(ap.slice(1, 4).map((x) => x.key).sort()).toEqual(["AUS", "HAN", "SFO"]);
  expect(ap.slice(1, 4).every((x) => x.value === "2 lượt")).toBe(true);
  expect(ap.slice(4).every((x) => x.value === "1 lượt")).toBe(true);

  const rt = await rows(page.getByTestId("card-routes"));
  expect(rt).toHaveLength(7);
  expect(rt[0].key).toBe("HAN-SGN");
  expect(rt[0].value).toBe("2 lần");
  await expect(page.getByTestId("card-routes").getByTestId("bar-code").first()).toHaveText("HAN ⇄ SGN");
  expect(rt.slice(1).every((x) => x.value === "1 lần")).toBe(true);
  // Keyboard: each route row is a link to the filtered list (UR-NF-06, SR-F-27).
  const link = page.getByTestId("card-routes").getByRole("link", { name: /HAN ⇄ SGN/ });
  await expect(link).toHaveAttribute("href", "/flights?route=HAN-SGN");
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/flights\?route=HAN-SGN$/);
  await expect(page.getByTestId("flight-row")).toHaveCount(2);
  await expect(page.getByTestId("route-chip")).toHaveText("Tuyến HAN ⇄ SGN ✕");
});

test("SR-F-39.1 theo năm", async ({ page }) => {
  await openStats(page);
  const card = page.getByTestId("card-years");
  const bars = card.getByTestId("year-bar");
  await expect(bars).toHaveCount(3);
  expect(await bars.evaluateAll((e) => e.map((x) => x.getAttribute("data-year")))).toEqual(["2024", "2025", "2026"]);
  await expect(card.getByTestId("year-bar-value")).toHaveText(["2", "4", "2"]);
  await card.getByRole("button", { name: "Km" }).click();
  await expect(card.getByTestId("year-bar-value")).toHaveText(["3.869", "20.003", "2.320"]);
});

test("SR-F-40.1 kỷ lục", async ({ page }) => {
  await openStats(page);
  const t = (id: string) => page.getByTestId(id);
  await expect(t("record-longest-route")).toHaveText("SGN → SFO");
  await expect(t("record-longest-distance")).toHaveText("12.599 km");
  await expect(t("record-longest-duration")).toHaveText("13 giờ 55 phút");
  await expect(t("record-shortest-route")).toHaveText("AUS → DFW");
  await expect(t("record-shortest-distance")).toHaveText("306 km");
  await expect(t("record-shortest-duration")).toHaveText("~53 phút");
  await expect(t("record-shortest").locator("[data-estimated]")).toHaveAttribute("title", "Ước lượng từ quãng đường");
  await expect(t("record-average-distance")).toHaveText("3.274 km");
  await expect(t("record-average-duration")).toHaveText("4 giờ 23 phút");
  await expect(t("record-estimated-count")).toHaveText("1");
});
