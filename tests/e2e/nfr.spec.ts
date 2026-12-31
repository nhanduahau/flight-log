// Server 3100: non-functional UI checks (SR-NF-09, SR-NF-10, SR-NF-11).
import { msg } from "../../lib/messages";
import { drawer, expect, listFlights, openAdd, skipToManual, tabTo, test, toast } from "./fixtures";

const PAGES = [
  { url: "/", title: "Tổng quan" },
  { url: "/flights", title: "Chuyến bay" },
  { url: "/stats", title: "Thống kê" },
  { url: "/settings", title: "Cài đặt" },
];

test("SR-NF-09.1 điện thoại 375 px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const p of PAGES) {
    await page.goto(p.url);
    await expect(page.getByRole("heading", { level: 1, name: p.title })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const { sw, cw } = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }));
    expect(sw, `${p.url} scrollWidth`).toBeLessThanOrEqual(cw);
    await expect(page.getByTestId("menu-toggle")).toBeVisible();
    await expect(page.getByTestId("nav-links")).toBeHidden();
    await expect(page.getByTestId("add-flight")).toBeVisible();
  }
  // ☰ menu
  await page.goto("/");
  await page.getByTestId("menu-toggle").click();
  const menu = page.getByTestId("mobile-menu");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("link")).toHaveText(["Tổng quan", "Chuyến bay", "Thống kê", "Cài đặt"]);
  await menu.getByRole("link", { name: "Chuyến bay" }).click();
  await expect(page).toHaveURL(/\/flights$/);
  await expect(menu).toBeHidden();
  // table -> cards
  const first = page.getByTestId("flight-row").first();
  await expect(first).toBeVisible();
  await expect(page.locator('[data-testid="flight-table"] thead')).toBeHidden();
  expect(await first.evaluate((el) => getComputedStyle(el).display)).toBe("grid");
  const box = (await first.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  // cards on Tổng quan stack in 1 column
  await page.goto("/");
  const a = (await page.getByTestId("stat-flights").boundingBox())!;
  const b = (await page.getByTestId("stat-distance").boundingBox())!;
  expect(b.y).toBeGreaterThan(a.y + a.height - 1);
  // full-screen drawer
  await openAdd(page);
  const d = (await drawer(page).boundingBox())!;
  expect(d.x).toBe(0);
  expect(d.width).toBe(375);
  expect(d.height).toBe(800);
  await skipToManual(page);
  const sw = await drawer(page).evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(sw).toBe(true);
});

