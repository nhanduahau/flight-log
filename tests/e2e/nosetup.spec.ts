// Server 3102: database never set up (SR-F-05).
import { expect, test } from "./fixtures";

test.use({ reset: false });

test("SR-F-05.1 chưa setup thì hiện hướng dẫn", async ({ page, request }) => {
  for (const url of ["/", "/flights"]) {
    await page.goto(url);
    const screen = page.getByTestId("setup-screen");
    await expect(screen.getByRole("heading", { name: "Chưa cài đặt dữ liệu" })).toBeVisible();
    for (const cmd of ["npm install", "npm run setup", "npm run dev"]) {
      await expect(screen.locator("code", { hasText: cmd })).toBeVisible();
    }
    await expect(screen.getByRole("button", { name: "Kiểm tra lại" })).toBeVisible();
  }
  const r = await request.get("/api/flights");
  expect(r.status()).toBe(503);
  const body = await r.json();
  expect(body.error.code).toBe("E-SETUP");
});
