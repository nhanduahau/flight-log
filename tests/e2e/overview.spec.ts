// Server 3100: Tổng quan M02, map (SR-F-29..35, 41, 47).
import type { Page } from "@playwright/test";
import { msg } from "../../lib/messages";
import { deleteAll, expect, getFlight, row, test } from "./fixtures";

async function openOverview(page: Page, url = "/") {
  await page.goto(url);
  await expect(page.getByTestId("overview")).toHaveAttribute("data-loaded", "1");
  await expect(page.locator(".leaflet-container")).toHaveAttribute("data-ready", "1");
}

/** Sub-paths of an SVG path "d" and the largest horizontal jump between consecutive points. */
function subpaths(d: string): { count: number; maxJump: number } {
  const parts = d.split(/(?=M)/).filter((p) => p.trim());
  let maxJump = 0;
  for (const p of parts) {
    const nums = (p.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    for (let i = 2; i + 1 < nums.length; i += 2) maxJump = Math.max(maxJump, Math.abs(nums[i] - nums[i - 2]));
  }
  return { count: parts.length, maxJump };
}

test("SR-F-29.1 chấm sân bay", async ({ page }) => {
  await openOverview(page);
  await expect(page.locator("path.fl-dot")).toHaveCount(8);
  await page.locator("path.fl-dot-SGN").hover();
  const tip = page.locator(".leaflet-tooltip");
  await expect(tip).toContainText("SGN");
  await expect(tip).toContainText("Tan Son Nhat International Airport");
  await expect(tip).toContainText("Ho Chi Minh City");
  await expect(tip).toContainText("6 lượt");
  const radius = (iata: string) => page.locator(`[data-testid="map-airport"][data-iata="${iata}"]`);
  await expect(radius("SGN")).toHaveAttribute("data-radius", "10");
  for (const c of ["AUS", "HAN", "SFO"]) await expect(radius(c)).toHaveAttribute("data-radius", "5.2");
  for (const c of ["DAD", "DFW", "ICN", "NRT"]) await expect(radius(c)).toHaveAttribute("data-radius", "4");
  // Leaflet draws the circle with the radius (rounded) in the path itself.
  expect(await page.locator("path.fl-dot-SGN").getAttribute("d")).toMatch(/a10,10 /);
});

test("SR-F-30.1 đường bay", async ({ page, request }) => {
  const stats = await (await request.get("/api/stats")).json();
  expect(stats.by_route).toHaveLength(7);
  await openOverview(page);
  await expect(page.locator("path.fl-route")).toHaveCount(7);
  const weight = (k: string) => page.locator(`[data-testid="map-route"][data-route="${k}"]`);
  await expect(weight("HAN-SGN")).toHaveAttribute("data-weight", "4");
  for (const k of ["DAD-SGN", "NRT-SGN", "AUS-SFO", "SFO-SGN", "AUS-DFW", "ICN-SGN"]) {
    await expect(weight(k)).toHaveAttribute("data-weight", "1");
  }
  await expect(page.locator("path.fl-route-HAN-SGN")).toHaveAttribute("stroke-width", "4");
  await expect(weight("SFO-SGN")).toHaveAttribute("data-segments", "2");
  await expect(weight("HAN-SGN")).toHaveAttribute("data-segments", "1");
  const d = (await page.locator("path.fl-route-SFO-SGN").getAttribute("d")) ?? "";
  const mapWidth = (await page.getByTestId("flight-map").boundingBox())!.width;
  const sp = subpaths(d);
  expect(sp.count).toBe(2);
  expect(sp.maxJump).toBeLessThan(mapWidth / 2);
  await page.locator("path.fl-route-HAN-SGN").dispatchEvent("mouseover");
  await expect(page.locator(".leaflet-tooltip")).toHaveText("HAN ⇄ SGN, 2 lần, 1.160 km");
});

test("SR-F-31.1 bấm đường bay", async ({ page }) => {
  await openOverview(page);
  await page.locator("path.fl-route-HAN-SGN").dispatchEvent("click");
  await expect(page).toHaveURL(/\/flights\?route=HAN-SGN$/);
  await expect(page.getByTestId("flight-row")).toHaveCount(2);
  await expect(row(page, "VN253")).toHaveCount(1);
  await expect(row(page, "VJ122")).toHaveCount(1);
  await expect(page.getByTestId("route-chip")).toHaveText("Tuyến HAN ⇄ SGN ✕");
});

test("SR-F-32.1 zoom vừa khít", async ({ page, request }) => {
  await openOverview(page);
  const map = (await page.getByTestId("flight-map").boundingBox())!;
  const dots = page.locator("path.fl-dot");
  await expect(dots).toHaveCount(8);
  for (let i = 0; i < 8; i++) {
    const b = (await dots.nth(i).boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(map.x);
    expect(b.y).toBeGreaterThanOrEqual(map.y);
    expect(b.x + b.width).toBeLessThanOrEqual(map.x + map.width);
    expect(b.y + b.height).toBeLessThanOrEqual(map.y + map.height);
  }
  await deleteAll(request);
  await openOverview(page);
  await expect(page.locator(".leaflet-container")).toHaveAttribute("data-zoom", "2");
  await expect(page.locator("path.fl-dot")).toHaveCount(0);
  await expect(page.getByTestId("empty-state")).toContainText(msg("N-EMPTY"));
  await expect(page.getByTestId("stat-flights-value")).toHaveText("0");
  await expect(page.getByTestId("stat-distance-value")).toHaveText("0 km");
  await page.getByTestId("empty-state").getByRole("button", { name: "+ Thêm chuyến bay" }).click();
  await expect(page.getByTestId("flight-drawer")).toBeVisible();
});

for (const width of [1280, 375]) {
  test(`SR-F-33.1 ghi nguồn bản đồ ở ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openOverview(page);
    const attr = page.locator(".leaflet-control-attribution");
    await expect(attr).toBeVisible();
    await expect(attr.getByRole("link", { name: "Natural Earth" })).toBeVisible();
    const b = (await attr.boundingBox())!;
    const map = (await page.getByTestId("flight-map").boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(width + 0.5);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(map.y + map.height + 0.5);
  });
}

test("SR-F-34.1 số tổng", async ({ page, request }) => {
  await openOverview(page);
  await expect(page.getByTestId("stat-flights-value")).toHaveText("8");
  await expect(page.getByTestId("stat-distance-value")).toHaveText("26.192 km");
  await expect(page.getByTestId("stat-distance-caption")).toHaveText(msg("N-DISTANCE"));
  await expect(page.getByTestId("stat-duration-value")).toHaveText("1 ngày 11 giờ 3 phút");
  await expect(page.getByTestId("stat-duration-sub")).toHaveText("35 giờ 3 phút");
  await expect(page.getByTestId("stat-airports-value")).toHaveText("8");
  await expect(page.getByTestId("stat-airports-sub")).toHaveText("4 quốc gia");
  const stats = await (await request.get("/api/stats")).json();
  expect(stats.totals.airlines).toBe(3);
  // top 5 aircraft and 5 recent flights
  await expect(page.getByTestId("top-aircraft").getByTestId("bar-row")).toHaveCount(5);
  await expect(page.getByTestId("recent-row")).toHaveCount(5);
});

test("SR-F-35.1 so sánh trái đất và mặt trăng", async ({ page }) => {
  await openOverview(page);
  await expect(page.getByTestId("earth-value")).toHaveText("0,65 vòng");
  const rings = page.getByTestId("earth-ring");
  await expect(rings).toHaveCount(1);
  // Fill fraction from the SVG geometry: arc length / circumference.
  const frac = await rings.locator("circle").nth(1).evaluate((c) => {
    const r = Number(c.getAttribute("r"));
    const dash = Number((c.getAttribute("stroke-dasharray") ?? "").split(/[ ,]+/)[0]);
    return dash / (2 * Math.PI * r);
  });
  expect(frac).toBeGreaterThan(0.645);
  expect(frac).toBeLessThan(0.66);
  await expect(page.getByTestId("moon-value")).toHaveText("6,8%");
  const left = await page.getByTestId("moon-plane").evaluate((el) => parseFloat((el as SVGElement).style.left));
  expect(Math.abs(left - 6.8)).toBeLessThan(0.05);
  const bar = await page.getByTestId("moon-bar").evaluate((el) => parseFloat((el as HTMLElement).style.width));
  expect(Math.abs(bar - 6.8)).toBeLessThan(0.05);
});

test("SR-F-41.1 lọc năm", async ({ page }) => {
  await openOverview(page);
  await page.getByTestId("year-filter").selectOption("2025");
  await expect(page).toHaveURL(/\?year=2025$/);
  const check = async () => {
    await expect(page.getByTestId("stat-flights-value")).toHaveText("4");
    await expect(page.getByTestId("stat-distance-value")).toHaveText("20.003 km");
    await expect(page.getByTestId("stat-duration-value")).toHaveText("1 ngày 45 phút");
    await expect(page.getByTestId("stat-airports-value")).toHaveText("5");
    await expect(page.getByTestId("stat-airports-sub")).toHaveText("3 quốc gia");
    await expect(page.locator("path.fl-dot")).toHaveCount(5);
  };
  await check();
  await page.reload();
  await expect(page.getByTestId("year-filter")).toHaveValue("2025");
  await check();
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Thống kê" }).click();
  await expect(page).toHaveURL(/\/stats\?year=2025$/);
  await expect(page.getByTestId("year-filter")).toHaveValue("2025");
  const years = page.getByTestId("card-years").getByTestId("year-bar");
  await expect(years).toHaveCount(1);
  await expect(years).toHaveAttribute("data-year", "2025");
  await expect(page.getByTestId("card-aircraft").getByTestId("bar-row")).toHaveCount(4);
});

test("SR-F-41.2 chỉ hiện năm có chuyến", async ({ page }) => {
  await openOverview(page);
  await expect(page.getByTestId("year-filter").locator("option")).toHaveText(["Tất cả", "2026", "2025", "2024"]);
  await openOverview(page, "/?year=2019");
  // an empty year is not offered as an option
  await expect(page.getByTestId("year-filter").locator("option:not([hidden])")).toHaveText(["Tất cả", "2026", "2025", "2024"]);
  await expect(page.getByTestId("stat-flights-value")).toHaveText("0");
  await expect(page.getByTestId("stat-distance-value")).toHaveText("0 km");
  await expect(page.getByTestId("stat-duration-value")).toHaveText("0 phút");
  await expect(page.getByTestId("stat-airports-value")).toHaveText("0");
  await expect(page.getByTestId("earth-value")).toHaveText("0,00 vòng");
  await expect(page.getByTestId("empty-state")).toContainText(msg("N-EMPTY-YEAR", { year: "2019" }));
});

test("SR-F-47.1 đổi sang mile", async ({ page, request, demo }) => {
  await page.goto("/settings");
  await page.getByLabel("Dặm (mi)").check();
  await expect(page.getByLabel("Dặm (mi)")).toBeChecked();
  await expect.poll(async () => (await (await request.get("/api/settings")).json()).unit).toBe("mi");
  await openOverview(page);
  await expect(page.getByTestId("stat-distance-value")).toHaveText("16.275 mi");
  await page.reload();
  await expect(page.getByTestId("stat-distance-value")).toHaveText("16.275 mi");
  expect((await getFlight(request, demo.F1.id)).distance_km).toBe(1160.2);
});

test("Bản đồ vẽ nền, biên giới và nhãn sân bay mà không tải ảnh từ CARTO", async ({ page }) => {
  const tiles: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("basemaps.cartocdn.com")) tiles.push(r.url());
  });
  await openOverview(page);
  const map = page.getByTestId("flight-map");
  const base = map.locator(".leaflet-fl-base-pane path");
  await expect(base).toHaveCount(3);
  for (const path of await base.all()) await expect(path).toBeVisible();
  await expect(map.locator(".leaflet-overlay-pane").getByText("SGN", { exact: true })).toBeVisible();
  const zoom = Number(await map.locator(".leaflet-container").getAttribute("data-zoom"));
  await map.locator(".leaflet-control-zoom-in").click();
  await expect(map.locator(".leaflet-container")).toHaveAttribute("data-zoom", String(zoom + 1));
  await expect(base.first()).toBeVisible();
  await expect(map.locator(".leaflet-tile-pane img")).toHaveCount(0);
  expect(tiles).toEqual([]);
});