test("SR-NF-10.1 bàn phím và trợ năng", async ({ page, request }) => {
  const focusInDrawer = () =>
    expect
      .poll(() =>
        page.evaluate(() => {
          const d = document.querySelector('[data-testid="flight-drawer"]');
          return !!d && d.contains(document.activeElement) && document.activeElement !== document.body;
        }),
      )
      .toBe(true);
  const focusVisible = async () => {
    const o = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      return { style: getComputedStyle(el).outlineStyle, tag: el.tagName };
    });
    expect(o.tag).not.toBe("BODY");
    expect(o.style).not.toBe("none");
  };

  await page.goto("/");
  await expect(page.getByTestId("overview")).toHaveAttribute("data-loaded", "1");
  await tabTo(page, /^\+ Thêm chuyến bay$/);
  await focusVisible();
  await page.keyboard.press("Enter");
  await expect(drawer(page)).toBeVisible();
  await expect(page.locator("#fl-lookup-fn")).toBeFocused();
  // Esc on step 1 closes; focus returns to the button
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  await expect(page.getByTestId("add-flight")).toBeFocused();
  // Esc on step 2 closes too
  await page.keyboard.press("Enter");
  await tabTo(page, /^Bỏ qua, nhập tay$/);
  await page.keyboard.press("Enter");
  await expect(drawer(page)).toHaveAttribute("data-step", "form");
  await focusInDrawer();
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toBeHidden();
  await expect(page.getByTestId("add-flight")).toBeFocused();

  // add via lookup X1, keyboard only
  await page.keyboard.press("Enter");
  await expect(page.locator("#fl-lookup-fn")).toBeFocused();
  await page.keyboard.type("VN253");
  await page.keyboard.press("Tab");
  await expect(page.locator("#fl-lookup-date")).toBeFocused();
  // Chrome's date field order follows the OS locale (mm/dd/yyyy or dd/mm/yyyy); type segment by segment.
  await page.keyboard.type("03142026");
  if ((await page.locator("#fl-lookup-date").inputValue()) !== "2026-03-14") {
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.type("14032026");
  }
  await expect(page.locator("#fl-lookup-date")).toHaveValue("2026-03-14");
  await page.keyboard.press("Enter"); // Enter = Tra cứu
  await expect(drawer(page)).toHaveAttribute("data-step", "form");
  await expect(drawer(page).getByTestId("lookup-banner")).toHaveText(msg("I-FOUND", { provider: "AeroDataBox" }));
  await focusInDrawer();
  // focus is trapped: many Tabs stay inside the drawer
  for (let i = 0; i < 40; i++) await page.keyboard.press("Tab");
  await focusInDrawer();
  await focusVisible();

  // M09: Esc closes only the dialog, focus back inside the drawer
  await tabTo(page, /^Lưu$/);
  await page.keyboard.press("Enter");
  const dup = page.getByTestId("dup-dialog");
  await expect(dup).toBeVisible();
  await expect(dup.getByRole("button", { name: "Huỷ" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dup).toBeHidden();
  await expect(drawer(page)).toBeVisible();
  await focusInDrawer();
  // M09 again: Huỷ with Enter keeps focus inside the drawer
  await tabTo(page, /^Lưu$/);
  await page.keyboard.press("Enter");
  await expect(dup.getByRole("button", { name: "Huỷ" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dup).toBeHidden();
  await focusInDrawer();
  expect((await listFlights(request)).total).toBe(8);
  // M09 third time: Vẫn lưu
  await tabTo(page, /^Lưu$/);
  await page.keyboard.press("Enter");
  await expect(dup.getByRole("button", { name: "Huỷ" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dup.getByRole("button", { name: "Vẫn lưu" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(await toast(page)).toHaveText(msg("I-SAVED", { origin: "SGN", dest: "HAN" }));
  await expect(drawer(page)).toBeHidden();
  await expect(page.getByTestId("add-flight")).toBeFocused();
  expect((await listFlights(request)).total).toBe(9);

  // reopen and delete, keyboard only
  await page.goto("/flights");
  await expect(page.getByTestId("flight-row")).toHaveCount(9);
  await tabTo(page, /^Sửa chuyến VN253 SGN → HAN/);
  await focusVisible();
  await page.keyboard.press("Enter");
  await expect(drawer(page)).toHaveAttribute("data-step", "form");
  await tabTo(page, /^Xoá chuyến bay$/);
  await page.keyboard.press("Enter");
  const del = page.getByTestId("delete-dialog");
  await expect(del).toBeVisible();
  // M08: Esc closes only the dialog, focus back on "Xoá chuyến bay"
  await page.keyboard.press("Escape");
  await expect(del).toBeHidden();
  await expect(drawer(page)).toBeVisible();
  await expect(drawer(page).getByRole("button", { name: "Xoá chuyến bay" })).toBeFocused();
  // M08: Huỷ keeps focus inside the drawer
  await page.keyboard.press("Enter");
  await expect(del.getByRole("button", { name: "Huỷ" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(del).toBeHidden();
  await focusInDrawer();
  expect((await listFlights(request)).total).toBe(9);
  // M08: Xoá
  await tabTo(page, /^Xoá chuyến bay$/);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(del.getByRole("button", { name: "Xoá", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(await toast(page)).toHaveText(msg("I-DELETED", { origin: "SGN", dest: "HAN" }));
  await expect(drawer(page)).toBeHidden();
  expect((await listFlights(request)).total).toBe(8);

  // toasts are announced
  await expect(page.locator('[role="status"][aria-live="polite"]').first()).toBeAttached();
});

test("SR-NF-11.1 ngôn ngữ", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  for (const p of PAGES) await expect(nav.getByRole("link", { name: p.title, exact: true })).toBeVisible();
  for (const p of PAGES) {
    await page.goto(p.url);
    await expect(page.getByRole("heading", { level: 1, name: p.title })).toBeVisible();
  }
  await page.goto("/");
  for (const l of ["Chuyến bay", "Quãng đường", "Thời gian bay", "Sân bay", "Vòng quanh trái đất", "Đường lên mặt trăng"]) {
    await expect(page.getByRole("heading", { level: 2, name: l, exact: true })).toBeVisible();
  }
  await openAdd(page);
  const d = drawer(page);
  await expect(d.getByRole("heading", { name: "Thêm chuyến bay" })).toBeVisible();
  await expect(d.getByRole("button", { name: "Tra cứu" })).toBeVisible();
  await expect(d.getByRole("button", { name: "Bỏ qua, nhập tay" })).toBeVisible();
  await skipToManual(page);
  for (const l of ["Số hiệu", "Hãng bay", "Ngày bay", "Cất cánh", "Hạ cánh", "Số đăng ký", "Ghế", "Hạng ghế", "Ghi chú"]) {
    await expect(d.getByLabel(l, { exact: true })).toBeVisible();
  }
  for (const l of ["Từ", "Đến", "Loại máy bay"]) await expect(d.getByRole("combobox", { name: l, exact: true })).toBeVisible();
  await expect(d.getByLabel("Hạng ghế").locator("option")).toHaveText([
    "Chưa chọn",
    "Phổ thông",
    "Phổ thông đặc biệt",
    "Thương gia",
    "Hạng nhất",
  ]);
  await expect(d.getByLabel("Ngày hạ cánh").locator("option")).toHaveText(["cùng ngày", "hôm sau", "2 ngày sau", "hôm trước"]);
  await expect(d.getByRole("button", { name: "Quay lại" })).toBeVisible();
  await expect(d.getByRole("button", { name: "Lưu", exact: true })).toBeVisible();
  // tab order of Bảng 12
  const order = await d.locator("input, select, textarea").evaluateAll((els) => els.map((e) => e.id || e.getAttribute("aria-label")));
  expect(order).toEqual([
    "fl-flight_number",
    "fl-airline_name",
    "fl-date",
    "fl-origin_iata",
    "fl-dest_iata",
    "fl-dep_time",
    "fl-arr_time",
    "Ngày hạ cánh",
    "fl-duration_h",
    "fl-duration_m",
    "fl-aircraft_icao_type",
    "fl-registration",
    "fl-seat",
    "fl-seat_class",
    "fl-note",
  ]);
  await page.goto("/settings");
  for (const t of ["Đơn vị quãng đường", "Nguồn tra cứu", "Xuất dữ liệu", "Nhập dữ liệu"]) {
    await expect(page.getByRole("heading", { name: t })).toBeVisible();
  }
});
